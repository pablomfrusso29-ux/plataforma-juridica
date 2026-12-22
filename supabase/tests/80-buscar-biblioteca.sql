-- Prueba de biblioteca_fuentes y buscar_biblioteca. Correr después de aplicar
-- las migraciones de la biblioteca, voces, 20261226010000_biblioteca_fuentes.sql,
-- 20261231000000_fallos_tdf.sql y 20270101000000_biblioteca_fallos_tdf.sql.
-- Datos inventados. Las líneas marcadas "debe fallar" tienen que dar error.
\set ON_ERROR_STOP 0

insert into biblioteca_normas (id, tipo, titulo, ambito, sancion, url, orden) values
  ('ley-prueba', 'Ley', 'Ley provincial de prueba — Contrataciones', 'Tierra del Fuego', '10/10/2015', 'https://normas.ejemplo/ley.pdf', 1),
  ('cn-prueba', 'Constitución', 'Constitución de la Nación Argentina (prueba)', 'Nacional', null, null, 0);
insert into biblioteca_articulos (id, norma_id, orden, numero, epigrafe, texto_vigente) values
  ('lp-3', 'ley-prueba', 3, '3', 'Contratación directa', 'Podrá contratarse en forma directa cuando medien razones de urgencia.'),
  ('cn-1', 'cn-prueba', 1, '1', null, 'La Nación Argentina adopta para su gobierno la forma representativa republicana federal.');
insert into biblioteca_referencias (id, norma_id, categoria, titulo, texto, url, enlace_interno, requiere_revision, fecha) values
  (910001, 'ley-prueba', 'Dictamen PTN', 'Dictámenes 1:1 — Organismo de prueba', 'CONTRATACIÓN DIRECTA. La urgencia debe acreditarse.', 'https://dictamenes.ejemplo/1.pdf', false, false, '2001-03-30'),
  (910002, 'ley-prueba', 'Jurisprudencia Local', 'STJ "ACTORA C/ PROVINCIA S/ COBRO"', 'Cobro de servicios sin contrato.', 'https://fallos.ejemplo/2.pdf', false, false, '2024-05-01'),
  (910003, 'ley-prueba', 'Jurisprudencia Local', 'STJ "OTRA ACTORA C/ MUNICIPIO"', 'Resumen pendiente de revisión.', null, false, true, '2023-01-01'),
  (910004, null, 'Doctrina', 'Autora de prueba, «Contratos públicos»', 'La adjudicación directa es excepcional.', '["https://revista.ejemplo/a.pdf"]', false, false, null),
  (910005, null, 'Oficina Nacional De Contrataciones', 'Dictamen ONC de prueba', 'Compulsa abreviada.', null, true, false, '2010-01-01');
insert into voces (id, codigo, nombre, materia, sinonimos) values
  (995001, 'PRB.001', 'Contratación directa', 'Contrataciones públicas', '{"adjudicación directa"}');
insert into fuente_voces (fuente_tipo, fuente_id, voz_id, origen, estado) values
  ('referencia', '910002', 995001, 'automatica', 'sugerida');
insert into fallos_tdf (url, estado, tribunal, fecha, caratula, numero, sumario, voz_ids) values
  ('https://www.justierradelfuego.gov.ar/prueba-1.pdf', 'indexado', 'Superior Tribunal de Justicia', '2025-09-01', 'PRESTADORA C/ PROVINCIA S/ COBRO', 'Expte. 1/25', 'Se rechaza el cobro de servicios prestados sin contrato.', '{995001}'),
  ('https://www.justierradelfuego.gov.ar/prueba-2.pdf', 'pendiente', null, null, 'PENDIENTE DE INDEXAR', null, null, '{995001}');

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set request.jwt.claims = '{"app_metadata": {}}';

\echo '-- clases y enlaces de la vista (sin la referencia en revisión; la ONC sin enlace)'
select tipo, fuente_id, subtipo, clase, enlace_publico, url, jerarquia from biblioteca_fuentes
 where fuente_id in ('ley-prueba', 'cn-prueba', 'lp-3', 'cn-1', '910001', '910002', '910003', '910004', '910005') order by clase, fuente_id;

\echo '-- sin tildes: «contratacion directa» trae el artículo, el dictamen, el fallo (por su voz), la doctrina (por el sinónimo) y artículos del CCyC si están cargados'
select clase, tipo, fuente_id, round(rank::numeric, 2) as rank
  from buscar_biblioteca('contratacion directa') order by clase, rank desc;

\echo '-- con un error de tipeo en el título igual encuentra el dictamen'
select clase, fuente_id from buscar_biblioteca('Organsmo de prueba') where tipo = 'referencia';

\echo '-- solo por voz, filtrando clases'
select clase, fuente_id from buscar_biblioteca(null, array['Fallos'], array[995001]);

\echo '-- fallos del índice propio: el indexado aparece por su voz y por texto (sin tildes); el pendiente no'
select tipo, titulo, enlace_publico from buscar_biblioteca(null, array['Fallos'], array[995001]) where tipo = 'fallo_tdf';
select tipo, titulo from buscar_biblioteca('servicios prestados sin contrato') where tipo = 'fallo_tdf';

\echo '-- límite por clase'
select clase, count(*) from buscar_biblioteca('ley', null, null, 1) group by clase order by clase;

reset role;
\echo '-- debe fallar: sin sesión no se busca'
set role anon;
select count(*) from buscar_biblioteca('contratacion');
reset role;

delete from fallos_tdf where url like 'https://www.justierradelfuego.gov.ar/prueba-%';
delete from fuente_voces where voz_id = 995001;
delete from voces where id = 995001;
delete from biblioteca_referencias where id between 910001 and 910005;
delete from biblioteca_articulos where id in ('lp-3', 'cn-1');
delete from biblioteca_normas where id in ('ley-prueba', 'cn-prueba');
