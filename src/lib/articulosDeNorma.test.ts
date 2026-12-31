import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buscarEnNorma, citaDeArticulo, nombreDeArticulo } from './articulosDeNorma';

const a = (orden: number, numero: string, epigrafe: string | null = null, texto_vigente: string | null = null, derogado = false) => ({
  orden,
  numero,
  epigrafe,
  texto_vigente,
  derogado,
});
const NORMA = [
  a(1, '9', 'Principio'),
  a(2, '92', 'Prueba'),
  a(3, '92 bis', 'Período de prueba'),
  a(4, '245', 'Indemnización por antigüedad o despido', 'un mes de sueldo'),
  a(5, '246', 'Despido indirecto', 'los artículos 232, 233 y 245'),
];
const numeros = (q: string) => buscarEnNorma(NORMA, q).map((x) => x.numero);

test('el nombre de cada artículo', () => {
  assert.equal(nombreDeArticulo(a(4, '14 bis')), 'Art. 14 bis');
  assert.equal(nombreDeArticulo(a(0, 'Preámbulo')), 'Preámbulo');
  assert.equal(nombreDeArticulo(a(90, 'Anexo 1')), 'Anexo 1');
});

test('la cita dice si está derogado', () => {
  assert.equal(citaDeArticulo(NORMA[3], 'Ley 20.744 — Contrato de Trabajo'), 'Art. 245, Ley 20.744 — Contrato de Trabajo');
  assert.match(citaDeArticulo(a(1, '8', null, null, true), 'Ley 24.013'), /artículo derogado/);
});

test('por número trae ese artículo y sus bis, no los que lo nombran', () => {
  assert.deepEqual(numeros('245'), ['245']);
  assert.deepEqual(numeros('art. 92'), ['92', '92 bis']);
  assert.deepEqual(numeros('92 bis'), ['92 bis']);
});

test('por palabras, primero las del título y sin importar los acentos', () => {
  assert.deepEqual(numeros('despido'), ['245', '246']);
  assert.deepEqual(numeros('indemnizacion'), ['245']);
  assert.deepEqual(numeros('sueldo'), ['245']);
  assert.deepEqual(numeros('usucapión'), []);
  assert.equal(numeros('  ').length, NORMA.length);
});
