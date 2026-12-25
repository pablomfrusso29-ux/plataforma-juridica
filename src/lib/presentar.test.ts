import assert from 'node:assert/strict';
import { test } from 'node:test';

import { propuestosParaCerrar } from './presentar';
import { POR_CONFIRMAR } from './que-hacer';

const pendientes = {
  vencimientos: [
    { id: 'v1', titulo: 'Presentar el recurso.' },
    { id: 'v2', titulo: 'Audiencia' },
  ],
  tareas: [
    { id: 't1', titulo: 'Preparar la presentación administrativa' },
    { id: 't2', titulo: 'Pedir el legajo' },
  ],
};

test('propone el vencimiento del paso y la tarea de prepararlo', () => {
  assert.deepEqual(propuestosParaCerrar('Presentar el recurso. Con la documental.', pendientes), ['v1', 't1']);
  assert.deepEqual(propuestosParaCerrar('Presentar el recurso', pendientes), ['v1', 't1']);
  const conAviso = { ...pendientes, vencimientos: [{ id: 'v1', titulo: `Presentar el recurso${POR_CONFIRMAR}` }] };
  assert.deepEqual(propuestosParaCerrar('Presentar el recurso. Con la documental.', conAviso), ['v1', 't1']);
});

test('sin un paso que coincida no da nada por cumplido', () => {
  assert.deepEqual(propuestosParaCerrar(null, pendientes), []);
  assert.deepEqual(propuestosParaCerrar('Pedir vista del expediente. Antes del recurso.', pendientes), []);
  assert.deepEqual(propuestosParaCerrar('Presentar el recurso jerárquico. Después.', pendientes), []);
});
