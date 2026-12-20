-- Prueba de honorarios, tiempo y cobros. Correr después de aplicar
-- 20261223000000_honorarios.sql sobre la base de la prueba 40.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

insert into clientes (nombre, tipo) values ('Empresa de prueba', 'empresa') returning id as cli \gset
insert into casos (cliente_id, titulo) values (:'cli', 'Reclamo a un proveedor') returning id as caso \gset
insert into consultas (cliente_id, titulo) values (:'cli', 'Consulta de honorarios') returning id as con \gset

\echo '-- ok: abono mensual con 10 horas y cuota litis del caso'
insert into acuerdos_honorarios (cliente_id, modalidad, monto, horas_incluidas) values (:'cli', 'abono', 500000, 10) returning id as abono \gset
insert into acuerdos_honorarios (cliente_id, caso_id, modalidad, porcentaje) values (:'cli', :'caso', 'cuota_litis', 20);
\echo '-- debe fallar: cuota litis sin caso'
insert into acuerdos_honorarios (cliente_id, modalidad, porcentaje) values (:'cli', 'cuota_litis', 20);
\echo '-- debe fallar: caso completo sin monto'
insert into acuerdos_honorarios (cliente_id, caso_id, modalidad) values (:'cli', :'caso', 'caso');

\echo '-- ok: cronómetro y carga a mano'
insert into registros_tiempo (cliente_id, caso_id, origen, inicio) values (:'cli', :'caso', 'cronometro', now() - interval '30 minutes') returning id as crono \gset
\echo '-- debe fallar: segundo cronómetro en marcha'
insert into registros_tiempo (cliente_id, origen, inicio) values (:'cli', 'cronometro', now());
update registros_tiempo set fin = inicio + interval '30 minutes' where id = :'crono';
\echo '-- el cronómetro calcula 30 minutos'
select minutos from registros_tiempo where id = :'crono';
insert into registros_tiempo (cliente_id, origen, minutos, descripcion) values (:'cli', 'manual', 45, 'Llamada');
\echo '-- debe fallar: la app inventa un registro de audio'
insert into registros_tiempo (cliente_id, origen, minutos) values (:'cli', 'audio', 60);

\echo '-- ok: audio en la consulta (el servidor carga la duración: 125 s = 3 min)'
insert into entrevistas (consulta_id, titulo, tipo_audio, consentimiento_cliente, consentimiento_fecha, storage_path, nombre_archivo)
values (:'con', 'Audio del cliente', 'audio_cliente', true, current_date,
        '11111111-1111-1111-1111-111111111111/' || :'con' || '/h1.opus', 'h1.opus') returning id as audio \gset
reset role;
update entrevistas set duracion_segundos = 125 where id = :'audio';
update entrevistas set duracion_segundos = 125 where id = :'audio';
update consultas set analizado_at = now(), analisis_estado = 'listo' where id = :'con';
insert into problemas (consulta_id, user_id, titulo) values (:'con', '11111111-1111-1111-1111-111111111111', 'Problema') returning id as prob \gset
update problemas set fuentes_at = now(), fuentes_estado = 'listas' where id = :'prob';
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
\echo '-- registros automáticos: audio 3, análisis 15, fuentes 10 (uno de audio aunque se actualice dos veces)'
select origen, minutos from registros_tiempo where cliente_id = :'cli' and origen in ('audio', 'analisis', 'fuentes') order by origen;
\echo '-- ok: corregir los minutos de un registro automático'
update registros_tiempo set minutos = 20 where cliente_id = :'cli' and origen = 'analisis';
\echo '-- debe fallar: cambiar el origen'
update registros_tiempo set origen = 'manual' where cliente_id = :'cli' and origen = 'analisis';

\echo '-- ok: cobro del abono'
insert into cobros (cliente_id, acuerdo_id, monto, concepto) values (:'cli', :'abono', 500000, 'Abono del mes');
\echo '-- debe fallar: cobro de monto cero'
insert into cobros (cliente_id, monto) values (:'cli', 0);

\echo '-- ok: cambiar los minutos estimados por análisis'
update perfiles set minutos_por_analisis = 5 where id = '11111111-1111-1111-1111-111111111111';

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B no ve nada de A (0, 0, 0)'
select (select count(*) from acuerdos_honorarios) acu, (select count(*) from registros_tiempo) reg, (select count(*) from cobros) cob;
\echo '-- debe fallar: B carga tiempo al cliente de A'
insert into registros_tiempo (cliente_id, origen, minutos) values (:'cli', 'manual', 10);
\echo '-- debe fallar: B registra un cobro al cliente de A'
insert into cobros (cliente_id, monto) values (:'cli', 100);
\echo '-- debe fallar: B crea un acuerdo para el cliente de A'
insert into acuerdos_honorarios (cliente_id, modalidad, monto) values (:'cli', 'consulta', 100);
insert into clientes (nombre) values ('Cliente de B') returning id as clib \gset
\echo '-- debe fallar: B carga tiempo a su cliente en el caso de A'
insert into registros_tiempo (cliente_id, caso_id, origen, minutos) values (:'clib', :'caso', 'manual', 10);
\echo '-- B no modifica registros de A (UPDATE 0)'
update registros_tiempo set minutos = 0 where cliente_id = :'cli';

reset role;
\echo '-- borrar el cliente borra acuerdos, tiempo y cobros (0, 0, 0)'
delete from clientes where id = :'cli';
select (select count(*) from acuerdos_honorarios where cliente_id = :'cli') acu,
       (select count(*) from registros_tiempo where cliente_id = :'cli') reg,
       (select count(*) from cobros where cliente_id = :'cli') cob;
