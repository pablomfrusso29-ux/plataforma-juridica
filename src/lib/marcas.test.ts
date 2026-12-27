import assert from 'node:assert/strict';
import { test } from 'node:test';

import { marcarPalabras, palabrasMarcadas, partirExtracto } from './marcas';

test('separa lo marcado del extracto', () => {
  assert.deepEqual(partirExtracto('la ⟦pérdida⟧ de ⟦confianza⟧'), [
    { texto: 'la ', marcado: false },
    { texto: 'pérdida', marcado: true },
    { texto: ' de ', marcado: false },
    { texto: 'confianza', marcado: true },
  ]);
  assert.deepEqual(palabrasMarcadas('⟦Pérdida⟧ y ⟦pérdida⟧'), ['pérdida']);
  assert.deepEqual(palabrasMarcadas(null), []);
});

test('marca palabras enteras y no cambia el texto', () => {
  const texto = 'La pérdida de confianza. Confianzas perdidas.';
  const tramos = marcarPalabras(texto, ['confianza', 'pérdida']);
  assert.equal(tramos.map((t) => t.texto).join(''), texto);
  assert.deepEqual(tramos.filter((t) => t.marcado).map((t) => t.texto), ['pérdida', 'confianza']);
});
