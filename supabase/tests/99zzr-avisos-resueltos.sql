-- Avisos del escrito dados por resueltos (20270406000000_avisos_resueltos.sql).
-- Correr después de 99b-redaccion.sql, sobre la misma base. Partes inventadas.
\set ON_ERROR_STOP 0
reset role;

select id as p1 from problemas where user_id = '11111111-1111-1111-1111-111111111111' order by created_at desc limit 1 \gset
insert into problema_escritos (user_id, problema_id, tipo, titulo, lado, estado, texto)
values ('11111111-1111-1111-1111-111111111111', :'p1', 'nota', 'Nota', 'particular', 'listo', 'x') returning id as e1 \gset

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
\echo '-- ok: A da por resuelto un aviso de su escrito (UPDATE 1)'
update problema_escritos set avisos_resueltos = '{"de": null, "textos": ["Confirmá: algo."]}' where id = :'e1';
\echo '-- debe fallar: una lista suelta'
update problema_escritos set avisos_resueltos = '[]' where id = :'e1';
\echo '-- debe fallar: A cambia los avisos, que los escribe el servidor'
update problema_escritos set faltantes = '[]' where id = :'e1';
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B no toca el escrito de A (UPDATE 0)'
update problema_escritos set avisos_resueltos = '{}' where id = :'e1';
reset role;
delete from problema_escritos where id = :'e1';
