-- Reclamos de un problema (20270327000000_reclamos_del_problema.sql). Correr
-- después de 99k-documentos.sql, sobre la misma base. Datos inventados.
\set ON_ERROR_STOP 0
\set P '''d9d9d9d9-0000-4000-8000-000000000004'''
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- ok: el análisis anterior queda sin reclamos (1 fila, t)'
select reclamos is null as "sin separar" from problemas where id = :P;
\echo '-- debe fallar: los reclamos los escribe solo el servidor'
update problemas set reclamos = '{"lista":[]}' where id = :P;
rollback;
begin;
\echo '-- ok: el servidor los guarda (UPDATE 1)'
update problemas set reclamos = '{"lista":[{"nombre":"Alimentos"},{"nombre":"Vivienda"}]}' where id = :P;
\echo '-- debe fallar: tiene que ser un objeto'
update problemas set reclamos = '[]' where id = :P;
rollback;
