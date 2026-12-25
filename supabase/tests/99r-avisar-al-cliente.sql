-- Prueba de «Avisar al cliente». Correr después de aplicar todas las
-- migraciones. Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f7000000-0000-0000-0000-00000000000a'), ('f7000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f7000000-0000-0000-0000-00000000000a';
insert into clientes (id, nombre) values ('f7000000-0000-0000-0000-0000000000c1', 'Cliente de prueba');
insert into casos (id, cliente_id, titulo) values
  ('f7000000-0000-0000-0000-0000000000d1', 'f7000000-0000-0000-0000-0000000000c1', 'Caso de prueba');
select medio_aviso is null as "un caso nace sin medio acordado" from casos where id = 'f7000000-0000-0000-0000-0000000000d1';
update casos set medio_aviso = 'llamada', medio_aviso_detalle = 'De 9 a 11' where id = 'f7000000-0000-0000-0000-0000000000d1';
select medio_aviso = 'llamada' as "guarda el medio" from casos where id = 'f7000000-0000-0000-0000-0000000000d1';
insert into avisos_cliente (caso_id, clase, hecho, texto) values
  ('f7000000-0000-0000-0000-0000000000d1', 'movimiento', 'm-1', 'Hola. Hoy presentamos la demanda.');
insert into avisos_cliente (caso_id, clase, estado) values
  ('f7000000-0000-0000-0000-0000000000d1', 'sin_novedades', 'omitido');
select count(*) = 2 as "guarda lo mandado y lo omitido" from avisos_cliente;
\echo '-- debe fallar: medio desconocido'
update casos set medio_aviso = 'paloma' where id = 'f7000000-0000-0000-0000-0000000000d1';
\echo '-- debe fallar: mandado sin texto'
insert into avisos_cliente (caso_id, clase) values ('f7000000-0000-0000-0000-0000000000d1', 'movimiento');
\echo '-- debe fallar: un aviso no se corrige'
update avisos_cliente set texto = 'otro';

set request.jwt.claim.sub = 'f7000000-0000-0000-0000-00000000000b';
select count(*) = 0 as "otro abogado no ve los avisos" from avisos_cliente;
\echo '-- debe fallar: otro abogado avisa en un caso ajeno'
insert into avisos_cliente (caso_id, clase, texto) values ('f7000000-0000-0000-0000-0000000000d1', 'movimiento', 'Hola');

reset role;
delete from clientes where id = 'f7000000-0000-0000-0000-0000000000c1';
select count(*) = 0 as "se borran con el caso" from avisos_cliente where caso_id = 'f7000000-0000-0000-0000-0000000000d1';
