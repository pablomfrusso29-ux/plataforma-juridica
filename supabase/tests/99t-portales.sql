-- Prueba de los portales judiciales. Correr después de aplicar todas las migraciones.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f7000000-0000-0000-0000-00000000000a'), ('f7000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f7000000-0000-0000-0000-00000000000a';
insert into clientes (id, nombre) values ('f7000000-0000-0000-0000-0000000000c1', 'Cliente de prueba');
insert into casos (id, cliente_id, titulo) values
  ('f7000000-0000-0000-0000-0000000000d1', 'f7000000-0000-0000-0000-0000000000c1', 'Caso de prueba');
insert into expedientes (id, caso_id, caratula, jurisdiccion, enlace_portal) values
  ('f7000000-0000-0000-0000-0000000000e1', 'f7000000-0000-0000-0000-0000000000d1', 'Actora c/ Demandada s/ prueba', 'pba',
   'https://mev.scba.gov.ar/ejemplo.asp?id=1');
select count(*) = 1 as "guarda jurisdicción y enlace" from expedientes where jurisdiccion = 'pba' and enlace_portal is not null;
-- debe fallar: jurisdicción desconocida
update expedientes set jurisdiccion = 'marte', enlace_portal = null where id = 'f7000000-0000-0000-0000-0000000000e1';
-- debe fallar: el enlace es de otra jurisdicción
update expedientes set jurisdiccion = 'nacion' where id = 'f7000000-0000-0000-0000-0000000000e1';
-- debe fallar: un sitio que imita el nombre
update expedientes set enlace_portal = 'https://mev.scba.gov.ar.otro.sitio/1' where id = 'f7000000-0000-0000-0000-0000000000e1';
-- debe fallar: otra variante de imitación
update expedientes set enlace_portal = 'https://otroscba.gov.ar/1' where id = 'f7000000-0000-0000-0000-0000000000e1';

select nuevo_buzon_avisos() ~ '^[a-f0-9]{20}$' as "crea la dirección";
select clave as anterior from buzones_avisos \gset
select nuevo_buzon_avisos() <> :'anterior' as "la cambia";
select count(*) = 1 as "queda una sola" from buzones_avisos;
-- debe fallar: la clave no se elige
update buzones_avisos set clave = 'aaaaaaaaaaaaaaaaaaaa';
-- debe fallar: un aviso no se inventa desde la app
insert into avisos_portal (user_id, portal, mensaje, asunto, texto)
  values ('f7000000-0000-0000-0000-00000000000a', 'pba', 'x', 'x', 'x');

set role service_role;
insert into avisos_portal (user_id, portal, mensaje, asunto, texto) values
  ('f7000000-0000-0000-0000-00000000000a', 'pba', 'm1', 'Aviso inventado', 'Texto') on conflict (user_id, mensaje) do nothing;
insert into avisos_portal (user_id, portal, mensaje, asunto, texto) values
  ('f7000000-0000-0000-0000-00000000000a', 'pba', 'm1', 'Aviso inventado', 'Texto') on conflict (user_id, mensaje) do nothing;

set role authenticated;
set request.jwt.claim.sub = 'f7000000-0000-0000-0000-00000000000b';
select count(*) = 0 as "otro no ve los avisos" from avisos_portal;
select count(*) = 0 as "otro no ve la dirección" from buzones_avisos;
delete from avisos_portal;
set request.jwt.claim.sub = 'f7000000-0000-0000-0000-00000000000a';
select count(*) = 1 as "sin repetir, y otro no lo borra" from avisos_portal;
delete from avisos_portal;
select count(*) = 0 as "el dueño lo resuelve" from avisos_portal;
reset role;
