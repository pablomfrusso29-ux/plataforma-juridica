import assert from 'node:assert/strict';
import { test } from 'node:test';

import { comoDecirHijos, conPuntos, enFrase, hablaDePlata, lugarDeLaPregunta, pantallaActual, pantallasDelCamino, pasoDelEscrito, preguntaLoQueGana, preguntasDelCamino, type Situacion } from './camino-corto';

const base: Situacion = { hayProblemas: true, confirmado: true, gana: { hecha: false }, gasta: { hecha: false }, preguntas: [], listo: false, montos: { hecha: false, sinAnalisis: true }, hayEscritos: false };
const ids = (s: Partial<Situacion>) => pantallasDelCamino({ ...base, ...s }).map((x) => x.id);
const ahora = (s: Partial<Situacion>, elegida: string | null = null) => pantallaActual(pantallasDelCamino({ ...base, ...s }), elegida).id;
const hechas = { gana: { hecha: true }, gasta: { hecha: true }, montos: { hecha: true, sinAnalisis: true } };

test('va de a una pantalla, en orden', () => {
  assert.equal(ahora({ hayProblemas: false }), 'relato');
  assert.equal(ahora({ confirmado: false }), 'entendi');
  assert.deepEqual(ids({ confirmado: false }), ['relato', 'entendi']);
  assert.equal(ahora({}), 'gana');
  assert.equal(ahora({ gana: { hecha: true } }), 'gasta');
  assert.equal(ahora({ ...hechas, montos: { hecha: false, sinAnalisis: true } }), 'montos');
  assert.equal(ahora(hechas), 'analizando');
  assert.equal(ahora({ ...hechas, listo: true }), 'plan');
  assert.equal(ahora({ listo: true, hayEscritos: true }), 'listo');
});

test('sin plata de por medio no pregunta plata, y la liquidación espera al análisis', () => {
  const sin = { gana: null, gasta: null, montos: { hecha: false, sinAnalisis: false } };
  assert.equal(ahora(sin), 'analizando');
  assert.equal(ahora({ ...sin, listo: true }), 'montos');
  assert.equal(ahora({ ...sin, montos: null, listo: true }), 'plan');
});

test('se puede volver a cualquiera; una que no está no traba', () => {
  assert.equal(ahora({ ...hechas, listo: true }, 'gana'), 'gana');
  assert.equal(ahora({ ...hechas, listo: true }, 'otra'), 'plan');
  const x = pantallasDelCamino({ ...base, preguntas: [{ pregunta: 'a', hecha: false }] });
  assert.equal(lugarDeLaPregunta(x, 'gasta'), 'Pregunta 2 de 3');
  assert.equal(lugarDeLaPregunta(x, 'plan'), null);
});

test('lo que se pregunta con un número no se repite', () => {
  assert.ok(preguntaLoQueGana('¿Cuánto gana por mes el papá?', 'Martín Sosa'));
  assert.ok(preguntaLoQueGana('¿Cuánto cobra Martín?', 'Martín Sosa'));
  assert.ok(!preguntaLoQueGana('¿Cuánto gana Julia por mes?', 'Martín Sosa'));
  assert.ok(!preguntaLoQueGana('¿Cuánto gana Martín y de qué trabaja?', 'Martín Sosa'));
  const p = { preguntas: '¿Cuánto gana por mes el papá?\n¿La casa es alquilada?\n¿Hubo violencia?\n¿Firmaron algo?\n¿Hay testigos?', clases_preguntas: [], contraparte: 'Martín Sosa' };
  const todas = p.preguntas.split('\n');
  const estado = { pendientes: todas, respondidas: [] };
  assert.deepEqual(preguntasDelCamino(p, estado, [], true).map((x) => x.pregunta), todas.slice(1, 4));
  assert.equal(preguntasDelCamino(p, estado, [], false)[0].pregunta, todas[0]);
  // Las vistas quedan y no se suman más que el máximo.
  assert.deepEqual(preguntasDelCamino(p, { ...estado, pendientes: [todas[0], todas[4], todas[2]] }, [todas[1], todas[3]], true), [
    { pregunta: todas[1], hecha: true },
    { pregunta: todas[3], hecha: true },
    { pregunta: todas[2], hecha: false },
  ]);
});

