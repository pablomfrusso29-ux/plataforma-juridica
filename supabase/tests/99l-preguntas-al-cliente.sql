-- Preguntas al cliente (20270117000000_preguntas_al_cliente.sql). Correr después
-- de 99k-documentos.sql, sobre la misma base. Datos inventados.
\set ON_ERROR_STOP 0
\set P '''d9d9d9d9-0000-4000-8000-000000000004'''
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- ok: guarda el mensaje (UPDATE 1)'
update problemas set mensaje_cliente = 'Hola', mensaje_cliente_at = now() where id = :P;
\echo '-- debe fallar: las preguntas las escribe solo el servidor'
update problemas set preguntas_cliente = '[]' where id = :P;
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000009';
\echo '-- ok: otro usuario no lo toca (UPDATE 0)'
update problemas set mensaje_cliente = 'Hola' where id = :P;
rollback;
