import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cuestionesValidas, delTemaDelReclamo, extractoDe, juntarSelecciones, LUGARES_DE_FALLOS, LUGARES_PARA_REVISAR, paginaDelTema, partesDelPasaje, reclamosValidos, repartirPorCuestion, repartirSeleccion, seleccionValida, sinElegir, topesDeFallos, type FalloHallado } from '../../supabase/functions/_shared/fallos';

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

test('selección: no entra el que apenas nombra el tema ni un número que no está en la lista', () => {
  const si = (fallo: number) => ({ fallo, decide_el_punto: true });
  assert.deepEqual(seleccionValida([{ cuestion: 2, a_favor: [si(1), si(1), si(9), si(0)], en_contra: [si(2), { fallo: 1, decide_el_punto: false }] }, { cuestion: 7, a_favor: [si(1)], en_contra: [] }, null], ['x', 'y'], 2), [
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

test('pasaje: se busca en las partes que hablan de eso y en la que resuelve', () => {
  const parte = (pagina: number, texto: string) => ({ pagina, texto });
  const partes = [
    parte(1, 'Antecedentes del trabajador y la empresa.'),
    parte(2, 'Los testigos declararon sobre el horario.'),
    parte(3, 'El certificado de trabajo quedó a disposición y se rechaza la multa del artículo 80.'),
    parte(4, 'Se regulan los intereses del capital.'),
    parte(5, 'Resuelve: rechazar la demanda.'),
  ];
  assert.deepEqual(partesDelPasaje(partes, 'Rechazó la multa del art. 80 porque puso a disposición los certificados.', 2).map((x) => x.pagina), [3, 5]);
  assert.deepEqual(partesDelPasaje(partes.slice(0, 2), 'lo que sea').map((x) => x.pagina), [1, 2]);
});

test('varios reclamos: las cuestiones se alternan y el corte no deja afuera al último', () => {
  const c = (reclamo: number, i: number) => ({ reclamo, cuestion: `R${reclamo} punto ${i}`, expresiones: ['x'], palabras: '' });
  const todas = [1, 2, 3].flatMap((r) => [1, 2, 3, 4, 5].map((i) => c(r, i)));
  const van = cuestionesValidas(todas, 6, 3);
  assert.deepEqual(van.map((x) => x.cuestion), ['R1 punto 1', 'R2 punto 1', 'R3 punto 1', 'R1 punto 2', 'R2 punto 2', 'R3 punto 2']);
  // Un número que no está en la lista va con el primero.
  assert.equal(cuestionesValidas([c(9, 1)], 8, 2)[0].reclamo, 1);
});

test('los topes de fallos crecen con los reclamos y con uno solo quedan como estaban', () => {
  assert.deepEqual(topesDeFallos(1), { cuestiones: 8, leer: 20, mostrar: 10 });
  assert.ok(topesDeFallos(3).leer > topesDeFallos(2).leer && topesDeFallos(3).mostrar > topesDeFallos(2).mostrar);
  const r = (nombre: unknown, voces: unknown = []) => ({ nombre, voces });
  assert.deepEqual(reclamosValidos([r(' Horas  extras ', [7, 7, 99, 8]), r('horas extras'), r(''), null, r('Daño; moral', 'nada')], new Set([7, 8])), [
    { nombre: 'Horas extras', voces: [7, 8] },
    { nombre: 'Daño moral', voces: [] },
  ]);
});

test('para revisar: muchos de la provincia no dejan sin lugar a los de otras, ni al revés', () => {
  const muchos = (g: 'local' | 'otra', n: number) => Array.from({ length: n }, (_, i) => f(`${g}${i}`, g, 3 - i * 0.01));
  const r = repartirPorCuestion([], [[...muchos('local', 12), ...muchos('otra', 12)]], { ...LUGARES_PARA_REVISAR, total: 6 });
  assert.deepEqual(ids(r), ['local0', 'otra0', 'local1', 'otra1', 'local2', 'otra2']);
  assert.equal(ids(repartirPorCuestion([], [[...muchos('local', 12), ...muchos('otra', 12)]], LUGARES_PARA_REVISAR)).filter((x) => x.startsWith('local')).length, 5);
});

test('ofrece los que la primera lectura marcó para ese lado del reclamo y nadie eligió', () => {
  const leidos = [
    { ref: 'J1', id: 'a', reclamos: ['Preaviso'], lado: 'a_favor' as const },
    { ref: 'J2', id: 'b', reclamos: ['Horas extras'], lado: 'a_favor' as const },
    { ref: 'J3', id: 'c', reclamos: ['Horas extras'], lado: 'en_contra' as const },
  ];
  assert.deepEqual(sinElegir('Horas extras', 'a_favor', leidos, new Set(['a', 'c'])), ['J2']);
  // El de preaviso se eligió, pero la IA lo leyó y quedó en contra: no hay otro para ofrecer.
  assert.deepEqual(sinElegir('Preaviso', 'a_favor', leidos, new Set(['a'])), []);
});

test('abre el fallo en la página que trata el tema, y en ninguna si no lo nombra', () => {
  const hojas = [{ texto: 'Autos y vistos.' }, { texto: 'La unión convivencial cesó.' }, { texto: 'El cese de la unión\nconvivencial y la compensación económica.' }];
  assert.equal(paginaDelTema(hojas, ['compensación económica', 'unión convivencial']), hojas[2]);
  assert.equal(paginaDelTema(hojas, ['horas extras']), null);
});

test('junta lo elegido en la lista de la provincia y en la de afuera, de a uno por vez', () => {
  const de = (a_favor: string[], en_contra: string[] = []) => [{ a_favor, en_contra }];
  assert.deepEqual(juntarSelecciones([de(['tdf1', 'tdf2']), de(['mza1'], ['cba1'])], 1), [{ a_favor: ['tdf1', 'mza1', 'tdf2'], en_contra: ['cba1'] }]);
  assert.deepEqual(juntarSelecciones([de(['tdf1'])], 1), de(['tdf1']));
});

test('los de la provincia con el tema del reclamo se leen siempre, primero los del tribunal más alto', () => {
  const x = (fallo_id: string, tema: string, tribunal = 'Cámara de Apelaciones') => ({ fallo_id, tema, tribunal });
  const fallos = [x('cam', 'Compensación económica: caducidad'), x('ali', 'Alimentos: cuota provisoria'), x('stj', 'Compensación económica: fecha de cese', 'Superior Tribunal de Justicia'), x('otro', 'Honorarios')];
  assert.deepEqual(delTemaDelReclamo('Compensación económica', fallos), ['stj', 'cam']);
  assert.deepEqual(delTemaDelReclamo('Alimentos del hijo', fallos), ['ali']);
  assert.deepEqual(delTemaDelReclamo('Mora', fallos), []);
});
