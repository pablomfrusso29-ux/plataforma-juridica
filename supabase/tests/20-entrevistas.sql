-- Prueba de la tabla de entrevistas: consentimiento obligatorio, cada
-- abogado ve solo lo suyo y la app no puede tocar el estado, la
-- transcripción del servidor ni el consentimiento ya registrado.
-- Correr después de 10-seguridad-por-usuario.sql. Las líneas marcadas
-- "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select id from expedientes where numero = '100/2026' \gset

insert into entrevistas (expediente_id, titulo, consentimiento_cliente, consentimiento_fecha, storage_path, nombre_archivo)
values (:'id', 'Primera entrevista con la actora', true, current_date,
        '11111111-1111-1111-1111-111111111111/' || :'id' || '/e1.m4a', 'e1.m4a')
returning id as eid \gset

\echo '-- debe fallar: sin consentimiento'
insert into entrevistas (expediente_id, titulo, consentimiento_cliente, consentimiento_fecha, storage_path, nombre_archivo)
values (:'id', 'X', false, current_date, '11111111-1111-1111-1111-111111111111/' || :'id' || '/e2.m4a', 'e2.m4a');

\echo '-- debe fallar: sin fecha de consentimiento'
insert into entrevistas (expediente_id, titulo, consentimiento_cliente, storage_path, nombre_archivo)
values (:'id', 'X', true, '11111111-1111-1111-1111-111111111111/' || :'id' || '/e3.m4a', 'e3.m4a');

\echo '-- debe fallar: ruta de audio ajena'
insert into entrevistas (expediente_id, titulo, consentimiento_cliente, consentimiento_fecha, storage_path, nombre_archivo)
values (:'id', 'X', true, current_date, 'otro/' || :'id' || '/e4.m4a', 'e4.m4a');

\echo '-- debe fallar: la app marca la entrevista como lista'
update entrevistas set estado = 'lista' where id = :'eid';

\echo '-- debe fallar: la app cambia el consentimiento'
update entrevistas set consentimiento_fecha = current_date - 30 where id = :'eid';

\echo '-- debe fallar: la app carga segmentos del servidor'
update entrevistas set segmentos = '[]' where id = :'eid';

\echo '-- ok: apuntes y corrección del texto'
update entrevistas set apuntes = 'Pide amparo por mora.', transcripcion = 'Hablante 1: Hola.' where id = :'eid';

\echo '-- storage del bucket entrevistas'
insert into storage.objects (bucket_id, name) values ('entrevistas', '11111111-1111-1111-1111-111111111111/' || :'id' || '/e1.m4a');
\echo '-- debe fallar: carpeta ajena'
insert into storage.objects (bucket_id, name) values ('entrevistas', '22222222-2222-2222-2222-222222222222/x/e1.m4a');

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B no ve la entrevista de A (0)'
select count(*) from entrevistas;
\echo '-- B no ve el audio de A (0)'
select count(*) from storage.objects where bucket_id = 'entrevistas';
\echo '-- B no puede borrarla (DELETE 0)'
delete from entrevistas where id = :'eid';
\echo '-- debe fallar: B carga una entrevista en el expediente de A'
insert into entrevistas (expediente_id, titulo, consentimiento_cliente, consentimiento_fecha, storage_path, nombre_archivo)
values (:'id', 'X', true, current_date, '22222222-2222-2222-2222-222222222222/' || :'id' || '/e5.m4a', 'e5.m4a');

reset role;
\echo '-- queda 1 entrevista, con apuntes, estado pendiente'
select titulo, estado, apuntes from entrevistas;
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'entrevistas';

-- Resumen (migración 20261220000000): la app puede corregir el resumen,
-- pero no tocar su estado.
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
\echo '-- ok: corregir el resumen'
update entrevistas set resumen = 'Resumen: prueba.' where id = :'eid';
\echo '-- debe fallar: la app marca el resumen como listo'
update entrevistas set resumen_estado = 'listo' where id = :'eid';
reset role;
\echo '-- debe fallar: estado de resumen inválido'
update entrevistas set resumen_estado = 'otro' where id = :'eid';
select resumen, resumen_estado from entrevistas;
