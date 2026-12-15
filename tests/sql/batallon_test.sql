-- Pruebas de supabase/04_batallon.sql en un PostgreSQL LOCAL (nunca en Supabase).
-- Uso: crear una base vacía y ejecutar en orden:
--   tests/sql/auth_stub.sql, supabase/schema.sql, 02_admin_v2.sql,
--   03_nickname.sql, 04_batallon.sql y este archivo (psql -v ON_ERROR_STOP=1).
-- A y B serán amigos; C es un desconocido.

\set ON_ERROR_STOP 1
create or replace function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FALLA: %', msg; end if; raise notice 'ok · %', msg; end $$;
create or replace function pg_temp.raises(stmt text, pat text, msg text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then
    if sqlerrm ilike '%' || pat || '%' then raise notice 'ok · %', msg; return; end if;
    raise exception 'FALLA: % (error inesperado: %)', msg, sqlerrm;
  end;
  raise exception 'FALLA: % (no dio error)', msg;
end $$;
grant execute on all functions in schema pg_temp to public;
create or replace function pg_temp.as_user(u uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u::text, false); $$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@x.pe', '{"full_name":"Ana Secreta","nickname":"Alfa_1"}'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'b@x.pe', '{"full_name":"Beto Privado","nickname":"Bravo_2"}'),
  ('cccccccc-0000-0000-0000-000000000003', 'c@x.pe', '{"full_name":"Carla Oculta","nickname":"Charlie_3"}');
update public.profiles set city = 'Lima';
-- marca antigua de C guardada como texto (antes de Mi Batallón)
insert into public.fitness_results (user_id, test, value, score) values ('cccccccc-0000-0000-0000-000000000003', 'run', '11:20', 70);

\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set C '''cccccccc-0000-0000-0000-000000000003'''

-- ---------- Privacidad: ninguna función devuelve datos personales ----------
select pg_temp.ok(not exists (
  select 1 from pg_proc p where p.proname like 'bat\_%'
    and p.proargnames && array['full_name','email','city','birthdate','weight','kg','cm']),
  'ninguna función bat_* devuelve nombre, correo, ciudad ni datos del cuerpo');

set role authenticated;

-- ---------- Las tablas no se leen directo ----------
select pg_temp.raises('select * from public.activities', 'permission denied', 'un postulante no puede leer la tabla de entrenamientos');
select pg_temp.raises('select * from public.friendships', 'permission denied', 'ni la de amistades');

-- ---------- Las funciones internas no se pueden llamar ----------
select pg_temp.raises('select public.bat_best_of(' || quote_literal(:C) || '::uuid, ''run'')', 'permission denied', 'nadie puede leer la marca de un desconocido con bat_best_of');
select pg_temp.raises('select public.bat_is_friend(' || quote_literal(:A) || '::uuid, ' || quote_literal(:B) || '::uuid)', 'permission denied', 'ni espiar amistades ajenas con bat_is_friend');

-- ---------- Sin sesión no se puede ----------
select pg_temp.raises('select public.bat_feed()', 'Inicia sesión', 'sin sesión: bat_feed pide iniciar sesión');

-- ---------- Búsqueda exacta por nickname ----------
select pg_temp.as_user(:A);
select pg_temp.ok((select count(*) from public.bat_search('BRAVO_2')) = 1, 'búsqueda exacta sin mayúsculas encuentra a Bravo_2');
select pg_temp.ok((select count(*) from public.bat_search('Bravo')) = 0, 'búsqueda parcial no lista a nadie');
select pg_temp.ok((select count(*) from public.bat_search('alfa_1')) = 0, 'no te encuentras a ti mismo');
select pg_temp.ok((select status from public.bat_search('bravo_2')) = 'none', 'estado inicial: none');

-- ---------- Solicitudes ----------
select pg_temp.ok(public.bat_request(:B) = 'sent', 'A envía solicitud a B');
select pg_temp.ok(public.bat_request(:B) = 'sent', 'repetir la solicitud no duplica');
select pg_temp.raises('select public.bat_request(' || quote_literal(:A) || ')', 'ti mismo', 'no puedes agregarte');
select pg_temp.as_user(:B);
select pg_temp.ok((select count(*) from public.bat_requests()) = 1, 'B ve 1 solicitud recibida');
select pg_temp.ok((select status from public.bat_search('alfa_1')) = 'received', 'B ve a A como received');
select pg_temp.ok(public.bat_request(:A) = 'accepted', 'si B también envía, se aceptan como amigos');
select pg_temp.ok((select count(*) from public.bat_friends()) = 1, 'B tiene 1 amigo');
select pg_temp.ok((select nickname from public.bat_friends()) = 'Alfa_1', 'el amigo se ve solo por nickname');
-- C pide a A y A rechaza
select pg_temp.as_user(:C);
select public.bat_request(:A);
select pg_temp.as_user(:A);
select public.bat_respond((select id from public.bat_requests()), false);
select pg_temp.ok((select count(*) from public.bat_friends()) = 1, 'A rechazó a C: sigue con 1 amigo');

-- ---------- No hay texto libre ----------
select pg_temp.raises($$select public.bat_log('workout', 'hola llámame al 999')$$, 'check', 'no se puede guardar un título inventado');

-- ---------- Publicar es opcional ----------
select public.bat_log('workout', 'Tren superior', null, null, 42) as wid \gset
select pg_temp.as_user(:B);
select pg_temp.ok((select count(*) from public.bat_feed()) = 0, 'B no ve lo que A no publicó');
select pg_temp.as_user(:A);
select public.bat_publish(:wid, true);
select pg_temp.as_user(:B);
select pg_temp.ok((select count(*) from public.bat_feed()) = 1, 'B ve lo que A publicó');
select pg_temp.ok((select nickname from public.bat_feed()) = 'Alfa_1', 'el muro muestra el nickname');
select pg_temp.as_user(:C);
select pg_temp.ok((select count(*) from public.bat_feed()) = 0, 'C (no amigo) no ve nada de A');
select pg_temp.raises('select public.bat_publish(' || :wid || ', false)', 'no es tuyo', 'C no puede ocultar lo de A');

-- ---------- ¡Arriba! ----------
select pg_temp.raises('select public.bat_kudo(' || :wid || ', true)', 'No puedes reaccionar', 'C no puede dar ¡Arriba! a A');
select pg_temp.as_user(:B);
select pg_temp.ok(public.bat_kudo(:wid, true) = 1, 'B da ¡Arriba! → 1');
select pg_temp.ok(public.bat_kudo(:wid, true) = 1, 'dar ¡Arriba! dos veces no suma doble');
select pg_temp.as_user(:A);
select pg_temp.raises('select public.bat_kudo(' || :wid || ', true)', 'No puedes reaccionar', 'A no puede darse ¡Arriba! a sí mismo');
select pg_temp.ok((select kudos from public.bat_feed() limit 1) = 1 and (select is_me from public.bat_feed() limit 1), 'A ve su publicación con 1 ¡Arriba!');
select pg_temp.ok((select nickname from public.bat_kudoers(:wid)) = 'Bravo_2', 'A ve que fue Bravo_2');
select pg_temp.ok(exists (select 1 from public.bat_news() where kind = 'kudo' and nickname = 'Bravo_2' and detail = 'Tren superior' and is_new),
  'A tiene la novedad «Bravo_2 te dio ¡Arriba! · Tren superior»');
select public.bat_seen();
select pg_temp.ok(not exists (select 1 from public.bat_news() where is_new), 'después de verlas, ya no hay novedades nuevas');

-- ---------- Podio ----------
select pg_temp.ok((select nickname from public.bat_podium() limit 1) = 'Alfa_1', 'podio: A primero con 1 publicado');

-- ---------- Reto de marca ----------
select pg_temp.raises('select public.bat_challenge(' || quote_literal(:B) || ', ''marca'', ''barras'')', 'Primero registra', 'sin marca propia no se puede retar');
select public.bat_log('test', null, null, null, null, 'barras', 12, 100);
select pg_temp.ok(public.bat_best('barras') = 12, 'la mejor marca de A en barras es 12');
select public.bat_challenge(:B, 'marca', 'barras', null, 999);
select pg_temp.ok((select goal from public.bat_challenges() where kind = 'marca') = 12, 'la meta la pone la base (12), no la app (999)');
select pg_temp.as_user(:C);
select pg_temp.raises('select public.bat_challenge(' || quote_literal(:A) || ', ''constancia'', null, ''km'', 10, ''week'')', 'Solo puedes retar', 'C no puede retar a A');
select pg_temp.as_user(:B);
select public.bat_challenge_respond((select id from public.bat_challenges() where status = 'pending'), true);
select public.bat_log('test', null, null, null, null, 'barras', 12, 100);
select pg_temp.ok((select status from public.bat_challenges() where kind = 'marca') = 'accepted', 'igualar la marca (12) no cumple el reto');
select public.bat_log('test', null, null, null, null, 'barras', 13, 100);
select pg_temp.ok((select status from public.bat_challenges() where kind = 'marca') = 'done', 'superarla (13) cumple el reto');
select pg_temp.ok((select n from public.bat_medals() where kind = 'marca') = 1, 'B gana la medalla Rompe Barrera');

-- ---------- Reto de constancia: 25 km esta semana ----------
select public.bat_challenge(:A, 'constancia', null, 'km', 25, 'week');
select pg_temp.as_user(:A);
select public.bat_challenge_respond((select id from public.bat_challenges() where status = 'pending'), true);
select public.bat_log('run', 'Carrera libre', 10, 3600);
select public.bat_log('run', 'Plan de carrera', 10, 3600);
select pg_temp.ok((select progress from public.bat_challenges() where kind = 'constancia') = 20, 'avance 20 de 25 km (cuenta aunque no se publique)');
select pg_temp.ok((select status from public.bat_challenges() where kind = 'constancia') = 'accepted', 'con 20 km sigue en curso');
select public.bat_log('run', 'Carrera libre', 5, 1500);
select pg_temp.ok((select status from public.bat_challenges() where kind = 'constancia') = 'done', 'con 25 km el reto se cumple');
select pg_temp.ok((select n from public.bat_medals() where kind = 'constancia') = 1, 'A gana la medalla Vuelo Constante');

-- ---------- Límites y opciones fijas ----------
select pg_temp.raises('select public.bat_challenge(' || quote_literal(:B) || ', ''constancia'', null, ''km'', 30, ''week'')', 'lista', 'una meta fuera de la lista se rechaza');
select public.bat_challenge(:B, 'constancia', null, 'sessions', 3, '7d');
select public.bat_challenge(:B, 'constancia', null, 'sessions', 4, '7d');
select public.bat_challenge(:B, 'constancia', null, 'sessions', 5, '7d');
select pg_temp.raises('select public.bat_challenge(' || quote_literal(:B) || ', ''constancia'', null, ''km'', 10, ''7d'')', '3 retos', 'máximo 3 retos activos por pareja');

-- ---------- Marca antigua en texto ----------
select pg_temp.as_user(:C);
select pg_temp.ok(public.bat_best('run') = 680, 'una marca antigua «11:20» se lee como 680 s');

-- ---------- Eliminar amigo ----------
select pg_temp.as_user(:B);
select public.bat_remove(:A);
select pg_temp.ok((select count(*) from public.bat_feed()) = 0, 'al eliminar a A, B deja de ver su muro');
select pg_temp.ok(not exists (select 1 from public.bat_challenges() where status in ('pending','accepted')), 'y los retos activos entre ellos se cierran');

-- ---------- Sin sesión (anon) no puede llamar ----------
reset role;
set role anon;
select pg_temp.raises('select public.bat_feed()', 'permission denied', 'un visitante sin cuenta no puede usar las funciones');
reset role;
\echo 'TODAS LAS PRUEBAS PASARON'
