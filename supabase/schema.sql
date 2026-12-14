-- =====================================================================
--  RADAR OPERATIVO · Base de datos (Supabase / PostgreSQL)
--  Cómo usarlo: Supabase → SQL Editor → New query → pega TODO este
--  archivo → Run. Se ejecuta una sola vez en un proyecto nuevo.
-- =====================================================================

-- ---------- 1. TABLAS ----------------------------------------------------

-- Perfil de cada usuario (se crea solo al registrarse)
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text not null default '',
  city        text default '',
  role        text not null default 'postulante'
              check (role in ('admin', 'docente', 'postulante')),
  created_at  timestamptz not null default now()
);

-- Progreso del postulante (estado de la app + números para el ranking)
create table public.progress (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  points      integer not null default 0,
  answered    integer not null default 0,
  correct     integer not null default 0,
  updated_at  timestamptz not null default now()
);

-- Banco de preguntas
create table public.questions (
  id          bigint generated always as identity primary key,
  subject     text not null check (subject in ('mat', 'fis', 'qui', 'len', 'bio')),
  topic       text not null default '',
  question    text not null,
  options     jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  answer      smallint not null check (answer between 0 and 3),
  explanation text not null default '',
  active      boolean not null default true,
  created_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);
create index questions_subject_idx on public.questions (subject) where active;

-- Cada cuestionario / simulacro / combate terminado
create table public.attempts (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('quiz', 'daily', 'sim', 'combat', 'bank')),
  subject     text,
  correct     integer not null,
  total       integer not null,
  created_at  timestamptz not null default now()
);
create index attempts_user_idx on public.attempts (user_id, created_at desc);

-- Marcas de las pruebas físicas
create table public.fitness_results (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  test        text not null check (test in ('run', 'barras', 'abd', 'flex', 'nat')),
  value       text not null,
  score       integer not null check (score between 0 and 100),
  created_at  timestamptz not null default now()
);
create index fitness_user_idx on public.fitness_results (user_id, created_at desc);

-- ---------- 2. FUNCIONES DE ROLES ----------------------------------------

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'docente'));
$$;

-- Al registrarse alguien: crear su perfil y su fila de progreso
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1))
  );
  insert into public.progress (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Solo un admin puede cambiar roles o correos (el SQL Editor de Supabase sí puede)
create or replace function public.protect_role()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role then
      raise exception 'Solo un administrador puede cambiar roles';
    end if;
    new.email := old.email;
  end if;
  return new;
end;
$$;

create trigger profiles_protect_role
  before update on public.profiles
  for each row execute procedure public.protect_role();

-- ---------- 3. SEGURIDAD (Row Level Security) ----------------------------
-- Cada postulante solo ve y modifica lo suyo. Admin y docentes ven todo.

alter table public.profiles        enable row level security;
alter table public.progress        enable row level security;
alter table public.questions       enable row level security;
alter table public.attempts        enable row level security;
alter table public.fitness_results enable row level security;

create policy "perfil: ver propio o staff" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.is_staff());
create policy "perfil: editar propio o admin" on public.profiles
  for update to authenticated using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

create policy "progreso: ver propio o staff" on public.progress
  for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());
create policy "progreso: crear propio" on public.progress
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "progreso: editar propio" on public.progress
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "preguntas: leer activas o staff" on public.questions
  for select to authenticated using (active or public.is_staff());
create policy "preguntas: staff crea" on public.questions
  for insert to authenticated with check (public.is_staff());
create policy "preguntas: staff edita" on public.questions
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "preguntas: staff borra" on public.questions
  for delete to authenticated using (public.is_staff());

create policy "intentos: ver propios o staff" on public.attempts
  for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());
create policy "intentos: crear propios" on public.attempts
  for insert to authenticated with check (user_id = (select auth.uid()));

create policy "fisico: ver propios o staff" on public.fitness_results
  for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());
create policy "fisico: crear propios" on public.fitness_results
  for insert to authenticated with check (user_id = (select auth.uid()));

-- ---------- 4. RANKING Y COMUNIDAD (solo nombres y puntos) ---------------

