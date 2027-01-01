import assert from 'node:assert/strict';
import { test } from 'node:test';

import { avisoSinRevisar, tiposDeDemanda } from './tipos-revisados';

const caso = (titulo: string, pretension = '', materia = '') => ({ titulo, pretension, materia });

test('reconoce cada tipo por lo que se pide', () => {
  assert.deepEqual(tiposDeDemanda(caso('Despido sin causa', 'Cobrar la indemnización', 'laboral')), ['despido']);
  assert.deepEqual(tiposDeDemanda(caso('Daños por un choque', 'Que le paguen la moto', 'civil')), ['danos']);
  assert.deepEqual(tiposDeDemanda(caso('Facturas impagas de un hotel', 'Cobrar lo que le deben', 'comercial')), ['cobro']);
  assert.deepEqual(tiposDeDemanda(caso('Divorcio', 'Divorciarse', 'familia')), ['divorcio']);
  assert.deepEqual(tiposDeDemanda(caso('Trámite sucesorio del padre', 'Poner la casa a nombre de los herederos', 'civil')), ['sucesion']);
  assert.deepEqual(tiposDeDemanda(caso('Amparo por una prestación de salud')), ['amparo']);
});

test('mientras un tipo no esté revisado, avisa y lo nombra', () => {
  assert.match(avisoSinRevisar(caso('Despido sin causa'), 'demanda')!, /demandas de despido/);
  assert.match(avisoSinRevisar(caso('Desalojo'), 'demanda', ['despido'])!, /de este tipo/);
});

test('deja de avisar solo si todo lo que lleva está revisado', () => {
  const dos = caso('Divorcio y alimentos');
  assert.equal(avisoSinRevisar(caso('Divorcio'), 'demanda', ['divorcio']), null);
  assert.match(avisoSinRevisar(dos, 'demanda', ['divorcio'])!, /demandas de alimentos/);
  assert.equal(avisoSinRevisar(dos, 'demanda', ['divorcio', 'alimentos']), null);
});

test('no avisa en los escritos que no son una demanda', () => {
  assert.equal(avisoSinRevisar(caso('Despido sin causa'), 'carta-documento'), null);
});
