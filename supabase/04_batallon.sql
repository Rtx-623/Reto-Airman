-- =====================================================================
--  AIRMAN · Actualización 4 · «Mi Batallón» (amigos, ¡Arriba! y retos)
--  Ejecutar UNA vez en Supabase → SQL Editor, después de 03_nickname.sql
--  y ANTES de publicar la versión de la app que trae Mi Batallón.
--
--  Privacidad (postulantes de 14 a 21 años):
--  - Entre postulantes solo se ve el nickname y el entrenamiento.
--    Nunca nombre, correo, ciudad, edad, peso, IMC ni nada personal.
--  - No hay texto libre: títulos y retos salen de listas fijas.
--  - Un entrenamiento solo lo ven los amigos si su dueño lo publica.
--  - Las tablas no se leen directo: todo pasa por las funciones bat_*,
--    que comprueban la amistad.
-- =====================================================================

-- ---------- 1. TABLAS --------------------------------------------------

-- Cuándo vio el postulante sus novedades por última vez
alter table public.profiles add column if not exists social_seen_at timestamptz not null default now();

-- Amistades: una fila por pareja (pendiente o aceptada)
create table if not exists public.friendships (
  id          bigint generated always as identity primary key,
  requester   uuid not null references public.profiles (id) on delete cascade,
  addressee   uuid not null references public.profiles (id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester <> addressee)
);
create unique index if not exists friendships_pair_key
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee_idx on public.friendships (addressee, status);

-- Entrenamientos terminados. Privados hasta que su dueño los publique.
create table if not exists public.activities (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('run', 'workout', 'test')),
  title       text check (title is null or title in (
                'Tren superior', 'Tren inferior', 'Resistencia', 'Core + movilidad',
                'Plan de carrera', 'Carrera libre')),
  km          numeric(6,2) check (km is null or (km > 0 and km <= 200)),
  seconds     integer check (seconds is null or (seconds > 0 and seconds <= 86400)),
  minutes     integer check (minutes is null or minutes between 1 and 600),
  test        text check (test is null or test in ('run', 'nat', 'barras', 'abd', 'flex')),
  value_num   numeric check (value_num is null or (value_num > 0 and value_num <= 100000)),
  score       integer check (score is null or score between 0 and 100),
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists activities_user_idx on public.activities (user_id, created_at desc);

