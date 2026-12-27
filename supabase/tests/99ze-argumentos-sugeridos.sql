-- Título y fundamento sugeridos (20270211000000_argumentos_sugeridos.sql).
-- Correr después de 99b-redaccion.sql, sobre la misma base. Partes inventadas.
\set ON_ERROR_STOP 0
reset role;
select id as p1 from problemas where user_id = '11111111-1111-1111-1111-111111111111' order by created_at desc limit 1 \gset

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into problema_argumentos (problema_id, orden, objecion) values (:'p1', 1, 'Es tardío') returning id as a1 \gset
reset role;
\echo '-- ok: el servidor propone los dos textos ({titulo,fundamento})'
update problema_argumentos set titulo = 'Está en término', fundamento = 'Se presentó a tiempo', sugeridos = '{titulo,fundamento}' where id = :'a1' returning sugeridos;
\echo '-- debe fallar: un campo que no se propone'
update problema_argumentos set sugeridos = '{objecion}' where id = :'a1';
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
\echo '-- ok: cambiar la respuesta no los da por revisados ({titulo,fundamento})'
update problema_argumentos set respuesta = 'x' where id = :'a1' returning sugeridos;
\echo '-- ok: al corregir el título, queda solo el fundamento ({fundamento})'
update problema_argumentos set titulo = 'Otro título' where id = :'a1' returning sugeridos;
\echo '-- ok: «Dejar así» ({})'
update problema_argumentos set sugeridos = '{}' where id = :'a1' returning sugeridos, fundamento;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B no puede tocarlos (UPDATE 0)'
update problema_argumentos set sugeridos = '{titulo}' where id = :'a1' returning id;
reset role;
delete from problema_argumentos where id = :'a1';
