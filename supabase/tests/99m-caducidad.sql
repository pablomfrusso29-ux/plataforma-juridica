-- Prueba de los datos de la caducidad de instancia. Correr después de aplicar
-- todas las migraciones. Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f2000000-0000-0000-0000-00000000000a'), ('f2000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f2000000-0000-0000-0000-00000000000a';
insert into clientes (id, nombre) values ('f2000000-0000-0000-0000-0000000000c1', 'Cliente de prueba');
insert into casos (id, cliente_id, titulo) values
  ('f2000000-0000-0000-0000-0000000000d1', 'f2000000-0000-0000-0000-0000000000c1', 'Caso de prueba');
insert into expedientes (id, caso_id, caratula) values
  ('f2000000-0000-0000-0000-0000000000e1', 'f2000000-0000-0000-0000-0000000000d1', 'Actora c/ Demandada s/ prueba');
select tipo_proceso is null and instancia = 'primera' and promovio is null as "un expediente nace sin tipo de proceso"
  from expedientes where id = 'f2000000-0000-0000-0000-0000000000e1';
update expedientes set tipo_proceso = 'ejecutivo', instancia = 'recurso', promovio = 'contraria'
  where id = 'f2000000-0000-0000-0000-0000000000e1';
insert into movimientos (expediente_id, titulo) values ('f2000000-0000-0000-0000-0000000000e1', 'Escrito');
select impulsa is null as "el movimiento queda sin confirmar" from movimientos where expediente_id = 'f2000000-0000-0000-0000-0000000000e1';
insert into expediente_pausas (expediente_id, motivo, desde) values ('f2000000-0000-0000-0000-0000000000e1', 'mediacion', '2026-05-04');
update expediente_pausas set hasta = '2026-06-01' where expediente_id = 'f2000000-0000-0000-0000-0000000000e1';
select count(*) = 1 as "guarda la pausa" from expediente_pausas where hasta = '2026-06-01';
\echo '-- debe fallar: tipo de proceso desconocido'
update expedientes set tipo_proceso = 'otro' where id = 'f2000000-0000-0000-0000-0000000000e1';
\echo '-- debe fallar: instancia desconocida'
update expedientes set instancia = 'cuarta' where id = 'f2000000-0000-0000-0000-0000000000e1';
\echo '-- debe fallar: la pausa termina antes de empezar'
update expediente_pausas set hasta = '2026-01-01' where expediente_id = 'f2000000-0000-0000-0000-0000000000e1';

set request.jwt.claim.sub = 'f2000000-0000-0000-0000-00000000000b';
select count(*) = 0 as "otro abogado no ve la pausa" from expediente_pausas;
\echo '-- debe fallar: otro abogado carga una pausa en un expediente ajeno'
insert into expediente_pausas (expediente_id, motivo, desde) values ('f2000000-0000-0000-0000-0000000000e1', 'mediacion', '2026-05-04');

reset role;
delete from clientes where id = 'f2000000-0000-0000-0000-0000000000c1';
select count(*) = 0 as "se borra con el expediente" from expediente_pausas where expediente_id = 'f2000000-0000-0000-0000-0000000000e1';
