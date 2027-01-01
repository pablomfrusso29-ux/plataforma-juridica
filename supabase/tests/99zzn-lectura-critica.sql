-- Prueba de la lectura crítica. Correr después de aplicar todas las migraciones.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values
  ('f9000000-0000-0000-0000-00000000000a'), ('f9000000-0000-0000-0000-00000000000b') on conflict do nothing;
set role authenticated;
set request.jwt.claim.sub = 'f9000000-0000-0000-0000-00000000000a';
insert into clientes (id, nombre) values ('f9000000-0000-0000-0000-0000000000c1', 'Cliente de prueba');
reset role;
insert into consultas (id, user_id, cliente_id, titulo) values ('f9000000-0000-0000-0000-0000000000d1', 'f9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-0000000000c1', 'Consulta de prueba');
insert into problemas (id, user_id, consulta_id, titulo, estado) values
  ('f9000000-0000-0000-0000-0000000000e1', 'f9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-0000000000d1', 'Problema de prueba', 'aceptado');
insert into problema_escritos (id, user_id, problema_id, tipo, titulo, lado) values
  ('f9000000-0000-0000-0000-0000000000a1', 'f9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-0000000000e1', 'demanda', 'Demanda', 'particular');
set role service_role;
insert into escrito_lecturas (id, user_id, problema_id, escrito_id) values
  ('f9000000-0000-0000-0000-0000000000f1', 'f9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-0000000000e1', 'f9000000-0000-0000-0000-0000000000a1');
\echo '-- debe fallar: otra lectura mientras lee'
insert into escrito_lecturas (user_id, problema_id, escrito_id) values
  ('f9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-0000000000e1', 'f9000000-0000-0000-0000-0000000000a1');
\echo '-- debe fallar: lista sin resumen'
update escrito_lecturas set estado = 'listo' where id = 'f9000000-0000-0000-0000-0000000000f1';
update escrito_lecturas set estado = 'listo', resumen = 'Prueba', puntos = '[{}]' where id = 'f9000000-0000-0000-0000-0000000000f1';
reset role;
set role authenticated;
set request.jwt.claim.sub = 'f9000000-0000-0000-0000-00000000000a';
select count(*) = 1 as "ve su lectura" from escrito_lecturas;
\echo '-- debe fallar: el abogado no escribe lecturas'
insert into escrito_lecturas (user_id, problema_id, escrito_id) values
  ('f9000000-0000-0000-0000-00000000000a', 'f9000000-0000-0000-0000-0000000000e1', 'f9000000-0000-0000-0000-0000000000a1');
\echo '-- debe fallar: ni cambia los puntos'
update escrito_lecturas set puntos = '[]';
update escrito_lecturas set decisiones = '{"0":"descartado"}';
select count(*) = 1 as "anota qué hizo con cada punto" from escrito_lecturas where decisiones ? '0';
set request.jwt.claim.sub = 'f9000000-0000-0000-0000-00000000000b';
select count(*) = 0 as "otro abogado no la ve" from escrito_lecturas;
update escrito_lecturas set decisiones = '{}';
reset role;
select count(*) = 1 as "ni la cambia" from escrito_lecturas where decisiones ? '0';
delete from problema_escritos where id = 'f9000000-0000-0000-0000-0000000000a1';
select count(*) = 0 as "se borra con el escrito" from escrito_lecturas;
