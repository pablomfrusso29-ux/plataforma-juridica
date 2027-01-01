import assert from 'node:assert/strict';
import { test } from 'node:test';

import { armarPedido, esperaDeLaTanda, leerTanda, type Parte } from '../../supabase/functions/_shared/tanda';

const partes = (pide: string): Parte[] => [{ texto: `Objeto: ${pide}` }, { texto: 'Hechos', comun: true }, { texto: null, comun: true }, { texto: `Indicaciones: ${pide}` }, { texto: 'Guía', comun: true }];

test('un escrito suelto se pide en el orden de siempre y no guarda nada', () => {
  assert.deepEqual(armarPedido(partes('cuota'), null), { comun: '', propio: 'Objeto: cuota\n\nHechos\n\nIndicaciones: cuota\n\nGuía' });
});

test('en una tanda lo compartido va adelante, es igual en las dos y no se pierde nada', () => {
  const [a, b] = [armarPedido(partes('compensación'), 'primera'), armarPedido(partes('cuota'), 'segunda')];
  assert.equal(a.comun, 'Hechos\n\nGuía');
  assert.equal(a.comun, b.comun);
  assert.equal(b.propio, 'Objeto: cuota\n\nIndicaciones: cuota');
});

test('solo espera la segunda, y nunca más de diez segundos', () => {
  const primera = '2027-01-04T12:00:00Z';
  const a = (segundos: number) => Date.parse(primera) + segundos * 1000;
  assert.equal(esperaDeLaTanda('segunda', primera, a(3)), 7_000);
  assert.equal(esperaDeLaTanda('segunda', primera, a(40)), 0);
  assert.equal(esperaDeLaTanda('segunda', primera, a(-60)), 10_000);
  assert.equal(esperaDeLaTanda('segunda', null, a(3)), 0);
  assert.equal(esperaDeLaTanda('primera', primera, a(3)), 0);
  assert.equal(esperaDeLaTanda(null, primera, a(3)), 0);
  assert.equal(leerTanda('otra'), null);
});
