import assert from 'node:assert/strict';
import { test } from 'node:test';

import { coincideCon, entender, TITULO_CCYC } from './busquedaBiblioteca';

const CONSUMO = 'Ley 24.240 — Defensa del Consumidor';
const trae = (q: string, titulo: string) => coincideCon(entender(q).palabras, [titulo]);

test('el número, con punto o sin punto, y entero', () => {
  assert.ok(trae('24.240', CONSUMO));
  assert.ok(trae('ley 24240', CONSUMO));
  assert.ok(trae('ley n.º 24.240', CONSUMO));
  assert.ok(!trae('242', CONSUMO));
  assert.ok(trae('decreto-ley 7425/68', 'Decreto-Ley N.º 7425/68 de la Provincia de Buenos Aires — Código procesal civil'));
  assert.equal(entender('24.240').articulo, null);
});

test('las palabras, en cualquier orden y sin las que no dicen nada', () => {
  assert.ok(trae('ley de consumidor', CONSUMO));
  assert.ok(trae('consumidor defensa', CONSUMO));
  assert.ok(!trae('ley de sociedades', CONSUMO));
  assert.ok(trae('codigo procesal mendoza', 'Ley N.º 9001 de Mendoza — Código Procesal Civil, Comercial y Tributario'));
});

test('un artículo de una norma', () => {
  assert.equal(entender('art. 1757 código civil').articulo, '1757');
  assert.ok(trae('art. 1757 código civil', TITULO_CCYC));
  assert.equal(entender('código civil 1757').articulo, '1757');
  assert.equal(entender('artículo 1.757 del ccyc').articulo, '1757');
  assert.ok(trae('artículo 1.757 del ccyc', TITULO_CCYC));
  assert.equal(entender('art 14 bis constitución').articulo, '14 bis');
  assert.equal(entender('art. 40 ley 24.240').articulo, '40');
  assert.ok(trae('art. 40 ley 24.240', CONSUMO));
  assert.equal(entender('ley 26.994 código civil').articulo, null);
});

test('un expediente no se toma por artículo', () => {
  assert.equal(entender('expte. 3765/18').articulo, null);
  assert.ok(trae('3765/18', 'STJ TDF, «Actor c/ Provincia», expte. 3765/18 SDO'));
});
