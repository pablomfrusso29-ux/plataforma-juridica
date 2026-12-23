-- Prueba del enlace a Kayen. Correr después de aplicar todas las migraciones.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f1000000-0000-0000-0000-00000000000a'), ('f1000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f1000000-0000-0000-0000-00000000000a';
insert into clientes (id, nombre) values ('f1000000-0000-0000-0000-0000000000c1', 'Cliente de prueba');
insert into casos (id, cliente_id, titulo) values
  ('f1000000-0000-0000-0000-0000000000d1', 'f1000000-0000-0000-0000-0000000000c1', 'Caso de prueba');
insert into expedientes (id, caso_id, caratula) values
  ('f1000000-0000-0000-0000-0000000000e1', 'f1000000-0000-0000-0000-0000000000d1', 'Actora c/ Demandada s/ prueba');
update expedientes set enlace_kayen = 'https://kayen.justierradelfuego.gov.ar/ejemplo/1' where id = 'f1000000-0000-0000-0000-0000000000e1';
select count(*) = 1 as "guarda el enlace oficial" from expedientes where enlace_kayen is not null;
-- debe fallar: otro sitio
update expedientes set enlace_kayen = 'https://otro.sitio/1' where id = 'f1000000-0000-0000-0000-0000000000e1';
-- debe fallar: un sitio que imita el nombre
update expedientes set enlace_kayen = 'https://kayen.justierradelfuego.gov.ar.otro.sitio/1' where id = 'f1000000-0000-0000-0000-0000000000e1';
set request.jwt.claim.sub = 'f1000000-0000-0000-0000-00000000000b';
select count(*) = 0 as "otro abogado no lo ve" from expedientes where id = 'f1000000-0000-0000-0000-0000000000e1';
reset role;
