-- Prueba de «Buscar por voces». Correr después de aplicar todas las
-- migraciones. Los datos son inventados. Las consultas tienen que dar «t»;
-- las marcadas «debe fallar» tienen que dar error.
\set ON_ERROR_STOP 0
reset role;
insert into auth.users (id) values ('0a000000-0000-0000-0000-00000000000a'), ('0b000000-0000-0000-0000-00000000000b') on conflict do nothing;
insert into voces (id, codigo, nombre, materia, sinonimos, padre_id, activa) values
 (9200, 'PXV-000', 'Administrativo de prueba', 'Administrativo', '{}', null, true),
 (9201, 'PXV-001', 'Cesantía de prueba', 'Administrativo', '{"baja del agente"}', 9200, true),
 (9202, 'PXV-002', 'Silencio de prueba', 'Administrativo', '{"plazo"}', 9200, true),
 (9203, 'PXV-003', 'Sumario interno', 'Administrativo', '{}', 9200, true),
 (9204, 'PXV-004', 'Voz retirada', 'Administrativo', '{"agente"}', 9200, false),
 (9205, 'PXV-005', 'Cesantía laboral ajena', 'Derecho del trabajo', '{"agente"}', 9200, true)
on conflict do nothing;
insert into biblioteca_normas (id, tipo, titulo, orden, url) values ('ley-voces', 'Ley', 'Ley provincial de prueba', 1, 'https://example.org/ley.pdf');
insert into biblioteca_articulos (id, norma_id, orden, numero, texto_vigente) values
 ('ley-voces-1', 'ley-voces', 1, '1', 'La cesantia de prueba exige un trámite.'),
 ('ley-voces-2', 'ley-voces', 2, '2', 'Otra cosa.'),
 ('ley-voces-3', 'ley-voces', 3, '3', 'Artículo vinculado.');
insert into biblioteca_referencias (id, categoria, titulo, url) values
 (920001, 'Dictamen', 'Dictamen de prueba', 'https://example.org/dictamen.pdf#page=4'),
 (920002, 'Dictamen', 'Material del Tribunal', 'https://www.tcptdf.gob.ar/dictamen.pdf'),
 (920003, 'Dictamen', 'Material interno', 'https://tcptdf.sharepoint.com/dictamen.pdf');
insert into biblioteca_referencias (id, categoria, titulo, enlace_interno) values (920004, 'Dictamen', 'Enlace interno', true);
insert into fallos (id, url, tribunal, fecha, caratula, expediente, paginas, texto_calidad, pdf_sha256, controlado_el) values
 ('juris-91', 'https://juris.justierradelfuego.gov.ar/fallo/91', 'Tribunal de prueba', '2020-05-04', 'Actora c/ Organismo', '1/20', 1, 'digital', repeat('a', 64), now()),
 ('juris-92', 'https://juris.justierradelfuego.gov.ar/fallo/92', 'Tribunal de prueba', '2020-05-04', 'Sin controlar', '2/20', 1, 'digital', repeat('a', 64), null);
insert into fallo_paginas (fallo_id, pagina, texto) values ('juris-91', 1, 'La cesantía de un agente exige sumario previo.');
insert into fallo_fichas (fallo_id, resultado, resultado_texto, resultado_pagina, por_que, hechos, doctrina) values
 ('juris-91', 'particular', 'Se anuló.', 1, 'Faltó el sumario.', '[]',
  '[{"regla": "Hace falta sumario.", "lado": "particular", "decisiva": true, "pagina": 1, "pasaje": "exige sumario previo", "origen": "mayoria", "de_quien": ""}]');
insert into fuente_voces (fuente_tipo, fuente_id, voz_id, origen, estado) values
 ('articulo', 'ley-voces-3', 9201, 'manual', 'validada'), ('referencia', '920001', 9201, 'manual', 'sugerida'), ('referencia', '920001', 9203, 'manual', 'sugerida'),
 ('referencia', '920002', 9201, 'manual', 'sugerida'), ('referencia', '920003', 9201, 'manual', 'sugerida'), ('referencia', '920004', 9201, 'manual', 'sugerida'), ('fallo', 'juris-91', 9201, 'ia', 'sugerida'), ('fallo', 'juris-92', 9201, 'ia', 'sugerida');
insert into guias_materia (materia, titulo, alias, articulos, contenido, estado, voces_fijas, voces_tildadas) values
 ('prueba-voces', 'Guía', '{rama inventada}', '{ley-voces-1,ley-voces-2,ley-voces-3}', 'x', 'vigente', '{9202,9203}', '{9202}');

set role authenticated;
set request.jwt.claim.sub = '0a000000-0000-0000-0000-00000000000a';
insert into clientes (nombre) values ('Cliente') returning id as cli \gset
insert into consultas (cliente_id, titulo, relato) values (:'cli', 'x', 'x') returning id as con \gset
reset role;
insert into problemas (user_id, consulta_id, titulo, hechos, materia) values
 ('0a000000-0000-0000-0000-00000000000a', :'con', 'Baja de los agentes', 'Dispusieron la baja del agente dentro del plazo.', 'Administrativo, rama inventada') returning id as p \gset
