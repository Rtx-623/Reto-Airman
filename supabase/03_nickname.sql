-- =====================================================================
--  AIRMAN · Actualización 3 (nickname público para el ranking)
--  Ejecutar UNA vez en Supabase → SQL Editor, después de 02_admin_v2.sql.
--  - Cada postulante tiene un nickname (usuario) único y público
--  - El ranking muestra SOLO el nickname: nunca el nombre, correo ni ciudad
--  - Los que ya tenían cuenta eligen su nickname la próxima vez que entren
--  - Si un nickname ya existe, la app sugiere uno libre
--  - Una vez elegido, el nickname solo se puede cambiar UNA vez más
-- =====================================================================

-- 1. Columna nickname: 3 a 20 caracteres (letras, números, punto o guion bajo),
--    única sin importar mayúsculas (Halcon7 y halcon7 son el mismo)
alter table public.profiles add column if not exists nickname text;

alter table public.profiles drop constraint if exists profiles_nickname_format;
alter table public.profiles add constraint profiles_nickname_format
  check (nickname is null or nickname ~ '^[A-Za-z0-9_.]{3,20}$');

create unique index if not exists profiles_nickname_key on public.profiles (lower(nickname));

-- Cuántas veces cambió su nickname (después de elegirlo por primera vez)
alter table public.profiles add column if not exists nickname_changes smallint not null default 0;

-- 2. ¿Está libre un nickname? (se usa en el formulario de registro, antes de tener sesión)
--    Solo responde sí/no: no revela a quién pertenece.
create or replace function public.nickname_available(nick text)
returns boolean language sql stable security definer set search_path = '' as $$
  select nick ~ '^[A-Za-z0-9_.]{3,20}$'
     and not exists (
       select 1 from public.profiles
       where lower(nickname) = lower(nick) and id is distinct from auth.uid()
     );
$$;

revoke execute on function public.nickname_available(text) from public;
grant usage on schema public to anon;
grant  execute on function public.nickname_available(text) to anon, authenticated;

-- 2b. Sugerir un nickname libre parecido al que pidió (p. ej. Halcon_07 → Halcon_07_482)
create or replace function public.suggest_nickname(nick text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  base text := left(regexp_replace(coalesce(nick, ''), '[^A-Za-z0-9_.]', '', 'g'), 16);
  cand text;
begin
  if length(base) < 3 then base := 'Postulante'; end if;
  for i in 1..50 loop
    cand := base || '_' || (floor(random() * 900) + 100)::int;
    if not exists (select 1 from public.profiles where lower(nickname) = lower(cand)) then
      return cand;
    end if;
  end loop;
  return null;
end;
$$;

revoke execute on function public.suggest_nickname(text) from public;
grant  execute on function public.suggest_nickname(text) to anon, authenticated;

-- 2c. Regla del cambio único: elegir el nickname por primera vez es libre;
--     después solo se puede cambiar UNA vez. Nadie puede tocar el contador a mano.
--     (Un administrador sí puede corregir un nickname, p. ej. si es ofensivo.)
create or replace function public.protect_nickname()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  new.nickname_changes := old.nickname_changes;
  if new.nickname is distinct from old.nickname then
    if new.nickname is null then
      raise exception 'El nickname no puede quedar vacío';
    end if;
    if old.nickname is not null then
      if old.nickname_changes >= 1 then
        raise exception 'Ya cambiaste tu nickname una vez. No se puede cambiar de nuevo.';
      end if;
      new.nickname_changes := old.nickname_changes + 1;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_nickname on public.profiles;
create trigger profiles_protect_nickname
  before update on public.profiles
  for each row execute procedure public.protect_nickname();

-- 3. Al registrarse: guardar el nickname elegido en el formulario.
--    Si falta o ya lo tomó otro (p. ej. ingreso con Google), queda vacío
--    y la app le pide uno al entrar.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  nick text := nullif(trim(new.raw_user_meta_data ->> 'nickname'), '');
begin
  if nick is not null and (
       nick !~ '^[A-Za-z0-9_.]{3,20}$'
       or exists (select 1 from public.profiles where lower(nickname) = lower(nick))
     ) then
    nick := null;
  end if;

  insert into public.profiles (id, email, full_name, nickname)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    nick
  );
  insert into public.progress (user_id) values (new.id);
  return new;
end;
$$;

-- 4. Ranking: devuelve el nickname en lugar del nombre completo.
--    (Hay que borrarla y crearla de nuevo porque cambian sus columnas.)
drop function if exists public.get_leaderboard(integer);

create function public.get_leaderboard(lim integer default 10)
returns table (user_id uuid, nickname text, points integer, pos bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, coalesce(p.nickname, 'Postulante'), g.points, rank() over (order by g.points desc)
  from public.progress g join public.profiles p on p.id = g.user_id
  where p.role = 'postulante'
  order by g.points desc
  limit least(greatest(lim, 1), 100);
$$;

revoke execute on function public.get_leaderboard(integer) from public, anon;
grant  execute on function public.get_leaderboard(integer) to authenticated;

-- 5. Avisar a la API de Supabase que hay funciones nuevas (si no, puede tardar en verlas)
notify pgrst, 'reload schema';
