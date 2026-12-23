-- Prueba de los pasos del tablero. Correr después de aplicar todas las
-- migraciones hasta 20270105000000_tablero_por_pasos.sql y de 99-tablero.sql.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0

reset role;
insert into auth.users (id) values ('d9d9d9d9-0000-4000-8000-000000000001') on conflict do nothing;
insert into clientes (id, user_id, nombre) values ('d9d9d9d9-0000-4000-8000-000000000002', 'd9d9d9d9-0000-4000-8000-000000000001', 'Cliente de prueba') on conflict do nothing;
insert into consultas (id, user_id, cliente_id, titulo) values ('d9d9d9d9-0000-4000-8000-000000000003', 'd9d9d9d9-0000-4000-8000-000000000001', 'd9d9d9d9-0000-4000-8000-000000000002', 'Prueba') on conflict do nothing;
insert into problemas (id, user_id, consulta_id, titulo, camino, urgencia) values ('d9d9d9d9-0000-4000-8000-000000000004', 'd9d9d9d9-0000-4000-8000-000000000001', 'd9d9d9d9-0000-4000-8000-000000000003', 'Prueba', 'otro', 'baja') on conflict do nothing;

\echo '-- ok: el servidor guarda el borrador y la etapa nueva'
set role service_role;
begin;
update problemas set tablero_estado = 'estrategia' where id = 'd9d9d9d9-0000-4000-8000-000000000004';
insert into tablero_borradores (problema_id) values ('d9d9d9d9-0000-4000-8000-000000000004');
select paso, intento, tomado_at from tablero_borradores;
update tablero_borradores set paso = 'web', intento = 0;
rollback;

begin;
\echo '-- debe fallar: paso desconocido'
insert into tablero_borradores (problema_id, paso) values ('d9d9d9d9-0000-4000-8000-000000000004', 'otro');
rollback;

reset role;
set role authenticated;
set request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- debe fallar: el borrador es solo del servidor'
select count(*) from tablero_borradores;
reset role;
set role anon;
\echo '-- debe fallar: sin sesión tampoco'
select count(*) from tablero_borradores;
reset role;
