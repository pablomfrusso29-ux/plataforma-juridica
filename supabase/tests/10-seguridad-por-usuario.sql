-- Prueba que cada abogado vea y toque solo lo suyo. Las líneas marcadas
-- "debe fallar" tienen que dar error de RLS o de restricción.
\set ON_ERROR_STOP 0
grant all on storage.objects to authenticated;
insert into auth.users (id, raw_user_meta_data) values ('11111111-1111-1111-1111-111111111111','{"nombre":"Abogada A"}'),('22222222-2222-2222-2222-222222222222','{}');
select id, nombre, jurisdiccion from perfiles;
set role authenticated;
-- Sesiones con el segundo paso hecho (ver 30-dos-pasos.sql).
set request.jwt.claims = '{"aal":"aal2"}';
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into expedientes (caratula, numero) values ('Actora c/ Provincia s/ amparo por mora','100/2026') returning id \gset
insert into movimientos (expediente_id, titulo, tipo) values (:'id','Cédula: traslado','cedula') returning id as mid \gset
insert into vencimientos (expediente_id, movimiento_id, titulo, fecha) values (:'id', :'mid', 'Contestar traslado', current_date);
\echo '-- debe fallar: calculado sin norma'
insert into vencimientos (expediente_id, titulo, fecha, origen) values (:'id','X', current_date, 'calculado');
insert into adjuntos (expediente_id, storage_path, nombre) values (:'id', '11111111-1111-1111-1111-111111111111/' || :'id' || '/a.pdf', 'a.pdf');
\echo '-- debe fallar: path ajeno'
insert into adjuntos (expediente_id, storage_path, nombre) values (:'id', 'otro/' || :'id' || '/b.pdf', 'b.pdf');
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B no ve nada'
select count(*) from expedientes; select count(*) from movimientos; select count(*) from perfiles;
\echo '-- debe fallar: B agrega movimiento al expediente de A'
insert into movimientos (expediente_id, titulo) values (:'id','intruso');
\echo '-- B update de expediente de A: 0 filas'
update expedientes set caratula='x' where id=:'id';
\echo '-- debe fallar: B crea expediente a nombre de A'
insert into expedientes (user_id, caratula) values ('11111111-1111-1111-1111-111111111111','x');
insert into expedientes (caratula) values ('B c/ C') returning id as bid \gset
\echo '-- debe fallar: B vincula su vencimiento a movimiento de A'
insert into vencimientos (expediente_id, movimiento_id, titulo, fecha) values (:'bid', :'mid', 'x', current_date);
\echo '-- storage'
insert into storage.objects (bucket_id, name) values ('adjuntos','22222222-2222-2222-2222-222222222222/x/a.pdf');
\echo '-- debe fallar'
insert into storage.objects (bucket_id, name) values ('adjuntos','11111111-1111-1111-1111-111111111111/x/a.pdf');
reset role;
select count(*) total_exp from expedientes;
