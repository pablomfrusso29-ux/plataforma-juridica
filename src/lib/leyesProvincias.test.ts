import assert from 'node:assert/strict';
import { test } from 'node:test';

import { filtrarLeyes, type LeyProvincial } from './leyesProvincias';

const LISTA: LeyProvincial[] = [
  { id: 'A', titulo: 'Ley N.º 9001 de Mendoza — Código Procesal Civil', ambito: 'Mendoza', sancion: null },
  { id: 'B', titulo: 'Decreto-Ley N.º 7425/68 de la Provincia de Buenos Aires — Código Procesal Civil y Comercial', ambito: 'Provincia de Buenos Aires', sancion: null },
  { id: 'C', titulo: 'Ley N.º 7 de la Ciudad de Buenos Aires — Ley Orgánica del Poder Judicial', ambito: 'Ciudad de Buenos Aires', sancion: null },
  { id: 'D', titulo: 'Constitución de la Provincia de Córdoba', ambito: 'Córdoba', sancion: null },
];
const ids = (l: LeyProvincial[]) => l.map((n) => n.id).join('');

test('un número trae solo la ley de ese número', () => {
  assert.equal(ids(filtrarLeyes(LISTA, '7', null)), 'C');
  assert.equal(ids(filtrarLeyes(LISTA, 'ley 9.001', null)), 'A');
  assert.equal(ids(filtrarLeyes(LISTA, 'decreto-ley 7425/68', null)), 'B');
});

test('las palabras se buscan sin acentos, y la provincia acota', () => {
  assert.equal(ids(filtrarLeyes(LISTA, 'codigo procesal', null)), 'AB');
  assert.equal(ids(filtrarLeyes(LISTA, 'codigo procesal', 'pba')), 'B');
  assert.equal(ids(filtrarLeyes(LISTA, '', 'cordoba')), 'D');
  assert.equal(ids(filtrarLeyes(LISTA, '', 'caba')), 'C');
});
