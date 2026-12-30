-- Lo que dicen los papeles (20270313000000_datos_de_los_papeles.sql). Datos inventados.
\set ON_ERROR_STOP 0
\set A '''c1000000-0000-4000-8000-0000000000a1'''
\set B '''c1000000-0000-4000-8000-0000000000b2'''
\set P '''c1000000-0000-4000-8000-0000000000c3'''
reset role;
begin;
insert into auth.users (id) values (:A), (:B);
insert into clientes (id, user_id, nombre) values (:P, :A, 'Empresa demandada');
insert into consultas (id, user_id, cliente_id, titulo) values (:P, :A, :P, 'Contestar');
select datos_papeles = '{}' as "los casos anteriores quedan vacíos" from consultas where id = :P;
set local role service_role;
update consultas set datos_papeles = '{"datos":[],"contradicciones":[]}' where id = :P;
set local role authenticated;
select set_config('request.jwt.claim.sub', :A, true), set_config('request.jwt.claims', json_build_object('sub', :A, 'aal', 'aal1')::text, true) \g /dev/null
select datos_papeles ? 'datos' as "ve los suyos" from consultas where id = :P;
savepoint s;
update consultas set datos_papeles = '{}' where id = :P; -- debe fallar: lo escribe solo el análisis
rollback to s;
select set_config('request.jwt.claim.sub', :B, true), set_config('request.jwt.claims', json_build_object('sub', :B, 'aal', 'aal1')::text, true) \g /dev/null
select count(*) = 0 as "otro usuario no los ve" from consultas;
rollback;
