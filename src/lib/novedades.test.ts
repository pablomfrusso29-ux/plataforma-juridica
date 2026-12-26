import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  cambiosDe,
  compararSaij,
  fechaISO,
  idInfoleg,
  leerFallosCaba,
  leerLey,
  leerListado,
  leerOpc,
  leerSaij,
  leyesQueCambia,
  paginaProvincial,
  type EnCatalogo,
} from '../../supabase/functions/buscar-novedades/lectores';
import { agrupar, fraseEstado, FUENTES, ultimaBusqueda, type Novedad } from './novedadesTextos';

const CABEZA =
  'provincia_nombre,tipo_norma,numero_norma,estado_vigencia,fecha,fecha_publicacion,nombre_norma,titulo_resumido,titulo_sumario,informacion_digesto,texto_actualizado,provincia_id\n';
const fila = (n: number, titulo = `Ley de prueba ${n}`, estado = 'Derogada') =>
  `Tierra del Fuego,Ley,${n},"${estado}",2026-11-17,2026-11-20,LEY ${n},"${titulo}",x,,www.saij.gob.ar/LPV${String(n).padStart(7, '0')},94\n`;
const relleno = Array.from({ length: 1500 }, (_, i) => fila(i + 1)).join('');

test('SAIJ: lee solo Tierra del Fuego, con comillas, comas y saltos de línea', () => {
  const csv = `\ufeff${CABEZA}Chubut,Ley,1,"Vigente",2026-01-01,2026-01-02,LEY 1,"cita ""Tierra del Fuego"", y sigue",x,,www.saij.gob.ar/LPU0000001,26\n${relleno}${fila(1600, 'Título con ""comillas"",\ny coma', 'Vigente, de alcance general')}`;
  const filas = leerSaij(csv);
  assert.equal(filas.length, 1501);
  const ultima = filas.at(-1)!;
  assert.equal(ultima.titulo, 'Título con "comillas", y coma');
  assert.equal(ultima.estado, 'Vigente, de alcance general');
  assert.equal(ultima.publicacion, '2026-11-20');
});

test('SAIJ: no acepta una base cortada o con otras columnas', () => {
  assert.throws(() => leerSaij(CABEZA + fila(1)), /incompleta/);
  assert.throws(() => leerSaij('otra,cosa\n1,2\n'), /columnas/);
});

test('la dirección de argentina.gob.ar es la misma que ya usa la base', () => {
  assert.equal(
    paginaProvincial('LPV0002135', '1639'),
    'https://www.argentina.gob.ar/normativa/provincial/ley-1639-123456789-0abc-defg-531-2000vvorpyel/actualizacion',
  );
});

test('comparar con el índice: ley nueva, ley que cambia otra y cambio de estado', () => {
  const filas = leerSaij(CABEZA + relleno + fila(1601, 'Modificación de la ley provincial 7 de prueba', 'Vigente, de alcance general'));
  const catalogo: EnCatalogo[] = filas
    .filter((f) => f.numero !== 1601)
    .map((f) => ({ saij_id: f.saij_id, numero: f.numero, territorial: false, estado: f.numero === 9 ? 'Vigente, de alcance general' : f.estado, norma_id: `ley-tdf-${f.numero}` }));
  const h = compararSaij(filas, catalogo);
  assert.deepEqual(h.map((x) => x.clase).sort(), ['estado_tdf', 'ley_tdf']);
  const nueva = h.find((x) => x.clase === 'ley_tdf')!;
  assert.deepEqual(nueva.datos.afecta, ['ley-tdf-7']);
  assert.match(nueva.detalle!, /la Ley 7, que ya tenés/);
  assert.equal(h.find((x) => x.clase === 'estado_tdf')!.norma_id, 'ley-tdf-9');
});

test('las leyes nacionales citadas no se confunden con provinciales', () => {
  assert.deepEqual(leyesQueCambia('Modificación de la ley provincial 1.015 y de la Ley Nº 141'), [1015, 141]);
  assert.deepEqual(leyesQueCambia('Adhesión a la Ley Nacional 27.797'), []);
  assert.deepEqual(leyesQueCambia('Modificación de la adhesión a la Ley Nacional 1420'), []);
});

const pagina = (...p: string[]) => `<article class="m-t-2"><p>Ley de prueba</p><p>LEY 1</p>${p.join('')}</article>`;
const art = (t: string) => `<p class='texto-articulo'>${t}</p>`;

test('texto de una ley: artículos, incisos y capítulos', () => {
  const { articulos, conAnexo } = leerLey(
    pagina(
      "<strong><p class='titulo-particion'>CAPÍTULO I Objeto</p></strong>",
      art('Artículo 1°.- Objeto. Uno.'),
      art('a) primero;'),
      "<strong><p class='titulo-particion'>CAPÍTULO II Otro</p></strong>",
      art('Artículo 2°.- Sustitúyese el artículo 9° por el siguiente:'),
      art('“Artículo 9°.- Texto nuevo”.'),
      art('Artículo 3°.- De forma.'),
      "<p class='titulo-anexo'>ANEXO I</p>",
      art('Artículo 1°.- Del convenio.'),
    ),
  );
  assert.equal(conAnexo, true);
  assert.deepEqual(articulos.map((a) => a.numero), ['1', '2', '3']);
  assert.equal(articulos[0].texto, 'Objeto. Uno.\na) primero;');
  assert.equal(articulos[1].ubicacion, 'CAPÍTULO II Otro');
  assert.match(articulos[1].texto, /“Artículo 9°/);
});

