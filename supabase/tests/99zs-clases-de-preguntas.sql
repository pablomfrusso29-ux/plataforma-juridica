-- Clases de las preguntas (20270304000000_clases_de_preguntas.sql). Correr después
-- de 99k-documentos.sql, sobre la misma base. Datos inventados.
\set ON_ERROR_STOP 0
\set P '''d9d9d9d9-0000-4000-8000-000000000004'''
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- ok: une las clases al juntar problemas (UPDATE 1)'
update problemas set clases_preguntas = '[{"pregunta":"¿Qué día fue?","quien":"cliente","clave":true}]' where id = :P;
\echo '-- debe fallar: tiene que ser una lista'
update problemas set clases_preguntas = '{}' where id = :P;
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000009';
\echo '-- ok: otro usuario no lo toca (UPDATE 0)'
update problemas set clases_preguntas = '[]' where id = :P;
rollback;
