import assert from 'node:assert/strict';
import { test } from 'node:test';

import { separarPreguntas } from './caso';
import { marcarDecisivas } from '../../supabase/functions/_shared/preguntas';
import { gruposDePreguntas, preguntasDecisivas, preguntasPorContestar } from './clases-preguntas';
import type { RespuestaProblema } from './tipos';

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

const estado = (pendientes: string[], respondidas: { pregunta: string; usada_el: string | null }[] = []) => ({
  pendientes,
  respondidas: respondidas.map((r) => ({ pregunta: r.pregunta, respuesta: { usada_el: r.usada_el } as RespuestaProblema })),
});

test('las decisivas son las que marcó el análisis, hasta que la conclusión las usa', () => {
  const [a, , b] = preguntas.split('\n');
  const marcadas = marcarDecisivas(clases_preguntas, separarPreguntas(preguntas), [
    { pregunta: '¿Cuánto?', decide: ' Si es mucho, conviene acordar. ' },
    { pregunta: b, decide: 'Cambia el convenio.' },
    { pregunta: 'Una que no está', decide: 'Nada.' },
  ]);
  const p = { preguntas, clases_preguntas: marcadas };
  const todas = separarPreguntas(preguntas);
  assert.deepEqual(preguntasDecisivas(p, estado(todas)), [
    { pregunta: '¿Cuánto?', quien: 'cliente', decide: 'Si es mucho, conviene acordar.' },
    { pregunta: b, quien: 'papel', decide: 'Cambia el convenio.' },
  ]);
  // Contestada y sin usar, sigue a la vista; usada, sale y no entra otra en su lugar.
  const resto = todas.filter((q) => q !== b);
  assert.equal(preguntasDecisivas(p, estado(resto, [{ pregunta: b, usada_el: null }])).length, 2);
  assert.deepEqual(preguntasDecisivas(p, estado(resto, [{ pregunta: b, usada_el: '2026-12-30' }])).map((x) => x.pregunta), ['¿Cuánto?']);
  // El análisis siguiente puede no marcar ninguna.
  assert.deepEqual(preguntasDecisivas({ preguntas, clases_preguntas: marcarDecisivas(marcadas, todas, []) }, estado(todas)), []);
  assert.equal(gruposDePreguntas(p).cliente.find((x) => x.pregunta === a)?.clave, false);
});

test('en un análisis anterior se muestran las primeras claves, sin inventar qué cambia', () => {
  const todas = separarPreguntas(preguntas);
  assert.deepEqual(preguntasDecisivas({ preguntas, clases_preguntas }, estado(todas)).map((x) => [x.pregunta, x.decide]), [
    ['¿Le pagaban algo en mano?', null],
    ['¿Cuánto?', null],
  ]);
  assert.deepEqual(preguntasDecisivas({ preguntas, clases_preguntas: [] }, estado(todas)), []);
});

test('en Evaluar se puede contestar todo junto, sin repetir ni perder ninguna', () => {
  const todas = separarPreguntas(preguntas);
  const p = { preguntas, clases_preguntas: marcarDecisivas(clases_preguntas, todas, [{ pregunta: '¿Cuánto?', decide: 'Cambia el paso.' }]) };
  const { decisivas, otras } = preguntasPorContestar(p, estado(todas));
  assert.deepEqual(decisivas.map((x) => x.pregunta), ['¿Cuánto?']);
  assert.deepEqual(otras.map((x) => x.pregunta), todas.filter((q) => q !== '¿Cuánto?'));
  // Actualizada la conclusión no aparecen decisivas nuevas: lo pendiente queda junto.
  const despues = { preguntas, clases_preguntas: marcarDecisivas(p.clases_preguntas, todas, []) };
  const resto = todas.filter((q) => q !== '¿Cuánto?');
  assert.deepEqual(preguntasPorContestar(despues, estado(resto, [{ pregunta: '¿Cuánto?', usada_el: '2026-12-30' }])), {
    decisivas: [],
    otras: otras,
  });
});
