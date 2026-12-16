-- =====================================================================
-- AIRMAN · 05 · Acuerdo de tratamiento de datos (Ley N.° 29733)
-- Ejecutar UNA vez en Supabase → SQL Editor, después de 04_batallon.sql.
--
-- · consents: qué versión del acuerdo aceptó cada postulante, cuándo,
--   y si autorizó el uso de sus datos de salud (peso, talla, edad, sexo).
-- · consent_log: historial de cada aceptación y de cada cambio de la
--   autorización de salud (prueba ante un reclamo).
-- · Nadie escribe directo en estas tablas: solo con las funciones de abajo.
-- · Quitar la autorización de salud borra esos datos de la nube.
-- · delete_my_account(): el postulante elimina su cuenta y todo lo
--   suyo (en cascada). Exige haber ingresado el CÓDIGO enviado a su
--   correo en los últimos 10 minutos: lo comprueba el token (amr = otp).
--   La contraseña o Google solos no bastan.
-- · Requisito en Supabase → Authentication → Email Templates → «Magic Link»:
--   el correo debe incluir el código {{ .Token }} (ver GUIA).
-- =====================================================================

create table if not exists public.consents (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  version      text not null,
  accepted_at  timestamptz not null default now(),
  health       boolean not null default false,
  health_at    timestamptz,
  updated_at   timestamptz not null default now()
);

create table if not exists public.consent_log (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references public.profiles (id) on delete cascade,
  version  text not null,
  action   text not null check (action in ('acepta', 'salud_si', 'salud_no')),
  at       timestamptz not null default now()
);
create index if not exists consent_log_user on public.consent_log (user_id, id);

alter table public.consents    enable row level security;
alter table public.consent_log enable row level security;

revoke all on public.consents, public.consent_log from public, anon, authenticated;
grant select on public.consents, public.consent_log to authenticated;

drop policy if exists "consentimiento: ver propio o staff" on public.consents;
create policy "consentimiento: ver propio o staff" on public.consents
  for select to authenticated using (user_id = auth.uid() or public.is_staff());

drop policy if exists "historial: ver propio o staff" on public.consent_log;
create policy "historial: ver propio o staff" on public.consent_log
  for select to authenticated using (user_id = auth.uid() or public.is_staff());

-- ---------- Aceptar el acuerdo (al registrarse, al entrar o con una versión nueva) ----------
create or replace function public.consent_accept(p_version text, p_health boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  prev boolean;
begin
  if u is null then raise exception 'Necesitas iniciar sesión'; end if;
  if coalesce(btrim(p_version), '') = '' or length(p_version) > 20 then
    raise exception 'Versión del acuerdo no válida';
  end if;
  select c.health into prev from public.consents c where c.user_id = u;

  insert into public.consents as c (user_id, version, accepted_at, health, health_at, updated_at)
  values (u, p_version, now(), coalesce(p_health, false), case when p_health then now() end, now())
  on conflict (user_id) do update set
    version = excluded.version, accepted_at = now(), health = excluded.health, updated_at = now(),
    health_at = case when not excluded.health then null
                     when c.health then c.health_at else now() end;

  insert into public.consent_log (user_id, version, action) values (u, p_version, 'acepta');
  if prev is distinct from coalesce(p_health, false) then
    insert into public.consent_log (user_id, version, action)
    values (u, p_version, case when p_health then 'salud_si' else 'salud_no' end);
  end if;
  if not coalesce(p_health, false) then
    update public.progress set data = data - 'body' where user_id = u;
  end if;
end $$;

-- ---------- Dar o quitar la autorización de salud (desde Mi perfil) ----------
create or replace function public.consent_health(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  cur public.consents;
begin
  if u is null then raise exception 'Necesitas iniciar sesión'; end if;
  select * into cur from public.consents where user_id = u;
  if not found then raise exception 'Primero acepta el acuerdo de datos'; end if;
  if cur.health = coalesce(p_on, false) then return; end if;
  update public.consents set health = coalesce(p_on, false),
    health_at = case when p_on then now() end, updated_at = now() where user_id = u;
  insert into public.consent_log (user_id, version, action)
  values (u, cur.version, case when p_on then 'salud_si' else 'salud_no' end);
  if not coalesce(p_on, false) then
    update public.progress set data = data - 'body' where user_id = u;
  end if;
end $$;

-- ---------- Eliminar la propia cuenta (todo se borra en cascada) ----------
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  last_auth bigint;
begin
  if u is null then raise exception 'Necesitas iniciar sesión'; end if;
  -- solo cuenta el código enviado al correo (otp / magiclink)
  select max((e ->> 'timestamp')::bigint) into last_auth
    from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) e
   where e ->> 'method' in ('otp', 'magiclink');
  if last_auth is null or last_auth < extract(epoch from now())::bigint - 600 then
    raise exception 'Confirma con el código enviado a tu correo para eliminar tu cuenta' using errcode = '42501';
  end if;
  delete from auth.users where id = u;
end $$;

-- Solo los postulantes con sesión pueden usar estas funciones
revoke all on function public.consent_accept(text, boolean), public.consent_health(boolean),
  public.delete_my_account() from public, anon, authenticated;
grant execute on function public.consent_accept(text, boolean), public.consent_health(boolean),
  public.delete_my_account() to authenticated;
