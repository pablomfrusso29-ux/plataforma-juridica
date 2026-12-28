import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contarEnTema, enlacePdf, nombreDeTema, rutaDeTema, subtemas, type TemaDoctrina } from './temasDoctrina';

const temas: TemaDoctrina[] = ['1', '1.1', '1.1.2', '1.10', '10', 'P', 'P.1'].map((codigo) => ({ codigo, titulo: `t${codigo}`, pagina: 1, notas: [] }));
const codigos = (l: TemaDoctrina[]) => l.map((t) => t.codigo);

test('los subtemas son solo los del nivel siguiente', () => {
  assert.deepEqual(codigos(subtemas(temas, null)), ['1', '10', 'P']);
  assert.deepEqual(codigos(subtemas(temas, '1')), ['1.1', '1.10']);
  assert.deepEqual(codigos(subtemas(temas, '1.1.2')), []);
});

test('la ruta va del más general al elegido', () => {
  assert.deepEqual(codigos(rutaDeTema(temas, '1.1.2')), ['1', '1.1', '1.1.2']);
  assert.deepEqual(rutaDeTema(temas, null), []);
});

test('cuenta los subtemas sin mezclar 1.1 con 1.10', () => {
  const n = new Map([['1', 1], ['1.1', 2], ['1.1.2', 4], ['1.10', 8], ['10', 16]]);
  assert.equal(contarEnTema(n, '1.1'), 6);
  assert.equal(contarEnTema(n, '1'), 15);
  assert.equal(contarEnTema(n, null), 31);
});

test('progresividad no muestra número', () => {
  assert.equal(nombreDeTema(temas[1]), '1.1 t1.1');
  assert.equal(nombreDeTema(temas[6]), 'tP.1');
});

test('el PDF sale solo de los enlaces a la ficha de un fallo', () => {
  const sitio = 'https://sjconsulta.csjn.gov.ar/sjconsulta';
  assert.equal(
    enlacePdf(`${sitio}/documentos/verDocumentoByIdLinksJSP.html?idDocumento=7358631`),
    `${sitio}/documentos/verDocumentoById.html?idDocumento=7358631`,
  );
  assert.equal(enlacePdf(`${sitio}/documentos/verUnicoDocumentoLink.html?idAnalisis=583894`), null);
  assert.equal(enlacePdf(`${sitio}/documentos/verDocumentoSumario.html?idDocumentoSumario=11611`), null);
  assert.equal(enlacePdf(`${sitio}/consultaSumarios/buscarSumariosFallo.html?idSumario=9525`), null);
});
