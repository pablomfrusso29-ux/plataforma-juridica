-- Prueba del recorrido por pasos. Correr después de aplicar todas las
-- migraciones. Partes inventadas. Las líneas marcadas "debe fallar" tienen que
-- dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f7000000-0000-0000-0000-00000000000a'), ('f7000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f7000000-0000-0000-0000-00000000000a';
insert into clientes (id, nombre) values ('f7000000-0000-0000-0000-0000000000c1', 'Cliente de prueba');
reset role;
insert into consultas (id, user_id, cliente_id, titulo, relato) values
  ('f7000000-0000-0000-0000-0000000000c2', 'f7000000-0000-0000-0000-00000000000a', 'f7000000-0000-0000-0000-0000000000c1', 'Consulta', 'Antes');
insert into problemas (id, consulta_id, user_id, titulo, camino) values
  ('f7000000-0000-0000-0000-0000000000f1', 'f7000000-0000-0000-0000-0000000000c2', 'f7000000-0000-0000-0000-00000000000a', 'Problema', 'otro');
set role authenticated;

update consultas set titulo = 'Otro título', relato = 'Antes' where id = 'f7000000-0000-0000-0000-0000000000c2';
select relato_at is null as "sin cambiar el relato no se anota" from consultas where id = 'f7000000-0000-0000-0000-0000000000c2';
update consultas set relato = 'Después' where id = 'f7000000-0000-0000-0000-0000000000c2';
select relato_at is not null as "al cambiarlo, sí" from consultas where id = 'f7000000-0000-0000-0000-0000000000c2';
\echo '-- debe fallar: la fecha no se escribe a mano'
update consultas set relato_at = null where id = 'f7000000-0000-0000-0000-0000000000c2';

update problemas set documentos_recibidos = array['la factura'] where id = 'f7000000-0000-0000-0000-0000000000f1';
select documentos_recibidos = array['la factura'] as "queda marcado" from problemas where id = 'f7000000-0000-0000-0000-0000000000f1';
set request.jwt.claim.sub = 'f7000000-0000-0000-0000-00000000000b';
update problemas set documentos_recibidos = '{}' where id = 'f7000000-0000-0000-0000-0000000000f1';
set request.jwt.claim.sub = 'f7000000-0000-0000-0000-00000000000a';
select documentos_recibidos = array['la factura'] as "otro abogado no lo cambia" from problemas where id = 'f7000000-0000-0000-0000-0000000000f1';
reset role;
