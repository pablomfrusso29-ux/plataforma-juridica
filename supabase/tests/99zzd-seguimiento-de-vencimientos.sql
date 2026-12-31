-- Prueba del seguimiento de los vencimientos. Correr después de aplicar todas
-- las migraciones. Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f5000000-0000-0000-0000-00000000000a'), ('f5000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f5000000-0000-0000-0000-00000000000a';
insert into clientes (id, nombre) values ('f5000000-0000-0000-0000-0000000000c1', 'Cliente de prueba');
insert into casos (id, cliente_id, titulo) values ('f5000000-0000-0000-0000-0000000000d1', 'f5000000-0000-0000-0000-0000000000c1', 'Caso de prueba');
insert into vencimientos (id, caso_id, titulo, fecha) values
  ('f5000000-0000-0000-0000-0000000000f1', 'f5000000-0000-0000-0000-0000000000d1', 'Remitir las actuaciones', '2027-02-16');
insert into vencimiento_seguimiento (vencimiento_id, estado, fecha, detalle) values
  ('f5000000-0000-0000-0000-0000000000f1', 'pedido', '2027-02-01', 'A la mesa de entradas'),
  ('f5000000-0000-0000-0000-0000000000f1', 'reiterado', '2027-02-08', null),
  ('f5000000-0000-0000-0000-0000000000f1', 'reiterado', '2027-02-12', null);
select count(*) = 2 as "se puede reiterar más de una vez" from vencimiento_seguimiento where estado = 'reiterado';
update vencimientos set cumplido = true where id = 'f5000000-0000-0000-0000-0000000000f1';
update vencimientos set cumplido = true, titulo = 'Remitir todo' where id = 'f5000000-0000-0000-0000-0000000000f1';
select count(*) = 1 as "cumplido se anota una sola vez" from vencimiento_seguimiento where estado = 'cumplido';
update vencimientos set cumplido = false where id = 'f5000000-0000-0000-0000-0000000000f1';
select count(*) = 1 as "volver atrás también se anota" from vencimiento_seguimiento where estado = 'pendiente';
\echo '-- debe fallar: estado desconocido'
insert into vencimiento_seguimiento (vencimiento_id, estado) values ('f5000000-0000-0000-0000-0000000000f1', 'otro');

set request.jwt.claim.sub = 'f5000000-0000-0000-0000-00000000000b';
select count(*) = 0 as "otro abogado no lo ve" from vencimiento_seguimiento;
\echo '-- debe fallar: vencimiento ajeno'
insert into vencimiento_seguimiento (vencimiento_id, estado) values ('f5000000-0000-0000-0000-0000000000f1', 'pedido');

set request.jwt.claim.sub = 'f5000000-0000-0000-0000-00000000000a';
delete from clientes where id = 'f5000000-0000-0000-0000-0000000000c1';
select count(*) = 0 as "se borra con el vencimiento" from vencimiento_seguimiento;
reset role;
