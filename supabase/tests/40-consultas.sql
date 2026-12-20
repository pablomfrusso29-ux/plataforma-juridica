-- Prueba de consultas, problemas propuestos y tareas. Correr después de
-- aplicar 20261222000000_consultas.sql sobre la base de la prueba 30.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

insert into clientes (nombre) values ('Cliente de prueba') returning id as cli \gset
insert into consultas (cliente_id, titulo, relato) values (:'cli', 'Primera consulta', 'Le deben tres meses de alquiler.') returning id as con \gset

\echo '-- ok: audio de WhatsApp en la consulta, sin caso'
insert into entrevistas (consulta_id, titulo, tipo_audio, consentimiento_cliente, consentimiento_fecha, storage_path, nombre_archivo)
values (:'con', 'Audio del cliente', 'audio_cliente', true, current_date,
        '11111111-1111-1111-1111-111111111111/' || :'con' || '/w1.opus', 'w1.opus');

\echo '-- debe fallar: entrevista sin consulta ni caso'
insert into entrevistas (titulo, consentimiento_cliente, consentimiento_fecha, storage_path, nombre_archivo)
values ('X', true, current_date, '11111111-1111-1111-1111-111111111111/x/w2.opus', 'w2.opus');

\echo '-- debe fallar: la app escribe el análisis'
update consultas set analisis_estado = 'listo' where id = :'con';

-- Problemas (en producción los escribe el servidor; acá, a mano).
insert into problemas (consulta_id, orden, titulo, camino, hechos, materia)
values (:'con', 1, 'Cobro de alquileres adeudados', 'intimacion', 'Tres meses impagos.', 'Civil')
returning id as p1 \gset
insert into problemas (consulta_id, orden, titulo, camino) values (:'con', 2, 'Desalojo', 'accion_judicial') returning id as p2 \gset

\echo '-- debe fallar: la app escribe fuentes'
update problemas set fuentes = '[{"url":"https://inventada"}]' where id = :'p1';

\echo '-- ok: aceptar el problema 1 crea el caso en etapa intimación con su tarea'
select aceptar_problema(:'p1') as caso \gset
select etapa, consulta_id = :'con' as de_la_consulta, cliente_id = :'cli' as del_cliente from casos where id = :'caso';
select titulo from tareas where caso_id = :'caso';
select estado, caso_id = :'caso' as vinculado from problemas where id = :'p1';
\echo '-- aceptar dos veces devuelve el mismo caso'
select aceptar_problema(:'p1') = :'caso' as mismo;

\echo '-- ok: descartar el problema 2'
update problemas set estado = 'descartado' where id = :'p2';

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B no ve consultas ni problemas de A (0, 0)'
select (select count(*) from consultas) con, (select count(*) from problemas) prob;
\echo '-- debe fallar: B acepta el problema de A'
select aceptar_problema(:'p2');
\echo '-- debe fallar: B crea una consulta para el cliente de A'
insert into consultas (cliente_id, titulo) values (:'cli', 'intrusa');
\echo '-- debe fallar: B carga un audio en la consulta de A'
insert into entrevistas (consulta_id, titulo, consentimiento_cliente, consentimiento_fecha, storage_path, nombre_archivo)
values (:'con', 'X', true, current_date, '22222222-2222-2222-2222-222222222222/x/w3.opus', 'w3.opus');
\echo '-- debe fallar: B agrega una tarea al caso de A'
insert into tareas (caso_id, titulo) values (:'caso', 'intrusa');

reset role;
\echo '-- borrar la consulta deja el caso (sin consulta de origen) y borra sus audios'
delete from consultas where id = :'con';
select (select count(*) from casos where id = :'caso') casos, (select consulta_id from casos where id = :'caso') origen,
       (select count(*) from entrevistas where consulta_id = :'con') audios;
