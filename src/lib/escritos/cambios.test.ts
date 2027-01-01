import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Cambio } from '../../../supabase/functions/_shared/dialogo';
import { resolverCambios } from './cambios';

const c = (d: Partial<Cambio>): Cambio => ({ linea: 0, vez: 0, accion: 'reemplazar', antes: 'Uno.', texto: 'Uno nuevo.', motivo: '', ...d });
const igual = (x: Cambio) => x;

test('acepta los cambios elegidos y deja sin decidir el que ya no tiene lugar', () => {
  const m = { cambios: [c({}), c({ linea: 1, antes: 'Dos.', texto: 'Dos nuevo.' }), c({ linea: 2, antes: 'No está.', texto: 'x' })], decisiones: {} };
  const r = resolverCambios('Uno.\nDos.\nTres.', m, [0, 1, 2], false, igual);
  assert.equal(r.texto, 'Uno nuevo.\nDos nuevo.\nTres.');
  assert.deepEqual(r.decisiones, { 0: 'aceptado', 1: 'aceptado' });
  assert.deepEqual(r.sinLugar, [2]);
});

test('deshacer vuelve el texto y la decisión', () => {
  const r = resolverCambios('Uno nuevo.\nDos.', { cambios: [c({})], decisiones: { 0: 'aceptado' } }, [0], true, igual);
  assert.equal(r.texto, 'Uno.\nDos.');
  assert.deepEqual(r.decisiones, {});
});
