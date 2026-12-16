-- Pruebas de supabase/05_consentimiento.sql en un PostgreSQL LOCAL (nunca en Supabase).
-- Se ejecuta después de auth_stub.sql, schema.sql, 02, 03, 04 y 05 (ver run.sh).
-- A y B son postulantes; S es staff (docente).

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
-- Entra como u; amr_age = hace cuántos segundos se identificó (null = sin amr en el token); how = método
create or replace function pg_temp.as_user(u uuid, amr_age int default 3600, how text default 'password') returns void language sql as $$
  select set_config('request.jwt.claim.sub', u::text, false),
         set_config('request.jwt.claims', case when amr_age is null then json_build_object('sub', u)::text
           else json_build_object('sub', u, 'amr', json_build_array(json_build_object('method', how,
             'timestamp', extract(epoch from now())::bigint - amr_age)))::text end, false); $$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-00000000000a', 'a@x.pe', '{"full_name":"Ana","nickname":"Alfa_9"}'),
  ('b0000000-0000-0000-0000-00000000000b', 'b@x.pe', '{"full_name":"Beto","nickname":"Bravo_9"}'),
  ('50000000-0000-0000-0000-000000000005', 's@x.pe', '{"full_name":"Staff","nickname":"Staff_9"}');
update public.profiles set role = 'docente' where id = '50000000-0000-0000-0000-000000000005';
update public.progress set data = '{"body":{"kg":70,"cm":172,"age":17,"sex":"m"},"answered":5}'
  where user_id in ('a0000000-0000-0000-0000-00000000000a', 'b0000000-0000-0000-0000-00000000000b');

\set A '''a0000000-0000-0000-0000-00000000000a'''
\set B '''b0000000-0000-0000-0000-00000000000b'''
\set S '''50000000-0000-0000-0000-000000000005'''

-- ---------- Permisos ----------
select pg_temp.ok(not has_table_privilege('authenticated', 'public.consents', 'insert')
  and not has_table_privilege('authenticated', 'public.consents', 'update')
  and not has_table_privilege('authenticated', 'public.consent_log', 'insert'),
  'nadie escribe directo en las tablas de consentimiento');
select pg_temp.ok(not has_function_privilege('anon', 'public.consent_accept(text, boolean)', 'execute')
  and not has_function_privilege('anon', 'public.delete_my_account()', 'execute'),
  'un visitante sin cuenta no puede usar las funciones');

set role authenticated;

-- ---------- Aceptar ----------
select pg_temp.as_user(:A);
select pg_temp.raises($$select public.consent_accept('', true)$$, 'versión', 'versión vacía no se acepta');
select pg_temp.raises($$select public.consent_accept(repeat('x', 21), true)$$, 'versión', 'versión demasiado larga no se acepta');
select pg_temp.raises($$select public.consent_health(false)$$, 'acuerdo', 'no se cambia la salud sin haber aceptado antes');
select public.consent_accept('2026-12-15', true);
select pg_temp.ok((select version = '2026-12-15' and health and health_at is not null from public.consents where user_id = :A),
  'aceptar guarda la versión y la autorización de salud con fecha');

select pg_temp.as_user(:B);
select public.consent_accept('2026-12-15', false);
select pg_temp.ok((select not health and health_at is null from public.consents where user_id = :B),
  'sin autorización de salud queda registrado como no autorizado');
select pg_temp.ok((select count(*) = 0 from public.consents where user_id = :A),
  'un postulante no ve el consentimiento de otro');

reset role;
select pg_temp.ok((select not (data ? 'body') and (data->>'answered')::int = 5 from public.progress where user_id = :B),
  'sin autorización se borran peso, talla, edad y sexo de la nube, y el resto del progreso queda');
select pg_temp.ok((select data ? 'body' from public.progress where user_id = :A), 'con autorización los datos de salud se mantienen');
select pg_temp.ok((select array_agg(action order by id) = array['acepta','salud_no'] from public.consent_log where user_id = :B),
  'el historial registra la aceptación y la negativa de salud');
set role authenticated;

-- ---------- Quitar y volver a dar la autorización ----------
select pg_temp.as_user(:A);
select public.consent_health(false);
reset role;
select pg_temp.ok((select not health and health_at is null from public.consents where user_id = :A), 'quitar la autorización la registra');
select pg_temp.ok((select not (data ? 'body') from public.progress where user_id = :A), 'quitar la autorización borra los datos de salud de la nube');
set role authenticated;
select pg_temp.as_user(:A);
select public.consent_health(true);
select public.consent_health(true);   -- repetir no duplica el historial
reset role;
select pg_temp.ok((select array_agg(action order by id) = array['acepta','salud_si','salud_no','salud_si'] from public.consent_log where user_id = :A),
  'el historial registra cada cambio, sin repetir');

-- ---------- Nueva versión del texto ----------
set role authenticated;
select pg_temp.as_user(:A);
select public.consent_accept('2027-01-01', true);
select pg_temp.ok((select version = '2027-01-01' and health from public.consents where user_id = :A), 'aceptar una versión nueva la actualiza');

-- ---------- Staff ----------
select pg_temp.as_user(:S);
select pg_temp.ok((select count(*) = 2 from public.consents), 'el staff puede ver los consentimientos (prueba ante reclamos)');
select pg_temp.ok((select count(*) >= 5 from public.consent_log), 'el staff puede ver el historial');

-- ---------- Eliminar la cuenta ----------
select pg_temp.as_user(:B, null);
select pg_temp.raises('select public.delete_my_account()', 'código', 'sin identificación en el token no se elimina');
select pg_temp.as_user(:B, 30, 'password');
select pg_temp.raises('select public.delete_my_account()', 'código', 'con contraseña reciente no basta: hace falta el código del correo');
select pg_temp.as_user(:B, 30, 'oauth');
select pg_temp.raises('select public.delete_my_account()', 'código', 'con Google reciente no basta: hace falta el código del correo');
select pg_temp.as_user(:B, 900, 'otp');
select pg_temp.raises('select public.delete_my_account()', 'código', 'código del correo de hace más de 10 minutos no sirve');
reset role;
select pg_temp.ok(exists (select 1 from auth.users where id = :B), 'los intentos rechazados no borran nada');
set role authenticated;
select pg_temp.as_user(:B, 30, 'otp');
select public.delete_my_account();
reset role;
select pg_temp.ok(not exists (select 1 from auth.users where id = :B)
  and not exists (select 1 from public.profiles where id = :B)
  and not exists (select 1 from public.progress where user_id = :B)
  and not exists (select 1 from public.consents where user_id = :B),
  'eliminar la cuenta borra usuario, perfil, progreso y consentimiento');
select pg_temp.ok(exists (select 1 from auth.users where id = :A), 'eliminar una cuenta no toca las demás');

set role anon;
select pg_temp.raises('select public.delete_my_account()', 'permission denied', 'un visitante no puede llamar a eliminar');
reset role;
\echo 'TODAS LAS PRUEBAS DE CONSENTIMIENTO PASARON'