test('plata', () => {
  assert.equal(conPuntos('8000000'), '8.000.000');
  assert.equal(conPuntos('$ 007'), '7');
  assert.equal(conPuntos(''), '');
  assert.ok(hablaDePlata('Martín gana unos 2 millones por mes.'));
  assert.ok(hablaDePlata('Gasta 450.000 en el hijo'));
  assert.ok(!hablaDePlata('Tienen un hijo de 6 años. No sabe cuánto gana.'));
});

test('nombra a los hijos como los nombra el caso', () => {
  assert.equal(comoDecirHijos({ titulo: 'Alimentos para el hijo', hechos: 'Tienen un hijo de 6.' }), 'el hijo');
  assert.equal(comoDecirHijos({ titulo: 'Alimentos', hechos: 'Tienen una hija.' }), 'la hija');
  assert.equal(comoDecirHijos({ titulo: 'Alimentos', hechos: 'Tienen dos hijos.' }), 'los hijos');
  assert.equal(comoDecirHijos({ titulo: 'Alimentos', hechos: 'Un hijo y una hija.' }), 'los hijos');
  assert.equal(comoDecirHijos(null), 'los hijos');
  assert.equal(enFrase(['Compensación económica', 'Uso de la vivienda', 'Reembolso']), 'Compensación económica, uso de la vivienda y reembolso');
  assert.equal(enFrase(['Alimentos']), 'Alimentos');
});

test('con los escritos hechos dice una sola cosa por vez, y bajar queda para el final', () => {
  const s = { ajustando: false, porDecidir: 0, faltan: [] as string[], porAjustar: 0 };
  const nada = { directo: false, sinDato: [] as string[], sinAjustar: false };
  assert.equal(pasoDelEscrito({ ...s, faltan: ['DNI'], porAjustar: 2 }, nada), 'completar');
  // Lo que dijo que no tiene no se vuelve a pedir, pero una pregunta nueva sí.
  assert.equal(pasoDelEscrito({ ...s, faltan: ['DNI'], porAjustar: 2 }, { ...nada, sinDato: ['DNI'] }), 'ajustar');
  assert.equal(pasoDelEscrito({ ...s, faltan: ['DNI', 'edad'] }, { ...nada, sinDato: ['DNI'] }), 'completar');
  assert.equal(pasoDelEscrito({ ...s, ajustando: true, faltan: ['DNI'] }, nada), 'ajustando');
  assert.equal(pasoDelEscrito({ ...s, porDecidir: 3, faltan: ['DNI'] }, nada), 'decidir');
  assert.equal(pasoDelEscrito({ ...s, porAjustar: 1 }, { ...nada, sinAjustar: true }), 'bajar');
  assert.equal(pasoDelEscrito(s, nada), 'bajar');
  assert.equal(pasoDelEscrito({ ...s, porDecidir: 3, faltan: ['DNI'] }, { ...nada, directo: true }), 'bajar');
});

test('al volver a entrar no se hacen otras tres preguntas', () => {
  const todas = ['¿Uno?', '¿Dos?', '¿Tres?', '¿Cuatro?', '¿Cinco?'];
  const p = { preguntas: todas.join('\n'), clases_preguntas: [], contraparte: null };
  const estado = (n: number) => ({ pendientes: todas.slice(n), respondidas: todas.slice(0, n).map((pregunta) => ({ pregunta, respuesta: null })) });
  assert.equal(preguntasDelCamino(p, estado(2), [], false).length, 1);
  assert.equal(preguntasDelCamino(p, estado(3), [], false).length, 0);
});
