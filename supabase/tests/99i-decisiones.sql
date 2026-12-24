-- Decisiones del tablero (20270114000000_decisiones_del_tablero.sql). Correr
-- después de 99d-tablero-por-pasos.sql, sobre la misma base. Datos inventados.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values ('d9d9d9d9-0000-4000-8000-000000000009') on conflict do nothing;

set role authenticated;
set request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
begin;
\echo '-- ok: nace vacía y el abogado elige una opción (UPDATE 1)'
select decisiones from problemas where id = 'd9d9d9d9-0000-4000-8000-000000000004';
update problemas set decisiones = '{"Elegir con la clienta": "Apelar"}' where id = 'd9d9d9d9-0000-4000-8000-000000000004';
rollback;

begin;
\echo '-- debe fallar: la estrategia la sigue escribiendo solo el servidor'
update problemas set estrategia = '[]' where id = 'd9d9d9d9-0000-4000-8000-000000000004';
rollback;

begin;
\echo '-- debe fallar: tiene que ser un objeto'
update problemas set decisiones = '[]' where id = 'd9d9d9d9-0000-4000-8000-000000000004';
rollback;

begin;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000009';
\echo '-- otro usuario no puede elegir (UPDATE 0)'
update problemas set decisiones = '{"x": "y"}' where id = 'd9d9d9d9-0000-4000-8000-000000000004';
rollback;
reset role;
