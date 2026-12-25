-- Escritos redactados desde el tablero (20270103000000_redaccion_escritos.sql).
-- Correr después de 99-tablero.sql, sobre la misma base. Partes inventadas.
\set ON_ERROR_STOP 0
reset role;

select id as p1 from problemas where user_id = '11111111-1111-1111-1111-111111111111' order by created_at desc limit 1 \gset

\echo '-- ok: el servidor guarda un proyecto (como lo hace la Edge Function)'
insert into problema_escritos (user_id, problema_id, tipo, titulo, lado, paso, estado, texto, faltantes)
values ('11111111-1111-1111-1111-111111111111', :'p1', 'carta-documento', 'Carta documento', 'particular',
        'Intimar a la contratista', 'listo', 'Intimo a [completar: nombre]…', '["nombre de la contratista"]')
returning id as e1 \gset
\echo '-- debe fallar: lado que no existe'
insert into problema_escritos (user_id, problema_id, tipo, titulo, lado)
values ('11111111-1111-1111-1111-111111111111', :'p1', 'nota', 'Nota', 'tercero');
\echo '-- debe fallar: tipo con caracteres raros'
insert into problema_escritos (user_id, problema_id, tipo, titulo, lado)
values ('11111111-1111-1111-1111-111111111111', :'p1', 'Nota; drop', 'Nota', 'particular');

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
\echo '-- ok: A ve su proyecto (1)'
select count(*) from problema_escritos;
\echo '-- ok: A corrige el texto'
update problema_escritos set texto = 'Intimo a la contratista…', editado_at = now() where id = :'e1';
\echo '-- debe fallar: A cambia el estado (lo maneja el servidor)'
update problema_escritos set estado = 'generando' where id = :'e1';
\echo '-- debe fallar: A inserta un proyecto sin terminar (lo redacta el servidor)'
insert into problema_escritos (problema_id, tipo, titulo, lado) values (:'p1', 'nota', 'Nota', 'particular');
\echo '-- debe fallar: A lo hace pasar por redactado con IA'
insert into problema_escritos (problema_id, tipo, titulo, lado, estado, texto, modelo) values (:'p1', 'nota', 'Nota', 'particular', 'listo', 'x', 'm');
\echo '-- ok: A crea uno desde una plantilla (20270120000000_datos_y_plantillas.sql) y lo borra'
insert into problema_escritos (problema_id, tipo, titulo, lado, estado, texto) values (:'p1', 'reposicion', 'Recurso', 'particular', 'listo', 'x') returning id as e2 \gset
delete from problema_escritos where id = :'e2';

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B no ve el proyecto de A (0)'
select count(*) from problema_escritos;
\echo '-- debe fallar: B crea una plantilla en el problema de A'
insert into problema_escritos (problema_id, tipo, titulo, lado, estado, texto) values (:'p1', 'nota', 'Nota', 'particular', 'listo', 'x');
\echo '-- B no puede borrarlo (DELETE 0)'
delete from problema_escritos where id = :'e1';

set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
\echo '-- ok: A lo borra (DELETE 1)'
delete from problema_escritos where id = :'e1';
reset role;
