import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  dondeLeer,
  esDelTribunalDeCuentas,
  HOSTS_TRIBUNAL_DE_CUENTAS,
  modoVisor,
  nombreCorto,
  paginaDe,
  seVeAdentro,
  partirPorPasaje,
  pasajeEstaEn,
  sitioDe,
  urlEnPagina,
  urlParaVisor,
} from './citas';

const servidor = readFileSync(new URL('../../supabase/functions/analizar-consulta/index.ts', import.meta.url), 'utf8');

test('cada sitio oficial según lo que permite', () => {
  assert.deepEqual(sitioDe('https://api.ptn.gob.ar/files/280-107.PDF#page=16'), { nombre: 'Procuración del Tesoro', embebible: true, conPagina: true });
  assert.equal(sitioDe('https://sjconsulta.csjn.gov.ar/sjconsulta/documentos/verDocumentoByIdLinksJSP.html?idDocumento=1')?.embebible, true);
  assert.equal(sitioDe('https://sjconsulta.csjn.gov.ar/x')?.conPagina, false);
  assert.deepEqual(sitioDe('https://juris.justierradelfuego.gov.ar/fallo/76508'), { nombre: 'Juris, Tierra del Fuego', embebible: false, conPagina: true });
  // Un sitio no probado se abre aparte.
  assert.equal(sitioDe('https://ejemplo.gob.ar/doc')?.embebible, false);
  assert.equal(sitioDe(null), null);
});

test('en la ficha, el visor solo si el sitio deja mostrarse adentro', () => {
  assert.equal(seVeAdentro('https://www.argentina.gob.ar/normativa/provincial/ley-1620/actualizacion'), false);
  assert.equal(seVeAdentro('https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/638/texact.htm'), false);
  assert.equal(seVeAdentro('https://secretariageneral.tierradelfuego.gob.ar/convenio.pdf'), false);
  assert.equal(seVeAdentro('https://www.legistdf.gob.ar/lp/leyes/Constitucion.pdf'), true);
  assert.equal(seVeAdentro('https://www.legistdf.gob.ar/index.php/constitucion/'), false);
  assert.equal(seVeAdentro('https://api.ptn.gob.ar/files/1.PDF'), true);
  assert.equal(seVeAdentro('https://ejemplo.gob.ar/doc.pdf'), true);
});

test('página del enlace y enlace en la página', () => {
  assert.equal(paginaDe('https://juris.justierradelfuego.gov.ar/fallo/76508#page=4'), 4);
  assert.equal(paginaDe('https://juris.justierradelfuego.gov.ar/fallo/76508'), null);
  assert.equal(urlEnPagina('https://api.ptn.gob.ar/files/280-107.PDF', 16), 'https://api.ptn.gob.ar/files/280-107.PDF#page=16');
  assert.equal(urlEnPagina('https://juris.justierradelfuego.gov.ar/fallo/1#page=2', 9), 'https://juris.justierradelfuego.gov.ar/fallo/1#page=9');
  // La Corte no abre en una página elegida.
  assert.equal(urlEnPagina('https://sjconsulta.csjn.gov.ar/doc?id=1', 3), 'https://sjconsulta.csjn.gov.ar/doc?id=1');
});

test('el Tribunal de Cuentas queda fuera, con la misma regla que el servidor', () => {
  assert.ok(esDelTribunalDeCuentas('https://www1.tcptdf.gob.ar/algo'));
  assert.ok(esDelTribunalDeCuentas('https://www.tcptdf.gob.ar/'));
  assert.ok(esDelTribunalDeCuentas('https://tcptdf-my.sharepoint.com/x'));
  assert.ok(esDelTribunalDeCuentas('https://tcptdf.sharepoint.com/sites/x'));
  assert.ok(!esDelTribunalDeCuentas('https://api.ptn.gob.ar/files/1.PDF'));
  assert.ok(!esDelTribunalDeCuentas(null));
  assert.ok(servidor.includes(`const HOSTS_TRIBUNAL_DE_CUENTAS = ${HOSTS_TRIBUNAL_DE_CUENTAS.toString()};`));
});

