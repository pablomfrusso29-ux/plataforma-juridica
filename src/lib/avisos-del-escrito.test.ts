import assert from 'node:assert/strict';
import { test } from 'node:test';

import { conResuelto, repartirAvisos, resueltosDe, textoDelAviso } from './avisos-del-escrito';

const DEFINIR = 'Falta definir: ¿Entró en abril o antes? El escrito no debería afirmarlo ni negarlo. Buscá la marca y completala antes de presentar.';
const CONFIRMA = 'Confirmá: que haya pedido la prestación por desempleo.';
const e = { redactado_at: '2027-01-02T11:00:00+00:00', avisos_resueltos: {} };

test('los avisos se separan en los del texto y los que confirma el abogado, sin perder ninguno', () => {
  const control = 'El encabezado nombra al juez dos veces: dejá una sola.';
  assert.deepEqual(repartirAvisos([control, DEFINIR, CONFIRMA, CONFIRMA], [DEFINIR, 'uno que ya no está']), { enElTexto: [control], paraConfirmar: [CONFIRMA], resueltos: [DEFINIR] });
});

test('un aviso se da por resuelto y se puede volver a poner', () => {
  const uno = { ...e, avisos_resueltos: conResuelto(e, DEFINIR, true) };
  const dos = { ...e, avisos_resueltos: conResuelto(uno, CONFIRMA, true) };
  assert.deepEqual(resueltosDe(dos), [DEFINIR, CONFIRMA]);
  assert.deepEqual(resueltosDe({ ...e, avisos_resueltos: conResuelto(dos, DEFINIR, false) }), [CONFIRMA]);
});

test('si la IA lo redacta de nuevo, los avisos vuelven', () => {
  const avisos_resueltos = conResuelto(e, DEFINIR, true);
  assert.deepEqual(resueltosDe({ redactado_at: '2027-01-03T09:00:00+00:00', avisos_resueltos }), []);
  assert.deepEqual(resueltosDe({ redactado_at: null, avisos_resueltos: undefined }), []);
});

test('no manda a buscar una marca que ya no está', () => {
  assert.equal(textoDelAviso(DEFINIR, true), DEFINIR);
  assert.equal(textoDelAviso(DEFINIR, false), 'Falta definir: ¿Entró en abril o antes? Ya no quedan marcas: fijate que el texto diga lo correcto.');
  assert.equal(textoDelAviso(CONFIRMA, false), 'Que haya pedido la prestación por desempleo.');
});
