-- Prueba del próximo paso de un expediente. Correr después de aplicar todas
-- las migraciones. Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f4000000-0000-0000-0000-00000000000a'), ('f4000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f4000000-0000-0000-0000-00000000000a';
insert into clientes (id, nombre) values ('f4000000-0000-0000-0000-0000000000c1', 'Cliente de prueba');
insert into casos (id, cliente_id, titulo) values
  ('f4000000-0000-0000-0000-0000000000d1', 'f4000000-0000-0000-0000-0000000000c1', 'Caso de prueba');
insert into expedientes (id, caso_id, caratula) values
  ('f4000000-0000-0000-0000-0000000000e1', 'f4000000-0000-0000-0000-0000000000d1', 'Actora c/ Demandada s/ prueba');
select paso is null and paso_estado is null and paso_reiteraciones = 0 as "un expediente nace sin próximo paso"
  from expedientes where id = 'f4000000-0000-0000-0000-0000000000e1';
update expedientes set paso = 'Que informe el banco', paso_estado = 'tercero', paso_de = 'Banco', paso_reiteraciones = 1,
  paso_reiterado_el = '2026-12-30', prueba_admitida_el = '2026-12-01'
  where id = 'f4000000-0000-0000-0000-0000000000e1';
select paso_reiteraciones = 1 as "guarda la reiteración" from expedientes where id = 'f4000000-0000-0000-0000-0000000000e1';
\echo '-- debe fallar: estado desconocido'
update expedientes set paso_estado = 'otro' where id = 'f4000000-0000-0000-0000-0000000000e1';
\echo '-- debe fallar: paso vacío'
update expedientes set paso = '' where id = 'f4000000-0000-0000-0000-0000000000e1';
\echo '-- debe fallar: reiteraciones negativas'
update expedientes set paso_reiteraciones = -1 where id = 'f4000000-0000-0000-0000-0000000000e1';

set request.jwt.claim.sub = 'f4000000-0000-0000-0000-00000000000b';
update expedientes set paso = 'Ajeno' where id = 'f4000000-0000-0000-0000-0000000000e1';
reset role;
select paso = 'Que informe el banco' as "otro abogado no lo cambia" from expedientes where id = 'f4000000-0000-0000-0000-0000000000e1';
delete from clientes where id = 'f4000000-0000-0000-0000-0000000000c1';
