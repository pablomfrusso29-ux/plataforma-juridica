-- Prueba del Tablero de análisis: voces y fuentes de cada problema,
-- documentos de la consulta y consulta sobre un caso existente. Correr
-- después de aplicar 20261226000000_voces.sql y
-- todas las migraciones hasta 20270101000000_tablero_analisis.sql sobre la base de las pruebas anteriores.
-- Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0

reset role;
insert into voces (id, codigo, nombre) values (9001, 'PRU-1', 'Propiedad horizontal'), (9002, 'PRU-2', 'Daños y perjuicios')
on conflict do nothing;

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

insert into clientes (nombre) values ('Cliente del tablero') returning id as cli \gset
insert into casos (cliente_id, titulo) values (:'cli', 'Filtraciones desde la terraza') returning id as caso \gset

\echo '-- ok: consulta hecha sobre un caso existente'
insert into consultas (cliente_id, caso_id, titulo, relato)
values (:'cli', :'caso', 'Analizar: filtraciones', 'El propietario reclama por filtraciones.')
returning id as con \gset

reset role;
-- El servidor escribe el problema, sus voces y sus fuentes.
insert into problemas (user_id, consulta_id, orden, titulo, camino)
values ('11111111-1111-1111-1111-111111111111', :'con', 1, 'Daños por filtraciones', 'intimacion')
returning id as p1 \gset
insert into problema_voces (user_id, problema_id, voz_id) values ('11111111-1111-1111-1111-111111111111', :'p1', 9001);
insert into problema_fuentes (user_id, problema_id, clase, origen, fuente_tipo, fuente_id, clave, titulo, cita, por_que, posicion, fuerza)
values ('11111111-1111-1111-1111-111111111111', :'p1', 'Normativa', 'ccyc', 'ccyc', '2040', 'ccyc:2040',
        'CCyC, art. 2040', 'Código Civil y Comercial de la Nación, art. 2040', 'Define las partes comunes.', 'a_favor', 'vinculante')
returning id as f1 \gset

\echo '-- debe fallar: fuente sin enlace ni registro en la Biblioteca'
insert into problema_fuentes (user_id, problema_id, clase, origen, clave, titulo, cita, por_que, posicion, fuerza)
values ('11111111-1111-1111-1111-111111111111', :'p1', 'Fallos', 'web', 'x', 'Fallo', 'Fallo inventado', 'x', 'neutra', 'orientadora');

\echo '-- debe fallar: página cero del documento'
insert into problema_fuentes (user_id, problema_id, clase, origen, clave, titulo, cita, url, pagina, por_que, posicion, fuerza)
values ('11111111-1111-1111-1111-111111111111', :'p1', 'Fallos', 'web', 'z', 'Fallo', 'Fallo', 'https://juris.justierradelfuego.gov.ar/fallo/1', 0, 'x', 'neutra', 'orientadora');

\echo '-- ok: fuente web con pasaje y página'
insert into problema_fuentes (user_id, problema_id, clase, origen, clave, titulo, cita, url, pasaje, pagina, por_que, posicion, fuerza)
values ('11111111-1111-1111-1111-111111111111', :'p1', 'Fallos', 'web', 'url:juris-1', 'Fallo', 'Fallo', 'https://juris.justierradelfuego.gov.ar/fallo/1#page=3',
        'pasaje copiado del documento', 3, 'x', 'neutra', 'orientadora');
delete from problema_fuentes where clave = 'url:juris-1';

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

\echo '-- ok: A ve sus voces y fuentes (1, 1)'
select (select count(*) from problema_voces) voces, (select count(*) from problema_fuentes) fuentes;
\echo '-- ok: A descarta una fuente'
update problema_fuentes set decision = 'descartada' where id = :'f1';
\echo '-- debe fallar: A reescribe el «por qué aplica»'
update problema_fuentes set por_que = 'otro' where id = :'f1';
\echo '-- debe fallar: A carga una fuente a mano'
insert into problema_fuentes (problema_id, clase, origen, clave, titulo, cita, url, por_que, posicion, fuerza)
values (:'p1', 'Fallos', 'web', 'y', 'F', 'F', 'https://ejemplo.gob.ar', 'x', 'neutra', 'orientadora');
\echo '-- ok: A agrega una voz a mano y la quita'
insert into problema_voces (problema_id, voz_id, origen) values (:'p1', 9002, 'manual');
delete from problema_voces where problema_id = :'p1' and voz_id = 9002;
\echo '-- debe fallar: A escribe la estrategia (la arma el servidor)'
update problemas set estrategia = '["x"]' where id = :'p1';
\echo '-- ok: A vincula el problema al caso de la consulta'
update problemas set estado = 'aceptado', caso_id = :'caso' where id = :'p1';
\echo '-- ok: A guarda el informe editado'
update consultas set informe = 'Informe', informe_at = now() where id = :'con';
\echo '-- ok: A adjunta un documento en su carpeta'
insert into consulta_documentos (consulta_id, nombre, mime, storage_path)
values (:'con', 'poliza.pdf', 'application/pdf', '11111111-1111-1111-1111-111111111111/' || :'con' || '/poliza.pdf');
\echo '-- debe fallar: documento fuera de la carpeta de la consulta'
insert into consulta_documentos (consulta_id, nombre, mime, storage_path)
values (:'con', 'x.pdf', 'application/pdf', '11111111-1111-1111-1111-111111111111/otra/x.pdf');
\echo '-- debe fallar: A escribe el texto extraído'
update consulta_documentos set texto = 'x' where consulta_id = :'con';

set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B no ve nada de A (0, 0, 0)'
select (select count(*) from problema_voces) voces, (select count(*) from problema_fuentes) fuentes,
       (select count(*) from consulta_documentos) docs;
\echo '-- debe fallar: B agrega una voz al problema de A'
insert into problema_voces (problema_id, voz_id) values (:'p1', 9002);
\echo '-- B no puede decidir sobre la fuente de A (UPDATE 0)'
update problema_fuentes set decision = 'aceptada' where id = :'f1';
insert into clientes (nombre) values ('Cliente de B') returning id as clib \gset
\echo '-- debe fallar: B abre una consulta sobre el caso de A'
insert into consultas (cliente_id, caso_id, titulo) values (:'clib', :'caso', 'intrusa');

reset role;
\echo '-- la decisión de A quedó (descartada)'
select decision from problema_fuentes where id = :'f1';
