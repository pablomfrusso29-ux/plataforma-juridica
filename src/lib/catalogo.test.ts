import assert from 'node:assert/strict';
import { test } from 'node:test';

import { estadoDe, filtrarCatalogo, nombreDe, type NormaCatalogo } from './catalogoFiltros';

const norma = (n: Partial<NormaCatalogo>): NormaCatalogo => ({
  saij_id: 'X',
  numero: 1,
  tipo: 'Ley',
  territorial: false,
  titulo: 'Título',
  estado: 'Vigente, de alcance general',
  sancion: null,
  url: 'https://ejemplo.gob.ar',
  norma_id: null,
  ...n,
});

const LISTA = [
  norma({ saij_id: 'A', numero: 141, titulo: 'Ley de procedimiento administrativo' }),
  norma({ saij_id: 'B', numero: 141, territorial: true, titulo: 'Convenio multilateral' }),
  norma({ saij_id: 'C', numero: 1015, titulo: 'Régimen general de contrataciones' }),
  norma({ saij_id: 'D', numero: 289, titulo: 'Código Fiscal', estado: 'Derogada' }),
  norma({ saij_id: 'E', numero: 7, titulo: 'Presupuesto', estado: 'Individual, Solo Modificatoria o Sin Eficacia' }),
];
const ids = (l: NormaCatalogo[]) => l.map((n) => n.saij_id).join('');

test('un número trae solo las leyes de ese número, territorial y provincial', () => {
  assert.equal(ids(filtrarCatalogo(LISTA, '141', null)), 'AB');
  assert.equal(ids(filtrarCatalogo(LISTA, 'ley 1.015', null)), 'C');
  assert.equal(ids(filtrarCatalogo(LISTA, 'Ley N.º 1015', null)), 'C');
});

test('las palabras se buscan sin acentos y tienen que estar todas', () => {
  assert.equal(ids(filtrarCatalogo(LISTA, 'regimen contrataciones', null)), 'C');
  assert.equal(ids(filtrarCatalogo(LISTA, 'territorial 141', null)), 'B');
  assert.equal(ids(filtrarCatalogo(LISTA, 'régimen fiscal', null)), '');
});

test('el estado de SAIJ se agrupa en tres', () => {
  assert.equal(estadoDe(LISTA[3]), 'derogada');
  assert.equal(estadoDe(norma({ estado: 'Vetada' })), 'derogada');
  assert.equal(ids(filtrarCatalogo(LISTA, '', 'sin_eficacia')), 'E');
  assert.equal(filtrarCatalogo(LISTA, '', 'vigente').length, 3);
});

test('el nombre distingue la ley territorial', () => {
  assert.equal(nombreDe(LISTA[1]), 'Ley territorial N.º 141');
  assert.equal(nombreDe(norma({ numero: null, tipo: 'Constitución Provincial' })), 'Constitución Provincial');
});
