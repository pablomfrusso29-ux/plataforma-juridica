-- Prueba del diálogo con la IA. Correr después de aplicar todas las migraciones.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f7000000-0000-0000-0000-00000000000a'), ('f7000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f7000000-0000-0000-0000-00000000000a';
insert into clientes (id, nombre) values ('f7000000-0000-0000-0000-0000000000c1', 'Cliente de prueba');
reset role;
insert into consultas (id, user_id, cliente_id, titulo) values ('f7000000-0000-0000-0000-0000000000d1', 'f7000000-0000-0000-0000-00000000000a', 'f7000000-0000-0000-0000-0000000000c1', 'Consulta de prueba');
insert into problemas (id, user_id, consulta_id, titulo, estado) values
  ('f7000000-0000-0000-0000-0000000000e1', 'f7000000-0000-0000-0000-00000000000a', 'f7000000-0000-0000-0000-0000000000d1', 'Problema de prueba', 'aceptado');
set role service_role;
insert into problema_dialogo (id, user_id, problema_id, pedido, contexto) values
  ('f7000000-0000-0000-0000-0000000000f1', 'f7000000-0000-0000-0000-00000000000a', 'f7000000-0000-0000-0000-0000000000e1', 'Hola', 'lo que leyó');
\echo '-- debe fallar: otro mensaje mientras piensa'
insert into problema_dialogo (user_id, problema_id, pedido) values
  ('f7000000-0000-0000-0000-00000000000a', 'f7000000-0000-0000-0000-0000000000e1', 'Otra');
\echo '-- debe fallar: listo sin respuesta'
update problema_dialogo set estado = 'listo';
update problema_dialogo set estado = 'listo', respuesta = 'Buenas' where id = 'f7000000-0000-0000-0000-0000000000f1';
insert into problema_dialogo (user_id, problema_id, pedido) values
  ('f7000000-0000-0000-0000-00000000000a', 'f7000000-0000-0000-0000-0000000000e1', 'Otra');

reset role;
set role authenticated;
set request.jwt.claim.sub = 'f7000000-0000-0000-0000-00000000000a';
select count(*) = 2 as "ve su charla" from (select pedido, respuesta from problema_dialogo) x;
\echo '-- debe fallar: lo que leyó la IA no sale del servidor'
select contexto from problema_dialogo;
\echo '-- debe fallar: el abogado no escribe mensajes de la IA'
insert into problema_dialogo (user_id, problema_id, pedido) values
  ('f7000000-0000-0000-0000-00000000000a', 'f7000000-0000-0000-0000-0000000000e1', 'Falso');
\echo '-- debe fallar: ni cambia lo que contestó'
update problema_dialogo set respuesta = 'Otra cosa';
\echo '-- debe fallar: ni los fallos que encontró'
update problema_dialogo set fallos = '[{}]';
select count(*) = 2 as "ve los fallos que encontró" from (select fallos from problema_dialogo) x;
update problema_dialogo set decisiones = '{"0":"aceptado"}' where id = 'f7000000-0000-0000-0000-0000000000f1';
select count(*) = 1 as "guarda qué hizo con cada cambio" from (select decisiones from problema_dialogo where decisiones ? '0') x;

set request.jwt.claim.sub = 'f7000000-0000-0000-0000-00000000000b';
select count(*) = 0 as "otro abogado no la ve" from (select pedido from problema_dialogo) x;
reset role;
