-- Prueba de las etapas según el tipo de caso. Correr después de aplicar
-- 20270113000000_etapas_por_tipo.sql. Las líneas marcadas "debe fallar"
-- tienen que dar error.
\set ON_ERROR_STOP 0

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

insert into clientes (nombre) values ('Enfermero de un hospital') returning id as cli \gset
\echo '-- ok: un caso sin tipo se carga como siempre'
insert into casos (cliente_id, titulo) values (:'cli', 'Sumario por inasistencias') returning id as caso \gset
select tipo is null as sin_tipo, paso is null as sin_paso, pasos_hechos from casos where id = :'caso';

\echo '-- ok: se elige el tipo y se avanza salteando un paso'
update casos set tipo = 'sumario', paso = 'descargo', pasos_hechos = '{inicio}', etapa = 'tramite' where id = :'caso';
select tipo, paso, pasos_hechos from casos where id = :'caso';

\echo '-- ok: se cierra y se reabre sin perder el paso'
update casos set etapa = 'cerrado', resultado = 'resolucion_administrativa', fecha_cierre = current_date where id = :'caso';
update casos set etapa = 'tramite', resultado = null, fecha_cierre = null where id = :'caso';
select paso from casos where id = :'caso';

\echo '-- debe fallar: tipo desconocido'
update casos set tipo = 'otro' where id = :'caso';
\echo '-- debe fallar: tipo sin paso'
update casos set paso = null where id = :'caso';
\echo '-- debe fallar: paso sin tipo'
insert into casos (cliente_id, titulo, paso) values (:'cli', 'x', 'inicio');

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B no puede cambiar la etapa del caso de A (0 filas)'
update casos set paso = 'recurso' where id = :'caso';

reset role;
delete from clientes where id = :'cli';
