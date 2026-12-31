-- Contestar una cautelar (20270319000000_contestar_cautelares.sql). Datos inventados.
\set ON_ERROR_STOP 0
\set A '''c2000000-0000-4000-8000-0000000000a1'''
\set B '''c2000000-0000-4000-8000-0000000000b2'''
\set P '''c2000000-0000-4000-8000-0000000000c3'''
reset role;
begin;
insert into auth.users (id) values (:A), (:B);
insert into clientes (id, user_id, nombre) values (:P, :A, 'Organismo de ejemplo');
insert into casos (id, user_id, cliente_id, titulo) values (:P, :A, :P, 'Demanda contra un acto');
insert into expedientes (id, user_id, caso_id, caratula, tipo) values (:P, :A, :P, 'Actora c/ Organismo s/ Contencioso Administrativo', 'judicial');
insert into consultas (id, user_id, cliente_id, caso_id, titulo) values (:P, :A, :P, :P, 'Contestar la cautelar');
set local role service_role;
insert into cautelares (expediente_id, consulta_id, user_id) values (:P, :P, :A);
savepoint s;
update cautelares set estado = 'analizado' where expediente_id = :P; -- debe fallar: falta el análisis
rollback to s;
update cautelares set estado = 'analizado', lectura = '{}', mapa = '{"puntos":[]}' where expediente_id = :P;
set local role authenticated;
select set_config('request.jwt.claim.sub', :A, true), set_config('request.jwt.claims', json_build_object('sub', :A, 'aal', 'aal1')::text, true) \g /dev/null
update cautelares set cambios = '{"decisiones":{"D1":0}}' where expediente_id = :P;
select count(*) = 1 as "ve la suya y guarda lo que decide" from cautelares where cambios ? 'decisiones';
savepoint s;
update cautelares set mapa = '{}' where expediente_id = :P; -- debe fallar: lo que propuso la IA no se toca
rollback to s;
delete from cautelares where expediente_id = :P; -- debe fallar
rollback to s;
select set_config('request.jwt.claim.sub', :B, true), set_config('request.jwt.claims', json_build_object('sub', :B, 'aal', 'aal1')::text, true) \g /dev/null
update cautelares set cambios = '{}' where expediente_id = :P;
select count(*) = 0 as "otro usuario no la ve" from cautelares;
reset role;
select cambios ? 'decisiones' as "ni la cambia" from cautelares where expediente_id = :P;
insert into auth.mfa_factors (user_id, status) values (:A, 'verified');
set local role authenticated;
select set_config('request.jwt.claim.sub', :A, true), set_config('request.jwt.claims', json_build_object('sub', :A, 'aal', 'aal1')::text, true) \g /dev/null
select count(*) = 0 as "sin el código no se ve" from cautelares;
rollback;
