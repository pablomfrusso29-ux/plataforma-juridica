-- Prueba de voces y fuente_voces. Correr después de aplicar
-- 20261226000000_voces.sql (y las migraciones de la biblioteca).
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0

insert into auth.users (id) values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222')
on conflict do nothing;

-- Carga de prueba (como el panel de Supabase): dos voces y dos sugerencias.
insert into voces (id, codigo, nombre, materia, sinonimos) values
  (990001, 'PRU.001', 'Silencio de prueba', 'Procedimiento administrativo', '{"mutismo de prueba"}'),
  (990002, 'PRU.002', 'Plazo de prueba', 'Procedimiento administrativo', '{}');
insert into fuente_voces (fuente_tipo, fuente_id, voz_id, origen) values
  ('referencia', '900001', 990001, 'automatica'),
  ('referencia', '900002', 990001, 'automatica');

\echo '-- debe fallar: sin sesión no se leen las voces'
set role anon;
select count(*) from voces where id = 990001;

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"app_metadata": {}}';

\echo '-- ok: un usuario común lee voces (2) y sugerencias (2)'
select count(*) as voces from voces where id >= 990001;
select count(*) as sugeridas from fuente_voces where voz_id = 990001;
\echo '-- un usuario común no valida (0 filas)'
update fuente_voces set estado = 'validada', validado_por = auth.uid(), validado_el = now() where voz_id = 990001;
select count(*) as validadas from fuente_voces where estado = 'validada' and voz_id = 990001;
\echo '-- debe fallar: un usuario común no carga voces'
insert into voces (id, codigo, nombre) values (990003, 'PRU.003', 'Intento');
\echo '-- debe fallar: un usuario común no carga sugerencias'
insert into fuente_voces (fuente_tipo, fuente_id, voz_id, origen) values ('referencia', '1', 990002, 'manual');

\echo '-- ok: un editor valida una (1 fila) firmada con su usuario'
set request.jwt.claims = '{"app_metadata": {"rol": "editor"}}';
update fuente_voces set estado = 'validada', validado_por = auth.uid(), validado_el = now()
where fuente_id = '900001' and voz_id = 990001;
select estado, validado_por is not null as firmada from fuente_voces where fuente_id = '900001';
\echo '-- ok: el editor cambia la voz de la otra y la valida'
update fuente_voces set voz_id = 990002, estado = 'validada', validado_por = auth.uid(), validado_el = now()
where fuente_id = '900002';
select voz_id, estado from fuente_voces where fuente_id = '900002';
\echo '-- debe fallar: validar a nombre de otro usuario'
update fuente_voces set estado = 'descartada', validado_por = '22222222-2222-2222-2222-222222222222', validado_el = now()
where fuente_id = '900001';
\echo '-- debe fallar: validar sin fecha'
update fuente_voces set estado = 'descartada', validado_por = auth.uid(), validado_el = null where fuente_id = '900001';
\echo '-- debe fallar: el editor no cambia de qué fuente es'
update fuente_voces set fuente_id = '1' where fuente_id = '900001';
\echo '-- debe fallar: el editor no borra'
delete from fuente_voces where fuente_id = '900001';

reset role;
delete from fuente_voces where voz_id in (990001, 990002);
delete from voces where id in (990001, 990002);
