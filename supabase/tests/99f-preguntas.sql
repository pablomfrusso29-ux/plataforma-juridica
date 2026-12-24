-- Preguntas averiguadas (20270111000000_preguntas_averiguadas.sql). Correr
-- después de 99d-tablero-por-pasos.sql, sobre la misma base. Datos inventados.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values ('d9d9d9d9-0000-4000-8000-000000000009') on conflict do nothing;

set role authenticated;
set request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
begin;
\echo '-- ok: nace vacía y el abogado tilda una pregunta (UPDATE 1)'
select preguntas_averiguadas from problemas where id = 'd9d9d9d9-0000-4000-8000-000000000004';
update problemas set preguntas_averiguadas = array['¿Cuándo se notificó?'] where id = 'd9d9d9d9-0000-4000-8000-000000000004';
rollback;

begin;
\echo '-- debe fallar: las fuentes las sigue escribiendo solo el servidor'
update problemas set fuentes = '[]' where id = 'd9d9d9d9-0000-4000-8000-000000000004';
rollback;

begin;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000009';
\echo '-- otro usuario no puede tildar (UPDATE 0)'
update problemas set preguntas_averiguadas = array['x'] where id = 'd9d9d9d9-0000-4000-8000-000000000004';
rollback;
reset role;
