-- =====================================================================
--  RADAR OPERATIVO · Actualización 2 (panel admin completo)
--  Ejecutar UNA vez en Supabase → SQL Editor, después de schema.sql.
--  - Preguntas con 4 o 5 alternativas (A–E) y nivel de dificultad
--  - Avisos para los postulantes
-- =====================================================================

-- 1. Preguntas: dificultad (1 fácil · 2 media · 3 difícil) y 4–5 alternativas
alter table public.questions
  add column if not exists difficulty smallint not null default 2 check (difficulty between 1 and 3);

alter table public.questions drop constraint if exists questions_options_check;
alter table public.questions drop constraint if exists questions_answer_check;
alter table public.questions add constraint questions_options_check
  check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 4 and 5);
alter table public.questions add constraint questions_answer_check
  check (answer between 0 and 4 and answer < jsonb_array_length(options));

-- 2. Avisos que se muestran en la app (pantalla Radar)
create table if not exists public.announcements (
  id          bigint generated always as identity primary key,
  title       text not null,
  body        text not null default '',
  active      boolean not null default true,
  created_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);
alter table public.announcements enable row level security;

create policy "avisos: leer activos o staff" on public.announcements
  for select to authenticated using (active or public.is_staff());
create policy "avisos: staff crea" on public.announcements
  for insert to authenticated with check (public.is_staff());
create policy "avisos: staff edita" on public.announcements
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "avisos: staff borra" on public.announcements
  for delete to authenticated using (public.is_staff());

grant select, insert, update, delete on public.announcements to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- 3. Quitar la palabra "cadete" de la pregunta de ejemplo de Lengua
update public.questions
set question = replace(question, 'cadete', 'postulante'),
    options = replace(options::text, 'cadete', 'postulante')::jsonb,
    explanation = replace(explanation, 'cadete', 'postulante')
where question ilike '%cadete%';