-- ¡Arriba! (una por persona y publicación)
create table if not exists public.kudos (
  activity_id bigint not null references public.activities (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (activity_id, user_id)
);

-- Retos entre amigos
create table if not exists public.challenges (
  id          bigint generated always as identity primary key,
  kind        text not null check (kind in ('marca', 'constancia')),
  challenger  uuid not null references public.profiles (id) on delete cascade,
  challenged  uuid not null references public.profiles (id) on delete cascade,
  test        text check (test is null or test in ('run', 'nat', 'barras', 'abd', 'flex')),
  metric      text check (metric is null or metric in ('km', 'sessions')),
  goal        numeric not null,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  status      text not null default 'pending'
              check (status in ('pending', 'accepted', 'declined', 'done', 'failed', 'expired')),
  done_at     timestamptz,
  created_at  timestamptz not null default now(),
  check (challenger <> challenged)
);
create index if not exists challenges_challenged_idx on public.challenges (challenged, status);
create index if not exists challenges_challenger_idx on public.challenges (challenger, status);

-- Nadie lee ni escribe estas tablas directamente: solo las funciones bat_*
alter table public.friendships enable row level security;
alter table public.activities  enable row level security;
alter table public.kudos       enable row level security;
alter table public.challenges  enable row level security;
revoke all on public.friendships, public.activities, public.kudos, public.challenges from anon, authenticated;

-- ---------- 2. AYUDANTES (internos) ------------------------------------

-- Yo (o error si no hay sesión)
create or replace function public.bat_me()
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión para usar Mi Batallón'; end if;
  return auth.uid();
end;
$$;

-- Inicio del día y de la semana (lunes) con la hora de Perú
create or replace function public.bat_day_start()
returns timestamptz language sql stable set search_path = '' as $$
  select (date_trunc('day', now() at time zone 'America/Lima')) at time zone 'America/Lima';
$$;
create or replace function public.bat_week_start()
returns timestamptz language sql stable set search_path = '' as $$
  select (date_trunc('week', now() at time zone 'America/Lima')) at time zone 'America/Lima';
$$;

create or replace function public.bat_is_friend(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and least(f.requester, f.addressee) = least(a, b)
      and greatest(f.requester, f.addressee) = greatest(a, b)
  );
$$;

-- ¿En esta prueba gana el menor valor? (tiempos)
create or replace function public.bat_lower_is_better(t text)
returns boolean language sql immutable set search_path = '' as $$
  select t in ('run', 'nat');
$$;

-- Convierte una marca guardada como texto («12 reps», «11:20», «38.5») a número
create or replace function public.bat_parse_mark(v text)
returns numeric language plpgsql immutable set search_path = '' as $$
declare m text[];
begin
  if v is null then return null; end if;
  m := regexp_match(v, '^\s*(\d+)\s*reps?\s*$');
  if m is not null then return m[1]::numeric; end if;
  m := regexp_match(v, '^\s*(\d+):(\d{1,2}(?:\.\d+)?)\s*$');
  if m is not null then return m[1]::numeric * 60 + m[2]::numeric; end if;
  m := regexp_match(v, '^\s*(\d+(?:\.\d+)?)\s*$');
  if m is not null then return m[1]::numeric; end if;
  return null;
end;
$$;

-- Mejor marca de un postulante en una prueba (entre since y until)
create or replace function public.bat_best_of(uid uuid, t text,
  since timestamptz default '-infinity', until timestamptz default 'infinity')
returns numeric language sql stable security definer set search_path = '' as $$
  with v as (
    select a.value_num as x from public.activities a
    where a.user_id = uid and a.kind = 'test' and a.test = t and a.value_num is not null
      and a.created_at >= since and a.created_at <= until
    union all
    select public.bat_parse_mark(r.value) from public.fitness_results r
    where r.user_id = uid and r.test = t and r.created_at >= since and r.created_at <= until
  )
  select case when public.bat_lower_is_better(t) then min(x) else max(x) end
  from v where x is not null and x > 0;
$$;

-- Avance de un reto (marca: mejor marca en el plazo; constancia: km o sesiones)
create or replace function public.bat_progress(c public.challenges)
returns numeric language sql stable security definer set search_path = '' as $$
  select case
    when c.kind = 'marca' then public.bat_best_of(c.challenged, c.test, c.created_at, c.ends_at)
    when c.metric = 'km' then (
      select coalesce(sum(a.km), 0) from public.activities a
      where a.user_id = c.challenged and a.km is not null
        and a.created_at >= c.starts_at and a.created_at < c.ends_at)
    else (
      select count(*)::numeric from public.activities a
      where a.user_id = c.challenged and a.kind in ('run', 'workout')
        and a.created_at >= c.starts_at and a.created_at < c.ends_at)
  end;
$$;

create or replace function public.bat_achieved(c public.challenges, p numeric)
returns boolean language sql immutable set search_path = '' as $$
  select case
    when p is null then false
    when c.kind = 'marca' and public.bat_lower_is_better(c.test) then p < c.goal
    when c.kind = 'marca' then p > c.goal
    else p >= c.goal
  end;
$$;

-- Resumen legible de un entrenamiento (sin texto libre: sale de listas fijas)
create or replace function public.bat_label(a public.activities)
returns text language sql stable set search_path = '' as $$
  select case a.kind
    when 'workout' then coalesce(a.title, 'Entrenamiento')
    when 'run' then 'carrera de ' || replace(trim(to_char(a.km, 'FM990.99')), '.', ',') || ' km'
    else 'prueba de ' || case a.test when 'run' then 'carrera 2400 m' when 'nat' then 'natación 50 m'
      when 'barras' then 'barras' when 'abd' then 'abdominales' else 'flexiones' end
  end;
$$;

-- ---------- 3. AMIGOS --------------------------------------------------

create or replace function public.bat_search(nick text)
returns table (user_id uuid, nickname text, status text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nickname,
    case when f.id is null then 'none'
         when f.status = 'accepted' then 'friends'
         when f.requester = public.bat_me() then 'sent'
         else 'received' end
  from public.profiles p
  left join public.friendships f
    on least(f.requester, f.addressee) = least(p.id, public.bat_me())
   and greatest(f.requester, f.addressee) = greatest(p.id, public.bat_me())
  where p.nickname is not null
    and lower(p.nickname) = lower(trim(nick))
    and p.id <> public.bat_me();
$$;

create or replace function public.bat_request(target uuid)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := public.bat_me();
  f public.friendships;
begin
  if target = me then raise exception 'No puedes agregarte a ti mismo'; end if;
  if not exists (select 1 from public.profiles where id = target and nickname is not null) then
    raise exception 'No existe ese postulante';
  end if;
  select * into f from public.friendships
  where least(requester, addressee) = least(me, target) and greatest(requester, addressee) = greatest(me, target);
  if found then
    if f.status = 'accepted' then return 'friends'; end if;
    if f.requester = me then return 'sent'; end if;
    update public.friendships set status = 'accepted', accepted_at = now() where id = f.id;   -- él ya me lo pidió
    return 'accepted';
  end if;
  if (select count(*) from public.friendships where requester = me and created_at >= public.bat_day_start()) >= 20 then
    raise exception 'Llegaste al límite de 20 solicitudes por hoy. Inténtalo mañana.';
  end if;
  if (select count(*) from public.friendships where status = 'accepted' and me in (requester, addressee)) >= 100 then
    raise exception 'Tu batallón ya tiene 100 amigos, el máximo.';
  end if;
  if (select count(*) from public.friendships where status = 'accepted' and target in (requester, addressee)) >= 100 then
    raise exception 'El batallón de ese postulante está completo.';
  end if;
  insert into public.friendships (requester, addressee) values (me, target);
  return 'sent';
end;
$$;

create or replace function public.bat_respond(req_id bigint, accept boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.bat_me();
begin
  if accept then
    update public.friendships set status = 'accepted', accepted_at = now()
    where id = req_id and addressee = me and status = 'pending';
  else
    delete from public.friendships where id = req_id and addressee = me and status = 'pending';
  end if;
  if not found then raise exception 'Esa solicitud ya no existe'; end if;
end;
$$;

-- Elimina a un amigo (o cancela una solicitud) y cierra los retos pendientes entre ambos
create or replace function public.bat_remove(friend uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.bat_me();
begin
  delete from public.friendships
  where least(requester, addressee) = least(me, friend) and greatest(requester, addressee) = greatest(me, friend);
  update public.challenges set status = 'expired'
  where status in ('pending', 'accepted')
    and ((challenger = me and challenged = friend) or (challenger = friend and challenged = me));
end;
$$;

create or replace function public.bat_friends()
returns table (user_id uuid, nickname text, points integer, medals integer, trained_today boolean, week_count integer)
language sql stable security definer set search_path = '' as $$
  with fr as (
    select case when f.requester = public.bat_me() then f.addressee else f.requester end as fid
    from public.friendships f
    where f.status = 'accepted' and public.bat_me() in (f.requester, f.addressee)
  )
  select p.id, coalesce(p.nickname, 'Postulante'), coalesce(g.points, 0),
    (select count(*) from public.challenges c where c.challenged = p.id and c.status = 'done')::int,
    exists (select 1 from public.activities a where a.user_id = p.id and a.published and a.created_at >= public.bat_day_start()),
    (select count(*) from public.activities a where a.user_id = p.id and a.published and a.created_at >= public.bat_week_start())::int
  from fr join public.profiles p on p.id = fr.fid
  left join public.progress g on g.user_id = p.id
  order by lower(coalesce(p.nickname, ''));
$$;

create or replace function public.bat_requests()
returns table (id bigint, user_id uuid, nickname text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select f.id, p.id, coalesce(p.nickname, 'Postulante'), f.created_at
  from public.friendships f join public.profiles p on p.id = f.requester
  where f.addressee = public.bat_me() and f.status = 'pending'
  order by f.created_at desc;
$$;

-- ---------- 4. ENTRENAMIENTOS, MURO Y ¡ARRIBA! -------------------------

create or replace function public.bat_log(kind text, title text default null, km numeric default null,
  seconds integer default null, minutes integer default null, test text default null,
  value_num numeric default null, score integer default null)
returns bigint language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.bat_me(); new_id bigint;
begin
  if (select count(*) from public.activities a where a.user_id = me and a.created_at >= public.bat_day_start()) >= 40 then
    raise exception 'Demasiados entrenamientos registrados hoy';
  end if;
  insert into public.activities (user_id, kind, title, km, seconds, minutes, test, value_num, score)
  values (me, kind, title, km, seconds, minutes, test, value_num, score)
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.bat_publish(activity_id bigint, on_ boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.activities set published = on_ where id = activity_id and user_id = public.bat_me();
  if not found then raise exception 'Ese entrenamiento no es tuyo'; end if;
end;
$$;

create or replace function public.bat_feed(lim integer default 30)
returns table (activity_id bigint, user_id uuid, nickname text, is_me boolean, kind text, title text,
  km numeric, seconds integer, minutes integer, test text, value_num numeric, score integer,
  created_at timestamptz, kudos integer, mine_kudo boolean)
language sql stable security definer set search_path = '' as $$
  select a.id, a.user_id, coalesce(p.nickname, 'Postulante'), a.user_id = public.bat_me(), a.kind, a.title,
    a.km, a.seconds, a.minutes, a.test, a.value_num, a.score, a.created_at,
    (select count(*) from public.kudos k where k.activity_id = a.id)::int,
    exists (select 1 from public.kudos k where k.activity_id = a.id and k.user_id = public.bat_me())
  from public.activities a join public.profiles p on p.id = a.user_id
  where a.published
    and (a.user_id = public.bat_me() or public.bat_is_friend(a.user_id, public.bat_me()))
  order by a.created_at desc
  limit least(greatest(lim, 1), 50);
$$;

create or replace function public.bat_kudo(activity_id bigint, on_ boolean)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.bat_me(); owner uuid;
begin
  select a.user_id into owner from public.activities a where a.id = bat_kudo.activity_id and a.published;
  if owner is null or not public.bat_is_friend(owner, me) then
    raise exception 'No puedes reaccionar a ese entrenamiento';
  end if;
  if on_ then
    insert into public.kudos (activity_id, user_id) values (bat_kudo.activity_id, me) on conflict do nothing;
  else
    delete from public.kudos k where k.activity_id = bat_kudo.activity_id and k.user_id = me;
  end if;
  return (select count(*) from public.kudos k where k.activity_id = bat_kudo.activity_id);
end;
$$;

create or replace function public.bat_kudoers(activity_id bigint)
returns table (nickname text)
language sql stable security definer set search_path = '' as $$
  select coalesce(p.nickname, 'Postulante')
  from public.kudos k
  join public.activities a on a.id = k.activity_id
  join public.profiles p on p.id = k.user_id
  where k.activity_id = bat_kudoers.activity_id and a.published
    and (a.user_id = public.bat_me() or public.bat_is_friend(a.user_id, public.bat_me()))
  order by k.created_at desc;
$$;

-- Podio de la semana: entrenamientos publicados (yo + mis amigos)
create or replace function public.bat_podium()
returns table (nickname text, is_me boolean, cnt integer)
language sql stable security definer set search_path = '' as $$
  with people as (
    select public.bat_me() as uid
    union
    select case when f.requester = public.bat_me() then f.addressee else f.requester end
    from public.friendships f where f.status = 'accepted' and public.bat_me() in (f.requester, f.addressee)
  )
  select coalesce(p.nickname, 'Postulante'), p.id = public.bat_me(),
    (select count(*) from public.activities a where a.user_id = p.id and a.published
       and a.created_at >= public.bat_week_start())::int as c
  from people x join public.profiles p on p.id = x.uid
  order by c desc, lower(coalesce(p.nickname, ''))
  limit 3;
$$;

-- ---------- 5. RETOS Y MEDALLAS ----------------------------------------

create or replace function public.bat_best(test text)
returns numeric language sql stable security definer set search_path = '' as $$
  select public.bat_best_of(public.bat_me(), test);
$$;

create or replace function public.bat_challenge(target uuid, kind text, test text default null,
  metric text default null, goal numeric default null, span text default '7d')
returns bigint language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := public.bat_me();
  g numeric; s timestamptz; e timestamptz; new_id bigint;
begin
  if not public.bat_is_friend(me, target) then raise exception 'Solo puedes retar a amigos de tu batallón'; end if;
  if (select count(*) from public.challenges c
      where c.status in ('pending', 'accepted') and c.ends_at > now()
        and ((c.challenger = me and c.challenged = target) or (c.challenger = target and c.challenged = me))) >= 3 then
    raise exception 'Ya tienen 3 retos activos entre ustedes. Terminen uno primero.';
  end if;
  if kind = 'marca' then
    if test is null or test not in ('run', 'nat', 'barras', 'abd', 'flex') then raise exception 'Elige una prueba'; end if;
    g := public.bat_best_of(me, test);          -- la marca la pone la base, no la app
    if g is null then raise exception 'Primero registra tu marca en esa prueba'; end if;
    s := now(); e := now() + interval '7 days'; metric := null;
  elsif kind = 'constancia' then
    test := null;
    if metric = 'km' and goal in (10, 15, 25) then g := goal;
    elsif metric = 'sessions' and goal in (3, 4, 5) then g := goal;
    else raise exception 'Elige una meta de la lista'; end if;
    if span = 'week' then s := public.bat_week_start(); e := s + interval '7 days';
    elsif span = '7d' then s := now(); e := now() + interval '7 days';
    else raise exception 'Elige el plazo'; end if;
  else
    raise exception 'Tipo de reto no válido';
  end if;
  insert into public.challenges (kind, challenger, challenged, test, metric, goal, starts_at, ends_at)
  values (kind, me, target, test, metric, g, s, e)
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.bat_challenge_respond(challenge_id bigint, accept boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.challenges set status = case when accept then 'accepted' else 'declined' end
  where id = challenge_id and challenged = public.bat_me() and status = 'pending' and ends_at > now();
  if not found then raise exception 'Ese reto ya no está disponible'; end if;
end;
$$;

-- Lista mis retos (y actualiza los que terminaron)
create or replace function public.bat_challenges()
returns table (id bigint, kind text, role text, other_nickname text, test text, metric text, goal numeric,
  progress numeric, status text, starts_at timestamptz, ends_at timestamptz, created_at timestamptz)
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.bat_me(); c public.challenges;
begin
  for c in select * from public.challenges x
           where me in (x.challenger, x.challenged) and x.status in ('pending', 'accepted') loop
    if c.status = 'accepted' and public.bat_achieved(c, public.bat_progress(c)) then
      update public.challenges set status = 'done', done_at = now() where public.challenges.id = c.id;
    elsif c.ends_at <= now() then
      update public.challenges set status = case when c.status = 'accepted' then 'failed' else 'expired' end
      where public.challenges.id = c.id;
    end if;
  end loop;

  return query
  select x.id, x.kind, case when x.challenger = me then 'challenger' else 'challenged' end,
    coalesce(p.nickname, 'Postulante'), x.test, x.metric, x.goal, public.bat_progress(x),
    x.status, x.starts_at, x.ends_at, x.created_at
  from public.challenges x
  join public.profiles p on p.id = case when x.challenger = me then x.challenged else x.challenger end
  where me in (x.challenger, x.challenged)
    and (x.status in ('pending', 'accepted') or coalesce(x.done_at, x.ends_at) > now() - interval '30 days')
  order by case x.status when 'pending' then 0 when 'accepted' then 1 else 2 end, x.ends_at;
end;
$$;

create or replace function public.bat_medals()
returns table (kind text, n integer)
language sql stable security definer set search_path = '' as $$
  select c.kind, count(*)::int from public.challenges c
  where c.challenged = public.bat_me() and c.status = 'done'
  group by c.kind;
$$;

-- ---------- 6. NOVEDADES -----------------------------------------------

create or replace function public.bat_news()
returns table (kind text, nickname text, detail text, ref bigint, created_at timestamptz, is_new boolean)
language sql stable security definer set search_path = '' as $$
  with me as (select public.bat_me() as id,
                     (select social_seen_at from public.profiles where id = public.bat_me()) as seen),
  n as (
    select 'request'::text as kind, p.nickname, ''::text as detail, f.id as ref, f.created_at
    from public.friendships f join public.profiles p on p.id = f.requester, me
    where f.addressee = me.id and f.status = 'pending'
    union all
    select 'accepted', p.nickname, '', f.id, f.accepted_at
    from public.friendships f join public.profiles p on p.id = f.addressee, me
    where f.requester = me.id and f.status = 'accepted'
    union all
    select 'kudo', p.nickname, public.bat_label(a), a.id, k.created_at
    from public.kudos k join public.activities a on a.id = k.activity_id
    join public.profiles p on p.id = k.user_id, me
    where a.user_id = me.id and k.user_id <> me.id
    union all
    select 'challenge', p.nickname, c.kind, c.id, c.created_at
    from public.challenges c join public.profiles p on p.id = c.challenger, me
    where c.challenged = me.id and c.status = 'pending' and c.ends_at > now()
    union all
    select 'result_' || c.status, p.nickname, c.kind, c.id, coalesce(c.done_at, c.ends_at)
    from public.challenges c
    join public.profiles p on p.id = case when c.challenger = (select id from me) then c.challenged else c.challenger end, me
    where me.id in (c.challenger, c.challenged) and c.status in ('done', 'failed')
  )
  select n.kind, coalesce(n.nickname, 'Postulante'), n.detail, n.ref, n.created_at, n.created_at > me.seen
  from n, me
  where n.created_at > now() - interval '30 days'
  order by n.created_at desc
  limit 30;
$$;

create or replace function public.bat_seen()
returns void language sql volatile security definer set search_path = '' as $$
  update public.profiles set social_seen_at = now() where id = public.bat_me();
$$;

-- ---------- 7. PERMISOS -------------------------------------------------
-- Supabase deja toda función nueva abierta a anon y authenticated: primero se cierra
-- todo (también las internas, como bat_best_of) y luego se abren solo las públicas.
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'bat\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;

grant execute on function
  public.bat_search(text), public.bat_request(uuid), public.bat_respond(bigint, boolean),
  public.bat_remove(uuid), public.bat_friends(), public.bat_requests(),
  public.bat_log(text, text, numeric, integer, integer, text, numeric, integer),
  public.bat_publish(bigint, boolean), public.bat_feed(integer), public.bat_kudo(bigint, boolean),
  public.bat_kudoers(bigint), public.bat_podium(), public.bat_best(text),
  public.bat_challenge(uuid, text, text, text, numeric, text), public.bat_challenge_respond(bigint, boolean),
  public.bat_challenges(), public.bat_medals(), public.bat_news(), public.bat_seen()
to authenticated;

-- Avisar a la API de Supabase que hay funciones nuevas
notify pgrst, 'reload schema';
