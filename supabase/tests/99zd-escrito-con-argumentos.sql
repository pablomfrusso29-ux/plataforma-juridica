-- Escritos con argumentos (20270209000000_escrito_con_argumentos.sql).
-- Correr después de 99b-redaccion.sql, sobre la misma base. Partes inventadas.
\set ON_ERROR_STOP 0
reset role;

select id as p1 from problemas where user_id = '11111111-1111-1111-1111-111111111111' order by created_at desc limit 1 \gset

\echo '-- ok: el servidor guarda con qué argumentos se pidió'
insert into problema_escritos (user_id, problema_id, tipo, titulo, lado, estado, texto, argumentos)
values ('11111111-1111-1111-1111-111111111111', :'p1', 'nota', 'Nota', 'particular', 'listo', 'x',
        '{"otras_fuentes": true, "lista": []}') returning id as e1 \gset
\echo '-- debe fallar: argumentos sin la lista'
insert into problema_escritos (user_id, problema_id, tipo, titulo, lado, argumentos)
values ('11111111-1111-1111-1111-111111111111', :'p1', 'nota', 'Nota', 'particular', '{"otras_fuentes": true}');

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
\echo '-- ok: A lee los argumentos de su escrito (1)'
select count(*) from problema_escritos where id = :'e1' and argumentos is not null;
\echo '-- debe fallar: A los cambia (los escribe el servidor)'
update problema_escritos set argumentos = null where id = :'e1';
\echo '-- debe fallar: A los inserta con una plantilla'
insert into problema_escritos (problema_id, tipo, titulo, lado, estado, texto, argumentos)
values (:'p1', 'nota', 'Nota', 'particular', 'listo', 'x', '{"lista": []}');
\echo '-- ok: una plantilla sigue entrando sin argumentos'
insert into problema_escritos (problema_id, tipo, titulo, lado, estado, texto) values (:'p1', 'nota', 'Nota', 'particular', 'listo', 'x') returning id as e2 \gset
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B no ve el escrito de A (0)'
select count(*) from problema_escritos where id = :'e1';
reset role;
delete from problema_escritos where id in (:'e1', :'e2');
