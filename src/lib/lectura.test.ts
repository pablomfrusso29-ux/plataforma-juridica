import assert from 'node:assert/strict';
import { test } from 'node:test';

import { avisoDeLectura, documentosParaRedactar, paginasIlegibles } from '../../supabase/functions/_shared/lectura';

const pagina = (n: number, t: string) => `[Página ${n}]\n${t}`;
const doc = (x: object) => ({ nombre: 'Demanda.pdf', estado: 'listo', error: null, paginas_total: 3, sin_leer: [], texto: [1, 2, 3].map((n) => pagina(n, 'Texto.')).join('\n\n'), ...x });

test('un documento leído entero no lleva aviso', () => {
  assert.equal(avisoDeLectura(doc({})), null);
  const r = documentosParaRedactar([doc({})]);
  assert.deepEqual(r.avisos, []);
  assert.ok(!r.bloques[0].includes('leido_en_parte'));
});

test('dice qué páginas no se leyeron y cuáles tienen partes ilegibles', () => {
  assert.equal(avisoDeLectura(doc({ sin_leer: [2], ilegibles: [1, 3] })), 'No se pudo leer la página 2 de Demanda.pdf. Hay partes ilegibles en las páginas 1 y 3 de Demanda.pdf.');
  assert.equal(avisoDeLectura(doc({ nombre: 'Foto.jpg', paginas_total: 1, ilegibles: [1] })), 'Hay partes ilegibles en Foto.jpg.');
});

test('un documento que no se leyó se nombra, con el motivo', () => {
  assert.equal(avisoDeLectura(doc({ estado: 'error', error: 'El PDF tiene contraseña.' })), 'No se leyó Demanda.pdf. El PDF tiene contraseña.');
  assert.equal(avisoDeLectura(doc({ estado: 'pendiente' })), 'Todavía no se leyó Demanda.pdf.');
  const r = documentosParaRedactar([doc({ estado: 'error', error: 'El PDF tiene contraseña.', texto: null })]);
  assert.match(r.bloques[0], /no supongas qué dice/);
  assert.match(r.avisos[0], /se redactó sin ese documento/);
});

test('ubica lo ilegible por la marca de cada página', () => {
  assert.deepEqual(paginasIlegibles([pagina(1, 'Bien.'), '[Página 2: no se pudo leer]', pagina(3, 'Firma [ilegible]'), pagina(12, '[ilegible] y [ilegible]')].join('\n\n')), [3, 12]);
  assert.deepEqual(paginasIlegibles('Sello [ilegible]'), [1]);
  assert.deepEqual(paginasIlegibles(null), []);
});

test('lo que no entra en el pedido se avisa con la página donde se cortó', () => {
  const largo = doc({ texto: [1, 2, 3].map((n) => pagina(n, 'a'.repeat(100))).join('\n\n') });
  const r = documentosParaRedactar([largo, doc({ nombre: 'Anexo.pdf' })], { documento: 150, total: 150 });
  assert.match(r.avisos[0], /Demanda\.pdf se leyó hasta la página 2 de 3/);
  assert.match(r.bloques[0], /leido_en_parte=/);
  assert.match(r.avisos[1], /Anexo\.pdf no entró/);
});

test('unos puntos suspensivos al final no son un corte', () => {
  assert.deepEqual(documentosParaRedactar([doc({ texto: 'Continuará…' })]).avisos, []);
});