create or replace function public.get_leaderboard(lim integer default 10)
returns table (user_id uuid, full_name text, points integer, pos bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, g.points, rank() over (order by g.points desc)
  from public.progress g join public.profiles p on p.id = g.user_id
  where p.role = 'postulante'
  order by g.points desc
  limit least(greatest(lim, 1), 100);
$$;

create or replace function public.my_rank()
returns table (pos bigint, total bigint)
language sql stable security definer set search_path = '' as $$
  with r as (
    select g.user_id, rank() over (order by g.points desc) as pos
    from public.progress g join public.profiles p on p.id = g.user_id
    where p.role = 'postulante'
  )
  select coalesce((select r.pos from r where r.user_id = auth.uid()), (select count(*) + 1 from r)),
         (select count(*) from r);
$$;

create or replace function public.community_stats()
returns table (total bigint, online bigint)
language sql stable security definer set search_path = '' as $$
  select count(*),
         count(*) filter (where g.updated_at > now() - interval '15 minutes')
  from public.progress g;
$$;

revoke execute on function public.get_leaderboard(integer), public.my_rank(), public.community_stats() from public, anon;
grant  execute on function public.get_leaderboard(integer), public.my_rank(), public.community_stats() to authenticated;

-- Permisos para usuarios con sesión iniciada (los proyectos nuevos de Supabase
-- no los dan automáticamente). Las reglas RLS de arriba siguen decidiendo
-- QUÉ filas puede ver o cambiar cada uno. Los visitantes sin sesión (anon) no tienen acceso.
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.progress to authenticated;
grant select, insert, update, delete on public.questions to authenticated;
grant select, insert on public.attempts to authenticated;
grant select, insert on public.fitness_results to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_admin(), public.is_staff() to authenticated;

-- ---------- 5. PREGUNTAS INICIALES (puedes editarlas desde el panel) -----

insert into public.questions (subject, topic, question, options, answer, explanation) values
  ('mat', 'Álgebra', 'Si 3x − 7 = 11, ¿cuál es el valor de x?', '["4","6","5","18"]'::jsonb, 1, '3x = 18  →  x = 6'),
  ('mat', 'Álgebra', 'Resuelve: 2(x + 3) = x + 10', '["4","7","3","13"]'::jsonb, 0, '2x + 6 = x + 10  →  x = 4'),
  ('mat', 'Álgebra', '¿Cuál es el 25 % de 360?', '["80","90","72","95"]'::jsonb, 1, '360 ÷ 4 = 90'),
  ('mat', 'Álgebra', 'Si x/4 + 2 = 5, entonces x vale:', '["12","8","28","3"]'::jsonb, 0, 'x/4 = 3  →  x = 12'),
  ('mat', 'Álgebra', 'sen 30° es igual a:', '["1/2","√3/2","1","√2/2"]'::jsonb, 0, 'Ángulo notable: sen 30° = 1/2'),
  ('mat', 'Álgebra', 'La suma de los ángulos internos de un hexágono es:', '["540°","720°","900°","360°"]'::jsonb, 1, '(n − 2)·180° = 4·180° = 720°'),
  ('mat', 'Álgebra', 'Si f(x) = x² − 3x, entonces f(4) =', '["4","1","7","−4"]'::jsonb, 0, '16 − 12 = 4'),
  ('mat', 'Álgebra', 'Resuelve: 5x − 2 = 3x + 8', '["3","5","4","10"]'::jsonb, 1, '2x = 10  →  x = 5'),
  ('fis', 'Cinemática', 'Un móvil recorre 120 m en 8 s con MRU. Su rapidez es:', '["12 m/s","15 m/s","960 m/s","10 m/s"]'::jsonb, 1, 'v = d/t = 120/8 = 15 m/s'),
  ('fis', 'Cinemática', 'La unidad de fuerza en el SI es el:', '["Joule","Watt","Newton","Pascal"]'::jsonb, 2, '1 N = 1 kg·m/s²'),
  ('fis', 'Cinemática', 'Un cuerpo de 5 kg acelera a 3 m/s². La fuerza neta es:', '["8 N","15 N","1,67 N","2 N"]'::jsonb, 1, 'F = m·a = 5·3 = 15 N'),
  ('fis', 'Cinemática', 'Se suelta un objeto desde el reposo (g = 10 m/s²). Su rapidez a los 3 s es:', '["10 m/s","20 m/s","30 m/s","45 m/s"]'::jsonb, 2, 'v = g·t = 10·3 = 30 m/s'),
  ('fis', 'Cinemática', 'La energía cinética de un cuerpo de 2 kg a 4 m/s es:', '["8 J","16 J","32 J","4 J"]'::jsonb, 1, 'Ec = ½·m·v² = ½·2·16 = 16 J'),
  ('qui', 'Materia', 'El número atómico (Z) indica la cantidad de:', '["Neutrones","Protones","Nucleones","Electrones de valencia"]'::jsonb, 1, 'Z = número de protones del núcleo'),
  ('qui', 'Materia', 'La fórmula del peróxido de hidrógeno es:', '["H₂O","H₂O₂","HO₂","H₃O"]'::jsonb, 1, 'Agua oxigenada: H₂O₂'),
  ('qui', 'Materia', '¿Cuál de estos elementos es un gas noble?', '["Nitrógeno","Cloro","Argón","Hidrógeno"]'::jsonb, 2, 'Los gases nobles están en el grupo 18: He, Ne, Ar…'),
  ('qui', 'Materia', 'Una solución con pH = 3 es:', '["Ácida","Básica","Neutra","Salina"]'::jsonb, 0, 'pH < 7 → ácida'),
  ('qui', 'Materia', 'La masa molar del CO₂ (C = 12, O = 16) es:', '["28 g/mol","44 g/mol","32 g/mol","60 g/mol"]'::jsonb, 1, '12 + 2·16 = 44 g/mol'),
  ('len', 'Gramática', '¿Cuál de estas palabras es aguda?', '["Árbol","Canción","Lápiz","Música"]'::jsonb, 1, 'Can-CIÓN: acento en la última sílaba'),
  ('len', 'Gramática', 'Sinónimo de «efímero»:', '["Duradero","Pasajero","Eterno","Firme"]'::jsonb, 1, 'Efímero = que dura poco'),
  ('len', 'Gramática', 'En «El cadete estudia álgebra», el sujeto es:', '["estudia","álgebra","El cadete","estudia álgebra"]'::jsonb, 2, '¿Quién estudia? → El cadete'),
  ('len', 'Gramática', 'Antónimo de «prolijo»:', '["Esmerado","Desordenado","Extenso","Cuidadoso"]'::jsonb, 1, 'Prolijo = cuidadoso, ordenado'),
  ('len', 'Gramática', '¿Cuál está correctamente escrita?', '["Exhuberante","Exuberante","Exsuberante","Esuberante"]'::jsonb, 1, 'Se escribe «exuberante», sin h'),
  ('bio', 'Célula', 'La organela encargada de la respiración celular es:', '["Ribosoma","Mitocondria","Lisosoma","Aparato de Golgi"]'::jsonb, 1, 'La mitocondria produce ATP'),
  ('bio', 'Célula', 'En células eucariotas, el ADN se encuentra principalmente en el:', '["Núcleo","Citoplasma","Vacuola","Membrana"]'::jsonb, 0, 'El núcleo contiene la mayor parte del ADN'),
  ('bio', 'Célula', 'Los glóbulos rojos también se llaman:', '["Leucocitos","Plaquetas","Eritrocitos","Linfocitos"]'::jsonb, 2, 'Eritrocitos: transportan oxígeno'),
  ('bio', 'Célula', 'La fotosíntesis ocurre en los:', '["Cloroplastos","Centriolos","Peroxisomas","Ribosomas"]'::jsonb, 0, 'Los cloroplastos contienen clorofila');

-- =====================================================================
--  6. HAZTE ADMINISTRADOR  (ejecútalo DESPUÉS de crear tu cuenta en la app)
--  Cambia el correo por el tuyo, selecciona solo esta línea y pulsa Run:
--
--  update public.profiles set role = 'admin' where email = 'TU_CORREO@gmail.com';
-- =====================================================================
