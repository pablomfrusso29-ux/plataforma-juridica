-- Prueba del rediseño cliente → caso → expediente opcional, y de la
-- biblioteca. Correr después de aplicar 20261221000000_clientes_y_casos.sql
-- sobre la base de las pruebas 10 y 20. Las líneas marcadas "debe fallar"
-- tienen que dar error.
\set ON_ERROR_STOP 0

\echo '-- pase de datos: todo expediente, nota, vencimiento y entrevista tiene caso'
select
  (select count(*) from expedientes where caso_id is null) as exp_sin_caso,
  (select count(*) from vencimientos where caso_id is null) as venc_sin_caso,
  (select count(*) from entrevistas where caso_id is null) as entr_sin_caso;

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

-- Caso nuevo sin expediente: una consulta.
insert into clientes (tipo, nombre, documento) values ('empresa', 'Transportes del Sur SA', '30-00000000-0') returning id as cli \gset
insert into casos (cliente_id, titulo, materia) values (:'cli', 'Despido de un chofer', 'Laboral') returning id as caso \gset
insert into vencimientos (caso_id, titulo, fecha) values (:'caso', 'Responder carta documento', current_date + 5);
insert into notas (caso_id, texto) values (:'caso', 'Primera consulta por audio.');
insert into entrevistas (caso_id, titulo, tipo_audio, consentimiento_cliente, consentimiento_fecha, storage_path, nombre_archivo)
values (:'caso', 'Audio de WhatsApp del cliente', 'audio_cliente', true, current_date,
        '11111111-1111-1111-1111-111111111111/' || :'caso' || '/w1.opus', 'w1.opus');

\echo '-- debe fallar: resultado en un caso abierto'
update casos set resultado = 'acuerdo' where id = :'caso';
\echo '-- ok: cerrar con acuerdo'
update casos set etapa = 'cerrado', resultado = 'acuerdo', fecha_cierre = current_date where id = :'caso';

\echo '-- ok: el caso pasa a juicio y se le agrega expediente'
update casos set etapa = 'tramite', resultado = null where id = :'caso';
insert into expedientes (caso_id, caratula) values (:'caso', 'Chofer c/ Transportes del Sur SA s/ despido') returning id as exp \gset
insert into vencimientos (caso_id, expediente_id, titulo, fecha) values (:'caso', :'exp', 'Contestar demanda', current_date + 10);

\echo '-- debe fallar: expediente sin caso'
insert into expedientes (caratula) values ('Sin caso');

-- Otro caso del mismo cliente.
insert into casos (cliente_id, titulo) values (:'cli', 'Reclamo de proveedor') returning id as caso2 \gset
\echo '-- debe fallar: vencimiento del caso 2 apuntando al expediente del caso 1'
insert into vencimientos (caso_id, expediente_id, titulo, fecha) values (:'caso2', :'exp', 'x', current_date);

\echo '-- ok: si el expediente pasa al caso 2, su vencimiento lo acompaña'
update expedientes set caso_id = :'caso2' where id = :'exp';
select count(*) as venc_en_caso2 from vencimientos where caso_id = :'caso2';
update expedientes set caso_id = :'caso' where id = :'exp';

-- Biblioteca
insert into fuentes (tipo, titulo, url, voces) values ('norma', 'Ley de ejemplo', 'https://ejemplo.gob.ar/ley', '{Despido}') returning id as fte \gset
insert into caso_fuentes (caso_id, fuente_id) values (:'caso', :'fte');
\echo '-- debe fallar: fuente sin enlace'
insert into fuentes (tipo, titulo, url) values ('fallo', 'Fallo sin fuente', 'sin enlace');

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B no ve clientes, casos ni fuentes de A (los clientes de B vienen del pase: 1)'
select (select count(*) from clientes) cli, (select count(*) from casos where cliente_id = :'cli') casos, (select count(*) from fuentes) ftes;
\echo '-- debe fallar: B crea un caso para el cliente de A'
insert into casos (cliente_id, titulo) values (:'cli', 'intruso');
\echo '-- debe fallar: B agrega un vencimiento al caso de A'
insert into vencimientos (caso_id, titulo, fecha) values (:'caso', 'x', current_date);
\echo '-- debe fallar: B vincula la fuente de A a su caso'
select id as bcaso from casos limit 1 \gset
insert into caso_fuentes (caso_id, fuente_id) values (:'bcaso', :'fte');

reset role;
\echo '-- borrar el cliente borra sus casos, expedientes y lo que cuelga'
delete from clientes where id = :'cli';
select (select count(*) from casos where cliente_id = :'cli') casos, (select count(*) from expedientes where id = :'exp') exps;