test('modo del visor', () => {
  const base = { texto: null, regla: null, origen: 'web' as const, pagina: null };
  assert.equal(modoVisor({ ...base, url: 'https://api.ptn.gob.ar/files/1.PDF#page=3' }, true).tipo, 'embebido');
  assert.equal(modoVisor({ ...base, url: 'https://juris.justierradelfuego.gov.ar/fallo/1#page=3' }, true).tipo, 'externo');
  // Con texto oficial en la base y un sitio que no deja embeberse, se muestra el texto.
  assert.deepEqual(modoVisor({ ...base, origen: 'ccyc', texto: 'Texto del artículo', url: 'https://www.saij.gob.ar/x' }, true), { tipo: 'texto', texto: 'Texto del artículo' });
  assert.equal(modoVisor({ ...base, url: null }, true).tipo, 'sin_documento');
  const m = modoVisor({ ...base, url: 'https://api.ptn.gob.ar/files/1.PDF', pagina: 7 }, true);
  assert.equal(m.tipo === 'embebido' && m.url, 'https://api.ptn.gob.ar/files/1.PDF#page=7');
});

test('el pasaje tiene que estar copiado del texto real', () => {
  const texto = 'La omisión o el error en que se pudiere incurrir al efectuar tal indicación,\n no perjudicará al interesado.';
  assert.ok(pasajeEstaEn('no perjudicará al interesado', [null, texto]));
  assert.ok(pasajeEstaEn('al efectuar tal indicación, no perjudicará', [texto]));
  assert.ok(!pasajeEstaEn('perjudicará siempre al interesado', [texto]));
  assert.ok(!pasajeEstaEn('corto', [texto]));
  assert.ok(!pasajeEstaEn('', [texto]));
});

test('marca el pasaje dentro del texto', () => {
  const texto = 'Artículo 1. Primero.  La parte  actora debe probar\nlos hechos. Fin.';
  const t = partirPorPasaje(texto, 'la parte actora debe probar los hechos');
  assert.deepEqual(t, [
    { texto: 'Artículo 1. Primero.  ', marcado: false },
    { texto: 'La parte  actora debe probar\nlos hechos', marcado: true },
    { texto: '. Fin.', marcado: false },
  ]);
  assert.deepEqual(partirPorPasaje(texto, 'otra cosa que no está en el texto'), [{ texto, marcado: false }]);
  assert.deepEqual(partirPorPasaje(texto, null), [{ texto, marcado: false }]);
});

test('dónde leer', () => {
  assert.equal(dondeLeer({ url: 'https://juris.justierradelfuego.gov.ar/fallo/1#page=8', pagina: null, organo: 'STJ' }), 'STJ · p. 8');
  assert.equal(dondeLeer({ url: 'https://api.ptn.gob.ar/files/1.PDF', pagina: 16, organo: null }), 'Procuración del Tesoro · p. 16');
});

test('nombre corto de las normas', () => {
  assert.deepEqual(nombreCorto('Ley provincial N.º 141 — Procedimiento Administrativo, art. 26'), {
    corto: 'Ley 141, art. 26',
    resto: 'Procedimiento Administrativo',
  });
  const dictamen = 'Dictámenes 330:288 — Instituto Nacional de Tecnología Agropecuaria';
  assert.deepEqual(nombreCorto(dictamen), { corto: dictamen, resto: null });
});

test('el visor abre el PDF ajustado al ancho y conserva la página', () => {
  assert.equal(urlParaVisor('https://x.gob.ar/1.PDF#page=7'), 'https://x.gob.ar/1.PDF#page=7&navpanes=0&view=FitH');
  assert.equal(urlParaVisor('https://x.gob.ar/1.pdf'), 'https://x.gob.ar/1.pdf#navpanes=0&view=FitH');
  assert.equal(urlParaVisor('https://x.gob.ar/ver?id=1'), 'https://x.gob.ar/ver?id=1');
});

test('un guion de corte de palabra escondido no impide encontrar ni marcar el pasaje', () => {
  const texto = 'Los hechos contro\u00ADvertidos se resuelven a favor de la deman\u00ADdada en este punto.';
  assert.ok(pasajeEstaEn('hechos controvertidos se resuelven', [texto]));
  assert.deepEqual(partirPorPasaje(texto, 'controvertidos se resuelven a favor').filter((x) => x.marcado).map((x) => x.texto), ['contro\u00ADvertidos se resuelven a favor']);
});
