-- La revisión de contratos (20270314000000_revisar_contratos.sql). Datos inventados.
\set ON_ERROR_STOP 0
\set A '''c1000000-0000-4000-8000-0000000000a1'''
\set B '''c1000000-0000-4000-8000-0000000000b2'''
\set P '''c1000000-0000-4000-8000-0000000000c3'''
reset role;
begin;
insert into auth.users (id) values (:A), (:B);
insert into clientes (id, user_id, nombre) values (:P, :A, 'Propietaria de ejemplo');
insert into consultas (id, user_id, cliente_id, titulo) values (:P, :A, :P, 'Revisar un contrato');
set local role service_role;
insert into contratos (consulta_id, user_id) values (:P, :A);
update contratos set estado = 'listo', datos = '{}', revision = '{"clausulas":[]}' where consulta_id = :P;
set local role authenticated;
select set_config('request.jwt.claim.sub', :A, true), set_config('request.jwt.claims', json_build_object('sub', :A, 'aal', 'aal1')::text, true) \g /dev/null
update contratos set cambios = '{"C1":{"decision":"acepta"}}' where consulta_id = :P;
select count(*) = 1 as "ve el suyo y guarda cambios" from contratos where cambios ? 'C1';
savepoint s;
update contratos set revision = '{}' where consulta_id = :P; -- debe fallar: lo que propuso la IA no se toca
rollback to s;
insert into contratos (consulta_id, user_id) values (:P, :A); -- debe fallar
rollback to s;
select set_config('request.jwt.claim.sub', :B, true), set_config('request.jwt.claims', json_build_object('sub', :B, 'aal', 'aal1')::text, true) \g /dev/null
update contratos set cambios = '{}' where consulta_id = :P;
select count(*) = 0 as "otro usuario no lo ve" from contratos;
reset role;
select cambios ? 'C1' as "ni lo cambia" from contratos where consulta_id = :P;
insert into auth.mfa_factors (user_id, status) values (:A, 'verified');
set local role authenticated;
select set_config('request.jwt.claim.sub', :A, true), set_config('request.jwt.claims', json_build_object('sub', :A, 'aal', 'aal1')::text, true) \g /dev/null
select count(*) = 0 as "sin el código no se ve" from contratos;
rollback;
