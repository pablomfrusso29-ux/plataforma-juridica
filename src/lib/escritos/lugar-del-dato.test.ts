import assert from 'node:assert/strict';
import { test } from 'node:test';

import { datoSiguiente, preguntasDeLoQueSeLee } from './lugar-del-dato';

const lugares = [
  { pendiente: 'ingreso mensual', arriba: 300, abajo: 320 },
  { pendiente: 'domicilio', arriba: -200, abajo: -180 },
  { pendiente: 'fecha del pedido', arriba: 500, abajo: 545 },
  { pendiente: 'monto', arriba: 1500, abajo: 1520 },
];

test('las preguntas de lo que se ve, en el orden del texto', () => {
  assert.deepEqual(preguntasDeLoQueSeLee(lugares, 100, 800), { aLaVista: ['ingreso mensual', 'fecha del pedido'], primera: 'ingreso mensual' });
});

test('una marca cortada por el borde cuenta, y un dato repetido va una vez', () => {
  const r = preguntasDeLoQueSeLee([...lugares, { pendiente: 'ingreso mensual', arriba: 600, abajo: 620 }], 310, 510);
  assert.deepEqual(r.aLaVista, ['ingreso mensual', 'fecha del pedido']);
});

test('sin marcas a la vista va a la que viene, y al final queda en la última', () => {
  assert.deepEqual(preguntasDeLoQueSeLee(lugares, 700, 1200), { aLaVista: [], primera: 'monto' });
  assert.deepEqual(preguntasDeLoQueSeLee(lugares, 1600, 2200), { aLaVista: [], primera: 'monto' });
  assert.deepEqual(preguntasDeLoQueSeLee([], 0, 500), { aLaVista: [], primera: null });
});

test('después de un dato sigue el próximo, y del último se vuelve al primero que quedó', () => {
  assert.equal(datoSiguiente(['a', 'b', 'c'], 'a'), 'b');
  assert.equal(datoSiguiente(['a', 'b', 'c'], 'c'), 'a');
  assert.equal(datoSiguiente(['a'], 'a'), null);
});
