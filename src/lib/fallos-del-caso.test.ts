import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cuestionesValidas, extractoDe, LUGARES_DE_FALLOS, repartirPorCuestion, repartirSeleccion, seleccionValida, type FalloHallado } from '../../supabase/functions/_shared/fallos';

const f = (fallo_id: string, grupo: FalloHallado['grupo'], puntaje: number, resumen: string | null = null) => ({ fallo_id, grupo, puntaje, resumen });
const ids = (x: { fallo: FalloHallado }[]) => x.map((y) => y.fallo.fallo_id);

test('en cada cuestión van primero los que obligan, después la Nación y después otras provincias', () => {
  const r = repartirPorCuestion([], [[f('mza', 'otra', 3), f('nac', 'nacion', 2.5), f('tdf', 'local', 0.6)]]);
  assert.deepEqual(ids(r), ['tdf', 'nac', 'mza']);
});

test('uno de afuera que apenas toca el tema no entra; uno de la provincia sí', () => {
  const r = repartirPorCuestion([], [[f('mza', 'otra', 3), f('cba', 'otra', 1), f('nac', 'nacion', 1.2), f('tdf', 'local', 0.5)]]);
  assert.deepEqual(ids(r), ['tdf', 'mza']);
});

test('una cuestión con muchos fallos no deja a otra sin lugar', () => {
  const muchos = Array.from({ length: 10 }, (_, i) => f(`a${i}`, 'otra', 3 - i * 0.01));
  const r = repartirPorCuestion([], [muchos, [f('b0', 'otra', 2)]], { ...LUGARES_DE_FALLOS, total: 3 });
  assert.deepEqual(ids(r), ['a0', 'b0', 'a1']);
});

test('el que sirve para dos cuestiones va una vez y dice para cuáles', () => {
  const r = repartirPorCuestion([], [[f('x', 'otra', 3)], [f('x', 'otra', 3), f('y', 'otra', 2.9)]]);
  assert.deepEqual(r.map((e) => [e.fallo.fallo_id, e.para]), [['x', [0, 1]], ['y', [1]]]);
});

test('no repite los que ya estaban ni la misma doctrina', () => {
  const doctrina = 'El telegrama que comunica el despido e intima al pago interrumpe la prescripción de los créditos que derivan de la extinción.';
  const r = repartirPorCuestion(['ya'], [[f('ya', 'otra', 3), f('p', 'otra', 2.9, doctrina), f('q', 'otra', 2.8, doctrina), f('r', 'otra', 2.7)]]);
  assert.deepEqual(ids(r), ['p', 'r']);
});

test('sin fallos no inventa nada', () => {
  assert.deepEqual(repartirPorCuestion([], [[], []]), []);
});

test('selección: primero uno a favor de cada cuestión, después los que complican', () => {
  const fallos = ['a', 'b', 'c', 'd', 'e'].map((id) => f(id, 'otra', 1));
  const seleccion = [{ a_favor: ['a', 'b'], en_contra: ['c'] }, { a_favor: ['d'], en_contra: ['c', 'e'] }];
  const r = repartirSeleccion([], fallos, seleccion);
  assert.deepEqual(ids(r), ['a', 'd', 'c', 'b', 'e']);
  assert.deepEqual(r.find((x) => x.fallo.fallo_id === 'c')?.para, [0, 1]);
  assert.deepEqual(ids(repartirSeleccion(['ya', 'a'], fallos, seleccion, 4)), ['d', 'c']);
  assert.deepEqual(repartirSeleccion([], fallos, []), []);
});

test('selección: un número que no está en la lista no trae ningún fallo', () => {
  assert.deepEqual(seleccionValida([{ cuestion: 2, a_favor: [1, 1, 9, 0], en_contra: ['2'] }, { cuestion: 7, a_favor: [1], en_contra: [] }, null], ['x', 'y'], 2), [
    { a_favor: [], en_contra: [] },
    { a_favor: ['x'], en_contra: ['y'] },
  ]);
  assert.deepEqual(seleccionValida('nada', ['x'], 1), [{ a_favor: [], en_contra: [] }]);
});

test('cuestiones: descarta las que no se pueden buscar y las repetidas', () => {
  assert.deepEqual(
    cuestionesValidas([
      { cuestion: ' Plazo  fijo ', expresiones: ['contrato a plazo fijo', 'contrato a plazo fijo', ''], palabras: 'forma escrita' },
      { cuestion: 'plazo fijo', expresiones: ['otra'], palabras: '' },
      { cuestion: 'Sin expresiones', expresiones: [], palabras: 'x' },
      { cuestion: 'Preaviso', expresiones: ['preaviso'] },
    ]),
    [
      { cuestion: 'Plazo fijo', expresiones: ['contrato a plazo fijo'], palabras: 'forma escrita' },
      { cuestion: 'Preaviso', expresiones: ['preaviso'], palabras: '' },
    ],
  );
  assert.deepEqual(cuestionesValidas(null), []);
});

const relleno = 'Vistos los autos y oídas las partes se pasa a resolver. '.repeat(60);

test('extracto: trae el tramo que trata el tema, con sus tildes, y avisa que está cortado', () => {
  const e = extractoDe(`${relleno}La omisión del preaviso convierte los contratos a\nplazo fijo en uno por tiempo indeterminado. ${relleno}`, ['contrato a plazo fijo', 'omision del preaviso'], 600);
  assert.match(e, /La omisión del preaviso convierte los contratos a\nplazo fijo en uno/);
  assert.ok(e.startsWith('…') && e.endsWith('…'));
  assert.ok(e.length <= 602);
});

test('extracto: prefiere donde se juntan más expresiones', () => {
  const e = extractoDe(`El preaviso se menciona. ${relleno}Preaviso y plazo fijo van juntos. ${relleno}`, ['preaviso', 'plazo fijo'], 500);
  assert.match(e, /van juntos/);
});

test('extracto: un texto corto va entero y uno sin el tema, desde el comienzo', () => {
  assert.equal(extractoDe(' Corto. ', ['nada'], 100), 'Corto.');
  assert.match(extractoDe(relleno, ['nada'], 100), /^Vistos los autos.*…$/s);
  assert.equal(extractoDe(null, ['x'], 100), '');
});
