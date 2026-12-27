-- Fechas límite de un escrito (20270213000000_fechas_del_escrito.sql).
-- Correr después de 99b-redaccion.sql, sobre la misma base. Partes inventadas.
\set ON_ERROR_STOP 0
reset role;

select id as p1 from problemas where user_id = '11111111-1111-1111-1111-111111111111' order by created_at desc limit 1 \gset

\echo '-- ok: el servidor guarda las fechas'
insert into problema_escritos (user_id, problema_id, tipo, titulo, lado, fechas_limite)
values ('11111111-1111-1111-1111-111111111111', :'p1', 'nota', 'Nota', 'particular',
        '[{"fecha": "2026-12-24", "origen": "10 días"}]') returning id as e1 \gset
\echo '-- debe fallar: no es una lista'
update problema_escritos set fechas_limite = '{}' where id = :'e1';

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
\echo '-- ok: A las lee (2026-12-24)'
select fechas_limite -> 0 ->> 'fecha' as fecha from problema_escritos where id = :'e1';
\echo '-- debe fallar: A las cambia (las escribe el servidor)'
update problema_escritos set fechas_limite = '[]' where id = :'e1';
reset role;
delete from problema_escritos where id = :'e1';
