/// <reference types="node" />
// Pruebas de la búsqueda de voces y de las voces de cada fuente. Correr con: npm run test:voces
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { agruparVoces, buscarVoces, sinonimoQueCoincide, vozPorNombre, type Voz } from './voces-logica';

const voz = (id: number, nombre: string, sinonimos: string[] = [], materia = 'Procedimiento administrativo'): Voz => ({
  id,
  codigo: `PRU.${id}`,
  nombre,
  materia,
  nota_alcance: null,
  sinonimos,
  relacionadas: [],
  padre_id: null,
});

const TESAURO = [
  voz(1, 'Silencio administrativo', ['denegatoria tácita']),
  voz(2, 'Plazo de gracia'),
  voz(3, 'Acto administrativo', ['resolución administrativa']),
  voz(4, 'Despido', ['cesantía'], 'Empleo público'),
];

describe('buscarVoces', () => {
  it('encuentra por nombre sin importar tildes ni mayúsculas', () => {
    assert.deepEqual(
      buscarVoces(TESAURO, 'SILENCIO').map((v) => v.id),
      [1],
    );
  });
  it('encuentra por sinónimo y dice cuál coincidió', () => {
    const [v] = buscarVoces(TESAURO, 'tacita');
    assert.equal(v.id, 1);
    assert.equal(sinonimoQueCoincide(v, 'tacita'), 'denegatoria tácita');
  });
  it('pone primero las que empiezan con lo buscado y al final las que coinciden solo por materia', () => {
    assert.deepEqual(
      buscarVoces(TESAURO, 'administrativ').map((v) => v.id),
      [3, 1, 2],
    );
  });
  it('busca también por materia y respeta el límite', () => {
    assert.deepEqual(
      buscarVoces(TESAURO, 'empleo').map((v) => v.id),
      [4],
    );
    assert.equal(buscarVoces(TESAURO, 'a', 2).length, 2);
  });
  it('sin texto no devuelve nada', () => {
    assert.deepEqual(buscarVoces(TESAURO, '   '), []);
  });
});

describe('vozPorNombre', () => {
  it('reconoce el nombre y los sinónimos', () => {
    assert.equal(vozPorNombre(TESAURO, 'despido')?.id, 4);
    assert.equal(vozPorNombre(TESAURO, 'Cesantía')?.id, 4);
    assert.equal(vozPorNombre(TESAURO, 'otra cosa'), null);
  });
});

describe('agruparVoces', () => {
  it('usa las validadas y, si no hay, las sugeridas marcadas', () => {
    const m = agruparVoces([
      { fuente_id: 'a', voz_id: 1, estado: 'validada', nombre: 'Silencio administrativo' },
      { fuente_id: 'a', voz_id: 2, estado: 'sugerida', nombre: 'Plazo de gracia' },
      { fuente_id: 'b', voz_id: 3, estado: 'sugerida', nombre: 'Acto administrativo' },
    ]);
    assert.deepEqual(m.get('a'), [{ id: 1, nombre: 'Silencio administrativo', sugerida: false }]);
    assert.deepEqual(m.get('b'), [{ id: 3, nombre: 'Acto administrativo', sugerida: true }]);
  });
  it('ordena por nombre y saltea voces sin nombre', () => {
    const m = agruparVoces([
      { fuente_id: 'a', voz_id: 2, estado: 'validada', nombre: 'Plazo de gracia' },
      { fuente_id: 'a', voz_id: 9, estado: 'validada', nombre: null },
      { fuente_id: 'a', voz_id: 3, estado: 'validada', nombre: 'Acto administrativo' },
    ]);
    assert.deepEqual(
      m.get('a')?.map((v) => v.id),
      [3, 2],
    );
  });
});
