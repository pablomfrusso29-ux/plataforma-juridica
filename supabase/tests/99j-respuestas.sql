-- Respuestas a «Falta saber» (20270115000000_respuestas_falta_saber.sql). Correr
-- después de 99d-tablero-por-pasos.sql, sobre la misma base. Datos inventados.
\set ON_ERROR_STOP 0
\set P '''d9d9d9d9-0000-4000-8000-000000000004'''
\set Q '''d9d9d9d9-0000-4000-8000-000000000003'''
\set S '''d9d9d9d9-0000-4000-8000-000000000007'''
reset role;
insert into auth.users (id) values ('d9d9d9d9-0000-4000-8000-000000000009') on conflict do nothing;
insert into problemas (id, user_id, consulta_id, titulo, camino, urgencia) values
  (:P, 'd9d9d9d9-0000-4000-8000-000000000001', :Q, 'Con respuestas', 'otro', 'baja'),
  (:S, 'd9d9d9d9-0000-4000-8000-000000000001', :Q, 'Sin trabajo', 'otro', 'baja')
on conflict do nothing;
update problemas set estado = 'propuesto', preguntas_averiguadas = '{}' where id = :P;
delete from problema_argumentos where problema_id = :P;
delete from problema_fuentes where problema_id = :P;

begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- ok: guarda dos respuestas y un dato suelto (3)'
select guardar_respuestas(:P, '[{"pregunta":"¿Cuándo?","respuesta":" El lunes ","origen":"cliente"},{"pregunta":"¿Dónde?","sin_dato":true},{"respuesta":"Dato suelto","origen":"organismo"}]');
select count(*) from problema_respuestas where problema_id = :P;
reset role;
update problema_respuestas set usada_el = now() where problema_id = :P;
set local role authenticated;
\echo '-- ok: guardar lo mismo no la marca sin usar (El lunes | f); cambiarla, sí (El martes | t); sigue una sola'
select guardar_respuestas(:P, '[{"pregunta":"¿Cuándo?","respuesta":"El lunes","origen":"cliente"}]');
select respuesta, usada_el is null from problema_respuestas where problema_id = :P and pregunta = '¿Cuándo?';
select guardar_respuestas(:P, '[{"pregunta":"¿Cuándo?","respuesta":"El martes","origen":"documento"}]');
select respuesta, usada_el is null from problema_respuestas where problema_id = :P and pregunta = '¿Cuándo?';
\echo '-- ok: una carga revisada no se guarda dos veces (la segunda debe fallar)'
insert into problema_cargas (problema_id, origen, preguntas, texto) values (:P, 'cliente', array['¿Cuándo?'], 'texto');
select id as carga from problema_cargas where problema_id = :P \gset
reset role;
update problema_cargas set estado = 'lista' where id = :'carga';
\echo '-- ok: el problema con respuestas queda y el que no tiene trabajo se borra (1 | 0)'
select limpiar_problemas_propuestos(:Q);
select count(*) filter (where id = :P) as con, count(*) filter (where id = :S) as sin from problemas;
set local role authenticated;
select guardar_respuestas(:P, '[]', :'carga');
select guardar_respuestas(:P, '[]', :'carga');
rollback;

begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- debe fallar: respuesta vacía'
select guardar_respuestas(:P, '[{"pregunta":"¿Cuándo?","respuesta":"  ","origen":"cliente"}]');
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- debe fallar: lo encontrado por la IA lo escribe solo el servidor'
insert into problema_cargas (problema_id, origen, preguntas, texto, items) values (:P, 'cliente', '{}', 'x', '[]');
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- debe fallar: usada_el la escribe solo el servidor'
insert into problema_respuestas (problema_id, respuesta, origen, usada_el) values (:P, 'x', 'cliente', now());
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000009';
\echo '-- debe fallar: otro usuario no responde en un problema ajeno'
select guardar_respuestas(:P, '[{"pregunta":"¿Cuándo?","respuesta":"x","origen":"cliente"}]');
rollback;
begin;
set local role authenticated;
set local request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- debe fallar: la limpieza es solo del servidor'
select problemas_con_trabajo(:Q);
rollback;
