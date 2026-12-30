import assert from 'node:assert/strict';
import { test } from 'node:test';

import { separarPreguntas } from './caso';
import { gruposDePreguntas } from './clases-preguntas';

// Datos inventados.
const preguntas = [
  '¿Quién le daba las órdenes?',
  '¿Le pagaban algo en mano? ¿Cuánto?',
  '¿Qué categoría figura en los recibos?',
  'Controlar si la copia del traslado está completa.',
  '¿Avisó por escrito que terminaba el contrato?',
].join('\n');

const clases_preguntas = [
  { pregunta: '¿Quién le daba las órdenes?', quien: 'cliente' as const, clave: false },
  { pregunta: '¿Le pagaban algo en mano? ¿Cuánto?', quien: 'cliente' as const, clave: true },
  { pregunta: '¿Qué categoría figura en los recibos?', quien: 'papel' as const, clave: false },
  { pregunta: 'Controlar si la copia del traslado está completa.', quien: 'abogado' as const, clave: false },
];

test('separa en tres grupos, con lo clave arriba y sin perder ninguna', () => {
  const g = gruposDePreguntas({ preguntas, clases_preguntas });
  assert.deepEqual(g.cliente, [
    { pregunta: '¿Le pagaban algo en mano?', clave: true },
    { pregunta: '¿Cuánto?', clave: true },
    { pregunta: '¿Quién le daba las órdenes?', clave: false },
    // Sin clase: queda a la vista con las del cliente.
    { pregunta: '¿Avisó por escrito que terminaba el contrato?', clave: false },
  ]);
  assert.deepEqual(g.papel.map((x) => x.pregunta), ['¿Qué categoría figura en los recibos?']);
  assert.deepEqual(g.abogado.map((x) => x.pregunta), ['Controlar si la copia del traslado está completa.']);
  const todas = Object.values(g).flat().map((x) => x.pregunta);
  assert.deepEqual(todas.sort(), separarPreguntas(preguntas).sort());
});

test('un caso anterior, sin clases, se ve como antes', () => {
  for (const c of [undefined, []]) {
    const g = gruposDePreguntas({ preguntas, clases_preguntas: c });
    assert.deepEqual(g.cliente.map((x) => x.pregunta), separarPreguntas(preguntas));
    assert.equal(g.papel.length + g.abogado.length, 0);
  }
});
