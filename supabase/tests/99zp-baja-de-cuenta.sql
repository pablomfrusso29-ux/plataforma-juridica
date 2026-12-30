-- Baja de cuenta (20270301010000_baja_de_cuenta.sql).
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values ('b1000000-0000-0000-0000-0000000000b1'), ('b2000000-0000-0000-0000-0000000000b2');
insert into estudios (id, nombre, creado_por) values ('e5000000-0000-0000-0000-0000000000e5', 'Estudio de prueba', 'b1000000-0000-0000-0000-0000000000b1');
insert into estudio_miembros (user_id, estudio_id, rol) values
  ('b1000000-0000-0000-0000-0000000000b1', 'e5000000-0000-0000-0000-0000000000e5', 'titular'),
  ('b2000000-0000-0000-0000-0000000000b2', 'e5000000-0000-0000-0000-0000000000e5', 'abogado');
insert into clientes (id, user_id, nombre) values
  ('b1000000-0000-0000-0000-0000000000b1', 'b1000000-0000-0000-0000-0000000000b1', 'Actora de prueba'),
  ('b2000000-0000-0000-0000-0000000000b2', 'b2000000-0000-0000-0000-0000000000b2', 'Actora de prueba');
insert into consultas (id, user_id, cliente_id, titulo) values
  ('c5000000-0000-0000-0000-0000000000c5', 'b1000000-0000-0000-0000-0000000000b1', 'b1000000-0000-0000-0000-0000000000b1', 'De quien se va'),
  ('c6000000-0000-0000-0000-0000000000c6', 'b2000000-0000-0000-0000-0000000000b2', 'b2000000-0000-0000-0000-0000000000b2', 'De quien se queda');
insert into storage.objects (bucket_id, name) values
  ('entrevistas', 'b1000000-0000-0000-0000-0000000000b1/x/audio.mp3'),
  ('fallos', 'b1000000-0000-0000-0000-0000000000b1/no.pdf'),
  ('entrevistas', 'b2000000-0000-0000-0000-0000000000b2/x/audio.mp3');
insert into consulta_documentos (user_id, consulta_id, nombre, mime, storage_path) values
  ('b2000000-0000-0000-0000-0000000000b2', 'c5000000-0000-0000-0000-0000000000c5', 'nota', 'application/pdf', 'b2000000-0000-0000-0000-0000000000b2/c5/nota.pdf');
set role authenticated;
select preparar_baja('b2000000-0000-0000-0000-0000000000b2'); -- debe fallar
reset role;
set role service_role;
select count(*) = 2 and bool_or(ruta like 'b1%/audio.mp3') and bool_or(ruta like '%nota.pdf') as "su audio y el documento de su consulta" from preparar_baja('b1000000-0000-0000-0000-0000000000b1');
select count(*) = 2 as "se puede repetir" from preparar_baja('b1000000-0000-0000-0000-0000000000b1');
reset role;
delete from auth.users where id = 'b1000000-0000-0000-0000-0000000000b1';
select count(*) = 1 as "queda solo lo del colega" from consultas where id in ('c5000000-0000-0000-0000-0000000000c5', 'c6000000-0000-0000-0000-0000000000c6');
select rol = 'titular' as "el colega pasa a titular" from estudio_miembros where user_id = 'b2000000-0000-0000-0000-0000000000b2';
select count(*) = 1 as "el estudio sigue" from estudios where id = 'e5000000-0000-0000-0000-0000000000e5';
-- Ninguna clave impide borrar una cuenta.
select count(*) = 0 as "ninguna tabla frena la baja" from pg_constraint
  where contype = 'f' and confrelid = 'auth.users'::regclass and confdeltype in ('a', 'r');
-- Las cuentas de las otras pruebas, con todo lo que cargaron, también se borran.
delete from auth.users where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
select count(*) = 0 as "cuentas con datos: borradas" from auth.users where id = '11111111-1111-1111-1111-111111111111';
