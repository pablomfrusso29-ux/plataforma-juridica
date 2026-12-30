-- El cuadro de la demanda (20270308000000_cuadro_de_la_demanda.sql). Datos inventados.
\set ON_ERROR_STOP 0
\set A '''c1000000-0000-4000-8000-0000000000a1'''
\set B '''c1000000-0000-4000-8000-0000000000b2'''
\set P '''c1000000-0000-4000-8000-0000000000c3'''
reset role;
begin;
insert into auth.users (id) values (:A), (:B);
insert into clientes (id, user_id, nombre) values (:P, :A, 'Empresa demandada');
insert into consultas (id, user_id, cliente_id, titulo) values (:P, :A, :P, 'Contestar');
insert into problemas (id, user_id, consulta_id, titulo, camino, urgencia) values (:P, :A, :P, 'Contestar', 'contestacion_demanda', 'alta');
set local role service_role;
insert into problema_cuadros (problema_id, user_id, documentos) values (:P, :A, array[:P]::uuid[]);
update problema_cuadros set estado = 'listo', cuadro = '{"puntos":[]}' where problema_id = :P;
set local role authenticated;
select set_config('request.jwt.claim.sub', :A, true), set_config('request.jwt.claims', json_build_object('sub', :A, 'aal', 'aal1')::text, true) \g /dev/null
update problema_cuadros set cambios = '{"P1":{"postura":"niega"}}' where problema_id = :P;
select count(*) = 1 as "ve el suyo y guarda cambios" from problema_cuadros where cambios ? 'P1';
savepoint s;
update problema_cuadros set cuadro = '{}' where problema_id = :P; -- debe fallar: lo que propuso la IA no se toca
rollback to s;
insert into problema_cuadros (problema_id, user_id, documentos) values (:P, :A, array[:P]::uuid[]); -- debe fallar
rollback to s;
select set_config('request.jwt.claim.sub', :B, true), set_config('request.jwt.claims', json_build_object('sub', :B, 'aal', 'aal1')::text, true) \g /dev/null
update problema_cuadros set cambios = '{}' where problema_id = :P;
select count(*) = 0 as "otro usuario no lo ve" from problema_cuadros;
reset role;
select cambios ? 'P1' as "ni lo cambia" from problema_cuadros where problema_id = :P;
insert into auth.mfa_factors (user_id, status) values (:A, 'verified');
set local role authenticated;
select set_config('request.jwt.claim.sub', :A, true), set_config('request.jwt.claims', json_build_object('sub', :A, 'aal', 'aal1')::text, true) \g /dev/null
select count(*) = 0 as "sin el código no se ve" from problema_cuadros;
rollback;
