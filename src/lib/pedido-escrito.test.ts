import assert from 'node:assert/strict';
import test from 'node:test';

import { indicacionesDelEscrito, LARGO_INDICACIONES } from './pedido-escrito';

const largo = 'palabra '.repeat(400);

test('entra siempre en lo que guarda el servidor, con lo del abogado primero', () => {
  const p = { titulo: 'Cuota alimentaria', materia: 'Familia', contraargumentos: Array.from({ length: 4 }, () => ({ argumento: largo, respuesta: largo })) };
  const t = indicacionesDelEscrito(p, 'demanda', `Tono firme. ${largo}`);
  assert.ok(t.length <= LARGO_INDICACIONES, String(t.length));
  assert.ok(t.startsWith('Tono firme.'));
  assert.ok(t.includes('Anticipá y contestá'));
});

test('los puntos del tema van solo si el tema los tiene', () => {
  const familia = { titulo: 'Cuota alimentaria', materia: 'Familia', contraargumentos: [] };
  assert.ok(indicacionesDelEscrito(familia, 'demanda').includes('Obligación de ambos progenitores'));
  assert.ok(!indicacionesDelEscrito(familia, 'carta-documento').includes('Puntos habituales'));
  assert.ok(!indicacionesDelEscrito({ ...familia, titulo: 'Cesantía', materia: 'Empleo público' }, 'demanda').includes('Puntos habituales'));
});
