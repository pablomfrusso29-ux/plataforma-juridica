-- Cotejo y argumentos (20270112000000_cotejo_y_argumentos.sql). Correr después
-- de 99f-preguntas.sql, sobre la misma base. Datos inventados.
\set ON_ERROR_STOP 0
\set A '''d9d9d9d9-0000-4000-8000-000000000001'''
\set B '''d9d9d9d9-0000-4000-8000-000000000009'''
\set Q '''d9d9d9d9-0000-4000-8000-000000000003'''
\set P1 '''d9d9d9d9-0000-4000-8000-000000000004'''
\set P2 '''d9d9d9d9-0000-4000-8000-000000000005'''
\set P3 '''d9d9d9d9-0000-4000-8000-000000000006'''
reset role;
insert into problemas (id, user_id, consulta_id, titulo, camino, urgencia) values
  (:P2, :A, :Q, 'Sin trabajo', 'otro', 'baja'), (:P3, :A, :Q, 'Con pregunta tildada', 'otro', 'baja');
update problemas set preguntas_averiguadas = array['¿Cuándo?'] where id = :P3;
insert into problema_fuentes (id, user_id, problema_id, clase, origen, clave, titulo, cita, url, por_que, posicion, fuerza)
select ('d9d9d9d9-0000-4000-8000-0000000001' || lpad(n::text, 2, '0'))::uuid, :A::uuid, (case when n = 5 then :P2 else :P1 end)::uuid,
  'Fallos', 'web', 'url:' || n, 'F' || n, 'F' || n, 'https://ejemplo.gob.ar/' || n, 'x', 'a_favor', 'orientadora'
from generate_series(1, 5) n;

set role authenticated;
set request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000001';
\echo '-- ok: A coteja la 1 (la firma la pone la base: hoy | t), descarta la 2 y usa la 3 en un argumento'
update problema_fuentes set cotejada_el = '2000-01-01' where clave = 'url:1' returning cotejada_el::date = current_date as hoy, cotejada_por = :A as por_a;
update problema_fuentes set decision = 'descartada' where clave = 'url:2';
insert into problema_argumentos (problema_id, titulo) values (:P1, 'Argumento de prueba') returning id as arg \gset
insert into argumento_fuentes (argumento_id, fuente_id, papel) values (:'arg', 'd9d9d9d9-0000-4000-8000-000000000103', 'fundamento');
\echo '-- ok: desmarcar borra la firma (null | null) y se vuelve a marcar'
update problema_fuentes set cotejada_el = null where clave = 'url:1' returning cotejada_el, cotejada_por;
update problema_fuentes set cotejada_el = now() where clave = 'url:1';
\echo '-- debe fallar: la firma no la escribe la app'
update problema_fuentes set cotejada_por = :B where clave = 'url:1';
\echo '-- debe fallar: fuente de otro problema'
insert into argumento_fuentes (argumento_id, fuente_id, papel) values (:'arg', 'd9d9d9d9-0000-4000-8000-000000000105', 'fundamento');
\echo '-- debe fallar: papel desconocido'
insert into argumento_fuentes (argumento_id, fuente_id, papel) values (:'arg', 'd9d9d9d9-0000-4000-8000-000000000104', 'otro');
\echo '-- debe fallar: la limpieza es solo del servidor'
select limpiar_fuentes_del_problema(:P1);
\echo '-- debe fallar: la limpieza es solo del servidor'
select limpiar_problemas_propuestos(:Q);

set request.jwt.claim.sub = 'd9d9d9d9-0000-4000-8000-000000000009';
\echo '-- B no ve ni toca nada de A (0, 0, UPDATE 0, DELETE 0)'
select (select count(*) from problema_argumentos) as argumentos, (select count(*) from argumento_fuentes) as fuentes;
update problema_argumentos set titulo = 'x' where id = :'arg' returning id;
delete from argumento_fuentes returning fuente_id;
\echo '-- debe fallar: B agrega un argumento al problema de A'
insert into problema_argumentos (problema_id, titulo) values (:P1, 'x');
\echo '-- debe fallar: B usa una fuente en el argumento de A'
insert into argumento_fuentes (argumento_id, fuente_id, papel) values (:'arg', 'd9d9d9d9-0000-4000-8000-000000000104', 'fundamento');

reset role;
set role anon;
\echo '-- debe fallar: sin sesión'
select count(*) from problema_argumentos;
reset role;

set role service_role;
\echo '-- ok: reanalizar un problema conserva 1, 2 y 3, y borra la 4'
select limpiar_fuentes_del_problema(:P1);
select clave from problema_fuentes where problema_id = :P1 order by clave;
\echo '-- ok: reanalizar la consulta conserva los dos trabajados y borra «Sin trabajo»'
select limpiar_problemas_propuestos(:Q);
select titulo from problemas where consulta_id = :Q order by titulo;
reset role;
\echo '-- ok: borrar el problema borra sus argumentos (0)'
delete from problemas where id = :P1;
select count(*) from problema_argumentos where problema_id = :P1;
