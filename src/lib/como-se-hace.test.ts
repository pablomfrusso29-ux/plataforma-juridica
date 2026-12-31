import assert from 'node:assert/strict';
import { test } from 'node:test';

import { COMO_SIEMPRE, conPedidoNuevo, eleccionGuardada, lineasDeEleccion, normasDeOtraProvincia } from './como-se-hace';
import { indicacionesDelEscrito } from './pedido-escrito';

const p = { titulo: 'Contestar una demanda', materia: 'Laboral', contraargumentos: [] };

test('sin cambios, el pedido es el de siempre', () => {
  assert.deepEqual(lineasDeEleccion(COMO_SIEMPRE, 'demanda'), []);
});

test('lo elegido viaja en el pedido y se recupera al pedirlo de nuevo', () => {
  const e = { breve: true, fallos: false, algoMas: 'Tono firme.\nPedir la apertura a prueba.' };
  // El servidor agrega la liquidación al final.
  const guardadas = `${indicacionesDelEscrito(p, 'contestacion-demanda', e)}\n\n<liquidacion>\nTotal\n</liquidacion>`;
  assert.deepEqual(eleccionGuardada(guardadas), { ...e, algoMas: 'Tono firme. Pedir la apertura a prueba.' });
  assert.deepEqual(eleccionGuardada(indicacionesDelEscrito(p, 'demanda')), COMO_SIEMPRE);
  assert.deepEqual(eleccionGuardada(null), COMO_SIEMPRE);
});

test('una carta documento ya es breve', () => {
  assert.deepEqual(lineasDeEleccion({ ...COMO_SIEMPRE, breve: true }, 'carta-documento'), []);
});

test('un cambio nuevo va primero y no pierde lo anterior', () => {
  assert.equal(conPedidoNuevo(COMO_SIEMPRE, ' Más corto. ').algoMas, 'Más corto.');
  const e = conPedidoNuevo({ breve: true, fallos: false, algoMas: 'Tono firme.' }, 'Sumar testigos.');
  assert.deepEqual(e, { breve: true, fallos: false, algoMas: 'Sumar testigos. Además, como antes: Tono firme.' });
});

test('detecta las normas de otra provincia', () => {
  const f = (norma_id: string | null, decision: 'descartada' | null = null) => ({ norma_id, decision });
  const fs = [f('ley-tdf-147'), f('cp-mza'), f('ley-nac-20744'), f('ley-cba-8465', 'descartada'), f(null)];
  assert.deepEqual(normasDeOtraProvincia(fs, 'tdf').map((x) => x.norma_id), ['cp-mza']);
  assert.deepEqual(normasDeOtraProvincia(fs, 'mendoza').map((x) => x.norma_id), ['ley-tdf-147']);
});
