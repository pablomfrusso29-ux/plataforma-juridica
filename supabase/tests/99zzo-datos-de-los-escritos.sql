-- Datos completados en los escritos (20270401000000_datos_de_los_escritos.sql).
-- Correr después de 99k-documentos.sql, sobre la misma base. Datos inventados.
\set ON_ERROR_STOP 0
\set P '''d9d9d9d9-0000-4000-8000-000000000004'''
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- ok: empieza vacía y el abogado la escribe (UPDATE 1)'
update problemas set datos_escritos = '{"dni hijo":"20000000"}' where id = :P and datos_escritos = '{}';
\echo '-- debe fallar: tiene que ser un objeto'
update problemas set datos_escritos = '[]' where id = :P;
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-0000000000ff';
\echo '-- ok: otro usuario no la toca (UPDATE 0)'
update problemas set datos_escritos = '{"dni hijo":"1"}' where id = :P;
rollback;
