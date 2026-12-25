-- Lectura de documentos y respuestas sacadas de un documento
-- (20270116000000_lectura_de_documentos.sql). Correr después de
-- 99j-respuestas.sql, sobre la misma base. Datos inventados.
\set ON_ERROR_STOP 0
\set P '''d9d9d9d9-0000-4000-8000-000000000004'''
\set Q '''d9d9d9d9-0000-4000-8000-000000000003'''
\set D '''d9d9d9d9-0000-4000-8000-00000000000a'''
\set A '''d9d9d9d9-0000-4000-8000-00000000000b'''
reset role;
insert into consultas (id, user_id, cliente_id, titulo)
select 'd9d9d9d9-0000-4000-8000-00000000000c', user_id, cliente_id, 'Otra consulta' from consultas where id = :Q
on conflict do nothing;
insert into consulta_documentos (id, user_id, consulta_id, nombre, mime, storage_path) values
  (:D, 'd9d9d9d9-0000-4000-8000-000000000001', :Q, 'Pliego.pdf', 'application/pdf', 'k/1'),
  (:A, 'd9d9d9d9-0000-4000-8000-000000000001', 'd9d9d9d9-0000-4000-8000-00000000000c', 'Ajeno.pdf', 'application/pdf', 'k/2')
on conflict do nothing;

begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- ok: una carga con un documento de la consulta'
insert into problema_cargas (problema_id, origen, preguntas, documento_id) values (:P, 'documento', array['¿Cuándo?'], :D);
\echo '-- ok: guarda la duda (No dice la hora | t); cambiar la respuesta sin duda la borra (t)'
select guardar_respuestas(:P, '[{"pregunta":"¿Cuándo?","respuesta":"El lunes","origen":"documento","duda":"No dice la hora"}]');
select duda, usada_el is null from problema_respuestas where problema_id = :P and pregunta = '¿Cuándo?';
select guardar_respuestas(:P, '[{"pregunta":"¿Cuándo?","respuesta":"El lunes a las 9","origen":"documento"}]');
select duda is null from problema_respuestas where problema_id = :P and pregunta = '¿Cuándo?';
\echo '-- ok: borrar el documento borra la carga y deja la respuesta (0 | 1)'
delete from consulta_documentos where id = :D;
select (select count(*) from problema_cargas where problema_id = :P), (select count(*) from problema_respuestas where problema_id = :P);
rollback;

begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- debe fallar: documento de otra consulta'
insert into problema_cargas (problema_id, origen, preguntas, documento_id) values (:P, 'documento', '{}', :A);
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- debe fallar: texto y documento juntos'
insert into problema_cargas (problema_id, origen, preguntas, documento_id, texto) values (:P, 'documento', '{}', :D, 'x');
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- debe fallar: un texto pegado no es un documento'
insert into problema_cargas (problema_id, origen, preguntas, texto) values (:P, 'documento', '{}', 'x');
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- debe fallar: lo leído lo escribe solo el servidor'
update consulta_documentos set paginas = array['x'] where id = :D;
rollback;
