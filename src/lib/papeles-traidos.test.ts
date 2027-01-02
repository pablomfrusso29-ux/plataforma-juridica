import assert from 'node:assert/strict';
import { test } from 'node:test';

import { conRecibido, papelesDelCaso, papelSegunElNombre } from './papeles-traidos';

const LISTA = ['Los recibos de sueldo del último año', 'El contrato de alquiler', 'La constancia de convivencia', 'La citación y el acta de la audiencia', 'La partida de nacimiento del hijo'];

test('reconoce el papel por el nombre del archivo', () => {
  assert.equal(papelSegunElNombre('Recibos de sueldo.pdf', LISTA), LISTA[0]);
  assert.equal(papelSegunElNombre('recibo_sueldo_marzo.jpg', LISTA), LISTA[0]);
  assert.equal(papelSegunElNombre('CONTRATO.pdf', LISTA), LISTA[1]);
  assert.equal(papelSegunElNombre('Partida-nacimiento.png', LISTA), LISTA[4]);
});

test('ante la duda no tilda nada', () => {
  for (const n of ['IMG_2041.jpg', 'constancia.pdf', 'Constancia de envío.pdf', 'recibo.pdf', 'Acta de audiencia.pdf', 'WhatsApp Image 2027-01-02.jpeg', 'Póliza.pdf', '']) assert.equal(papelSegunElNombre(n, LISTA), null, n);
  assert.equal(papelSegunElNombre('contrato.pdf', ['El contrato de alquiler', 'El contrato de trabajo']), null);
});

test('marca y desmarca sin tocar los otros', () => {
  const p = { documentos: 'Tiene: la carta. Hay que pedirle: los recibos; el contrato.', documentos_recibidos: ['Los recibos', 'Uno viejo'] };
  assert.deepEqual(conRecibido(p, 'El contrato', true), ['Los recibos', 'El contrato']);
  assert.deepEqual(conRecibido(p, 'Los recibos', false), []);
});

test('junta los papeles de los problemas', () => {
  const a = { documentos: 'Tiene: la carta. Hay que pedirle: los recibos; el contrato.', documentos_recibidos: ['Los recibos', 'El contrato'] };
  const b = { documentos: 'Hay que pedirle: los recibos.', documentos_recibidos: [] };
  assert.deepEqual(papelesDelCaso([a, b]), { dice: ['La carta'], llegaron: ['El contrato'], faltan: ['Los recibos'], notas: [] });
  assert.deepEqual(papelesDelCaso([{ documentos: 'No trajo nada.' }]), { dice: [], llegaron: [], faltan: [], notas: ['No trajo nada.'] });
});
