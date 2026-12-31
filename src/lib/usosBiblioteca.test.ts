import assert from 'node:assert/strict';
import { test } from 'node:test';

import { casosPorFuente, cuantosCasos, usadaEn } from './usosBiblioteca';

test('cada caso cuenta una vez por fuente', () => {
  const m = casosPorFuente([
    { norma_id: 'lct', fuente_tipo: 'articulo', fuente_id: 'lct-245', problemas: { id: '1', caso_id: 'a' } },
    { norma_id: 'lct', fuente_tipo: 'articulo', fuente_id: 'lct-232', problemas: { id: '2', caso_id: 'a' } },
    { norma_id: 'lct', fuente_tipo: 'norma', fuente_id: 'lct', problemas: { id: '3', caso_id: null } },
    // Un fallo que cuelga de la ley es uso del fallo, no de la ley.
    { norma_id: 'lct', fuente_tipo: 'referencia', fuente_id: '7', problemas: { id: '4', caso_id: 'b' } },
  ]);
  assert.equal(m.get('n-lct')?.size, 2);
  assert.equal(m.get('r-7')?.size, 1);
});

test('lo vinculado a mano no se cuenta dos veces', () => {
  assert.equal(cuantosCasos(['a', 'p-3'], ['a', 'c']), 3);
  assert.equal(usadaEn(1), 'Usada en 1 caso');
  assert.equal(usadaEn(2), 'Usada en 2 casos');
});