test('texto de una ley: ante la duda, no la carga', () => {
  assert.throws(() => leerLey(pagina(art('Artículo 1°.- Uno.'), art('Artículo 3°.- Tres.'))), /después del artículo 1 viene el 3/);
  assert.throws(() => leerLey(pagina(art('Artículo 1°.- Uno.'), art('Artículo 2°.- Dos.'), art('Artículo 2°.- Otro.'))), /dos veces/);
  assert.throws(() => leerLey(pagina(art('Artículo 1°.- Uno.'), art('Artículo 1 bis.- Otro.'))), /no se reconoce/);
  assert.throws(() => leerLey('<html>Error</html>'), /no trae el texto/);
});

const filaInfoleg = (id: number, nombre: string, fecha: string) =>
  `<tr><td><a href="/infolegInternet/verNorma.do;jsessionid=AB12?id=${id}">${nombre}</a> ORGANISMO DE PRUEBA<br/></td><td> ${fecha} </td><td><b>TEMA</b><br/> MODIFICACI&Oacute;N </td></tr>`;

test('Infoleg: solo los cambios publicados desde la fecha de carga', () => {
  const filas = leerListado(`<table>${filaInfoleg(1, 'Ley&nbsp; 100', '30-nov-2026')}${filaInfoleg(2, 'Decreto&nbsp; 5/2026', '21-dic-2026')}</table>`);
  assert.equal(filas.length, 2);
  const cambios = cambiosDe({ id: 'ley-nac-x', infoleg: '638', titulo: 'Ley X' }, filas, '2026-12-01');
  assert.equal(cambios.length, 1);
  assert.equal(cambios[0].clave, 'infoleg:638:2');
  assert.equal(cambios[0].fecha, '2026-12-21');
  assert.match(cambios[0].detalle!, /^Decreto 5\/2026 modifica o complementa esta norma: TEMA\. MODIFICACIÓN$/);
});

test('Infoleg: el identificador sale del enlace de la norma cargada', () => {
  assert.equal(idInfoleg('https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/638/texact.htm'), '638');
  assert.equal(idInfoleg('https://www.argentina.gob.ar/normativa/nacional/ley-13944-129755/actualizacion'), '129755');
  assert.equal(idInfoleg('https://www.argentina.gob.ar/normativa/provincial/ley-1639-123456789-0abc-defg-531-2000vvorpyel/actualizacion'), null);
  assert.equal(idInfoleg(null), null);
});

test('O.P.C.: deja afuera las adjudicaciones y lo que ya está cargado', () => {
  const medio = (id: number, archivo: string) => ({ id, date: '2026-12-10T10:00:00', source_url: `https://compras.tierradelfuego.gob.ar/${archivo}` });
  const h = leerOpc(
    [
      medio(1, 'resolucion-opc-n-18-21-pliego-unico.pdf'),
      medio(2, 'reso-opc288-2026-expte-1-2026-adjudicacion-contrato.pdf'),
      medio(3, 'resolucion-opc-n-24-2027-excepciones.pdf'),
      medio(4, 'resolucion-opc-n-024-27-excepciones_compressed.pdf'),
    ],
    ['18-21'],
  );
  assert.deepEqual(h.map((x) => x.titulo), ['Resolución O.P.C. 24/27']);
});

test('CABA: fallo con su enlace oficial, y aviso si el buscador cambió', () => {
  const td = (t: string) => `<td valign="top" class="resultadoFilaImpar">${t}</td>`;
  const html = `Se encontraron <span style="color: #f00;">1</span><table><tr>${td('<b>123</b>')}${td('<b>ACTORA c/ DEMANDADA s/ despido</b>')}${td('SAL')}${td('23/12/2026')}${td(`<a onClick="downloadPDF('EJE', '123', '1', '456', '2020')"></a>`)}</tr></table>`;
  const { total, fallos } = leerFallosCaba(html);
  assert.equal(total, 1);
  assert.equal(fallos[0].clave, 'caba:123-1-456');
  assert.equal(fallos[0].fecha, '2026-12-23');
  assert.match(fallos[0].detalle!, /Laboral/);
  assert.match(fallos[0].url, /expediente=123&anio=2020&incidente=1&movimiento=456$/);
  assert.throws(() => leerFallosCaba('<html>mantenimiento</html>'), /no respondió como siempre/);
});

test('fechas de los sitios', () => {
  assert.equal(fechaISO('01-dic-2026'), '2026-12-01');
  assert.equal(fechaISO('3/2/2027'), '2027-02-03');
  assert.equal(fechaISO('sin fecha'), null);
});

test('la pantalla muestra primero lo que desactualiza algo ya cargado', () => {
  const n = (id: number, clase: Novedad['clase']): Novedad => ({ id, clase, titulo: '', detalle: null, fecha: null, url: '', norma_id: null, estado: 'nueva', resultado: null });
  assert.deepEqual(agrupar([n(1, 'fallo'), n(2, 'ley_tdf'), n(3, 'cambio_nacional')]).map((g) => g.filas[0].id), [3, 2, 1]);
});

test('la frase de estado cuenta desde la fuente más atrasada', () => {
  const f = (fuente: string, revisada_el: string | null) => ({ fuente, revisada_el, resultado: null, error: null });
  const todas = FUENTES.map((x, i) => f(x.fuente, `2026-12-2${i}T10:00:00Z`));
  assert.equal(ultimaBusqueda(todas), '2026-12-20T10:00:00Z');
  assert.equal(ultimaBusqueda(todas.slice(1)), null);
  assert.equal(fraseEstado(4, 3), '4 novedades para revisar · última búsqueda: hace 3 días');
  assert.equal(fraseEstado(0, 0), 'Nada para revisar · última búsqueda: hoy');
  assert.equal(fraseEstado(0, null), 'Todavía no se buscó en todos los sitios');
});
