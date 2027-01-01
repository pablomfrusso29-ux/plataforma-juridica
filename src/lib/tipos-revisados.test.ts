import assert from 'node:assert/strict';
import { test } from 'node:test';

import { guiasDelTipo } from '../../supabase/functions/_shared/tipos-de-demanda';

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

test('la cobertura de salud es un amparo, aunque nadie lo diga, y lo laboral tiene su régimen', () => {
  assert.deepEqual(tiposDeDemanda(caso('Corte del acompañante terapéutico', 'Que la obra social siga cubriendo', 'administrativo (cobertura de salud)')), ['amparo']);
  assert.deepEqual(tiposDeDemanda(caso('Despido', 'Que depositen los aportes de la obra social', 'laboral')), ['despido']);
  assert.deepEqual(tiposDeDemanda(caso('Accidente con una máquina', 'Cobrar sueldos impagos', 'laboral')), []);
});

test('cada caso lee la guía de su materia y la de su tipo', () => {
  const g = (materia: string, ...alias: string[]) => ({ materia, alias });
  const guias = [g('administrativo', 'administrativ'), g('amparo'), g('danos'), g('sucesion', 'sucesi'), g('laboral', 'laboral')];
  const de = (...x: [string, string?, string?]) => guiasDelTipo(guias, caso(...x)).map((y) => y.materia);
  assert.deepEqual(de('Corte de la cobertura', 'Que la obra social cubra', 'administrativo'), ['administrativo', 'amparo']);
  assert.deepEqual(de('Daños por un choque', '', 'civil'), ['danos']);
  assert.deepEqual(de('Trámite del padre', '', 'civil (sucesiones)'), ['sucesion']);
  assert.deepEqual(de('Otro', '', ''), []);
});