set role authenticated;

select array_agg(voz_id || grupo || tildada order by voz_id) = '{9201relatotrue,9202fijatrue,9203fijafalse}' as "del relato por sinónimo; las palabras sueltas, no"
  from voces_del_problema(:'p') where voz_id between 9200 and 9299;
select array_agg(fuente_id order by fuente_id) = '{920001,juris-91,ley-voces-1,ley-voces-2,ley-voces-3}' as "trae lo vinculado y la guía; no lo del Tribunal"
  from fuentes_por_voces(:'p', '{9201,9203}');
select (array_agg(fuente_id))[1:3] = '{ley-voces-3,ley-voces-1,ley-voces-2}' as "vínculo, después texto, al final el resto de la guía"
  from fuentes_por_voces(:'p', '{9201,9203}') where clase = 'Normativa';
select coincidencias = 2 and voces = '{"Cesantía de prueba","Sumario interno"}' as "cuenta las voces en común"
  from fuentes_por_voces(:'p', '{9201,9203}') where fuente_id = '920001';
select resultado = 'particular' and detalle = 'Faltó el sumario.' as "el fallo dice quién ganó y por qué" from fuentes_por_voces(:'p', '{9201}') where fuente_id = 'juris-91';

select guardar_voces_del_problema(:'p', '{9201,9202}');
select guardar_voces_del_problema(:'p', '{9201,9204}');
select array_agg(voz_id) = '{9201}' as "guarda las tildadas, sin las retiradas" from problema_voces where problema_id = :'p';

select marcar_fuente_por_voces(:'p', 'fallo', 'juris-91', 'a_favor');
select marcar_fuente_por_voces(:'p', 'articulo', 'ley-voces-3', 'en_contra');
select marcar_fuente_por_voces(:'p', 'referencia', '920001', 'descartada');
select pasaje = 'exige sumario previo' and pagina = 1 and url like '%#page=1' and posicion = 'a_favor' and decision = 'aceptada' and por_voces
  and por_que = 'Hace falta sumario. Voces en común: Cesantía de prueba.' as "el fallo queda con su pasaje" from problema_fuentes where problema_id = :'p' and fuente_id = 'juris-91';
select fuerza = 'vinculante' and posicion = 'en_contra' and texto = 'Artículo vinculado.' as "la norma queda con su texto" from problema_fuentes where problema_id = :'p' and fuente_id = 'ley-voces-3';
select decision = 'descartada' as "descartada" from problema_fuentes where problema_id = :'p' and fuente_id = '920001';
select marcar_fuente_por_voces(:'p', 'fallo', 'juris-91', 'en_contra');
select posicion = 'en_contra' as "se puede cambiar" from problema_fuentes where problema_id = :'p' and fuente_id = 'juris-91';
reset role;
select count(*) = 1 as "reanalizar la consulta no lo borra" from problemas_con_trabajo(:'con');
set role authenticated;
select marcar_fuente_por_voces(:'p', 'fallo', 'juris-91', null);
select count(*) = 0 as "desmarcada, se va" from problema_fuentes where problema_id = :'p' and fuente_id = 'juris-91';
-- debe fallar: no existe
select marcar_fuente_por_voces(:'p', 'fallo', 'no-existe', 'a_favor');
-- debe fallar: fallo sin controlar
select marcar_fuente_por_voces(:'p', 'fallo', 'juris-92', 'a_favor');
-- debe fallar las dos: material del Tribunal de Cuentas
select marcar_fuente_por_voces(:'p', 'referencia', '920002', 'a_favor');
select marcar_fuente_por_voces(:'p', 'referencia', '920004', 'a_favor');

select crear_problema_sin_ia(:'con', ' Cesantía de prueba ', 'Administrativo', 'Hechos', '') as p2 \gset
select titulo = 'Cesantía de prueba' and sin_ia and pretension is null and tablero_estado is null and orden > 0 as "problema definido a mano" from problemas where id = :'p2';
select count(*) = 1 as "y propone sus voces" from voces_del_problema(:'p2') where voz_id = 9201;
-- debe fallar: sin materia
select crear_problema_sin_ia(:'con', 'x', ' ', null, null);
reset role;
select count(*) = 1 as "reanalizar tampoco lo borra" from problemas_con_trabajo(:'con') x where x = :'p2';
set role authenticated;

set request.jwt.claim.sub = '0b000000-0000-0000-0000-00000000000b';
-- debe fallar: la consulta es de otro estudio
select crear_problema_sin_ia(:'con', 'x', 'Civil', null, null);
-- debe fallar las cuatro: el problema es de otro estudio
select * from voces_del_problema(:'p');
select * from fuentes_por_voces(:'p', '{9201}');
select marcar_fuente_por_voces(:'p', 'articulo', 'ley-voces-1', 'a_favor');
select guardar_voces_del_problema(:'p', '{9201}');
set role anon;
-- debe fallar: hace falta sesión
select * from fuentes_por_voces(:'p', '{9201}');
reset role;
