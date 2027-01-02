-- Prueba de la confirmación de ejecución de sentencia. Correr después de
-- aplicar todas las migraciones.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f5000000-0000-0000-0000-00000000000a'), ('f5000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f5000000-0000-0000-0000-00000000000a';
insert into clientes (id, nombre) values ('f5000000-0000-0000-0000-0000000000c1', 'Cliente de prueba');
insert into casos (id, cliente_id, titulo) values
  ('f5000000-0000-0000-0000-0000000000d1', 'f5000000-0000-0000-0000-0000000000c1', 'Caso de prueba');
insert into expedientes (id, caso_id, caratula, tipo_proceso) values
  ('f5000000-0000-0000-0000-0000000000e1', 'f5000000-0000-0000-0000-0000000000d1', 'Actora c/ Demandada s/ ejecutivo', 'ejecutivo');
select not ejecucion_sentencia as "nace sin confirmar" from expedientes where id = 'f5000000-0000-0000-0000-0000000000e1';
update expedientes set ejecucion_sentencia = true where id = 'f5000000-0000-0000-0000-0000000000e1';
select ejecucion_sentencia and tipo_proceso = 'ejecutivo' as "confirma y conserva el tipo" from expedientes where id = 'f5000000-0000-0000-0000-0000000000e1';

set request.jwt.claim.sub = 'f5000000-0000-0000-0000-00000000000b';
update expedientes set ejecucion_sentencia = false where id = 'f5000000-0000-0000-0000-0000000000e1';
reset role;
select ejecucion_sentencia as "otro abogado no lo cambia" from expedientes where id = 'f5000000-0000-0000-0000-0000000000e1';
delete from clientes where id = 'f5000000-0000-0000-0000-0000000000c1';
