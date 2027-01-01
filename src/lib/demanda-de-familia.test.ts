import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { bloqueDeFamilia } from '../../supabase/functions/_shared/demanda-de-familia';
import { controlarEscrito } from './control-escrito';

const caso = {
  tipo: 'demanda',
  materia: 'familia (alimentos)',
  reclama: 'Cuota alimentaria para el hijo; compensación por la convivencia; permanencia en la casa',
  hechos: 'Fueron convivientes y tienen un hijo.',
  ccyc: [] as number[],
};

test('quien redacta recibe cómo fundar cada reclamo del escrito, y solo esos', () => {
  const todo = bloqueDeFamilia(caso);
  for (const r of [/trayectoria laboral al empezar la unión/, /ni el 100%/, /facturación o ganancia/, /índice de precios al consumidor/, /como la compensación económica o la vivienda/, /dos años contados desde el cese/, /renta por el uso/]) assert.match(todo, r);
  const soloCuota = bloqueDeFamilia({ ...caso, reclama: 'Cuota alimentaria para el hijo' });
  assert.match(soloCuota, /ni el 100%/);
  assert.doesNotMatch(soloCuota, /Compensación económica\.|Uso de la vivienda/);
  const matrimonio = bloqueDeFamilia({ ...caso, reclama: 'Uso de la vivienda', hechos: 'Los cónyuges se separaron.' });
  assert.match(matrimonio, /Uso de la vivienda/);
  assert.doesNotMatch(matrimonio, /dos años/);
});

test('no va en otros escritos, otras materias ni a quien pide bajar la cuota', () => {
  assert.equal(bloqueDeFamilia({ ...caso, tipo: 'contestacion-demanda' }), '');
  assert.equal(bloqueDeFamilia({ ...caso, materia: 'laboral' }), '');
  assert.equal(bloqueDeFamilia({ ...caso, reclama: 'Reducir la cuota alimentaria del hijo' }), '');
  assert.ok(readFileSync('supabase/functions/redactar-escrito/index.ts', 'utf8').includes('bloqueDeFamilia(reclamo,'));
});

const demanda = (x: { objeto?: string; alimentos?: string; compensacion?: string; vivienda?: string } = {}) => `PROMUEVE DEMANDA
I. OBJETO
Vengo a pedir ${x.objeto ?? 'una cuota alimentaria, una compensación económica y el uso de la vivienda'}.

II. ALIMENTOS
${x.alimentos ?? 'Pido que la cuota se actualice cada tres meses por el índice de precios al consumidor.'}

III. COMPENSACIÓN ECONÓMICA
${x.compensacion ?? 'Al inicio de la convivencia yo tenía un empleo estable.'}

IV. USO DE LA VIVIENDA
${x.vivienda ?? 'Pido un plazo de dos años porque el hijo termina la escuela primaria. No corresponde una renta compensatoria.'}

V. PRUEBA
Informativa: a ARCA, sobre la facturación del taller.

VI. PETITORIO
Haga lugar a la demanda en todas sus partes.`;
const PUNTOS = { empezo: /cómo estaba tu cliente al empezar/, todo: /todo el gasto del hijo/, ingresos: /lo que factura o lo que le queda/, indice: /cada cuánto/, litis: /separá los gastos y pericias/, renta: /una renta por el uso/, plazo: /hace falta el plazo/, diferencia: /quién cubre la diferencia/, casa: /ya aporta la vivienda/, venta: /no la venda mientras dura el juicio/ };
const marcados = (t: string, tipo = 'demanda') => {
  const avisos = controlarEscrito(t, { problema: { materia: 'familia' }, tipo, hoy: '2027-01-01' });
  return Object.entries(PUNTOS).filter(([, r]) => avisos.some((a) => r.test(a))).map(([k]) => k);
};

test('bien fundada no avisa nada', () => {
  assert.deepEqual(marcados(demanda()), []);
  assert.deepEqual(marcados(demanda({ vivienda: 'Pido ese máximo.' }), 'contestacion-demanda'), []);
});

test('avisa cada punto flojo por separado', () => {
  const ok = ' Pido que la cuota se actualice por el índice de precios al consumidor.';
  assert.deepEqual(marcados(demanda({ compensacion: 'El demandado conserva su taller y sus bienes. Gana con factura de ganancia neta.' })), ['empezo']);
  assert.deepEqual(marcados(demanda({ alimentos: `Corresponde que el padre pague la totalidad del gasto denunciado.${ok}` })), ['todo']);
  assert.deepEqual(marcados(demanda({ alimentos: `Tiene un taller, con ingresos de unos $3.000.000 por mes.${ok}` })), ['ingresos']);
  assert.deepEqual(marcados(demanda({ alimentos: `Tiene un taller, con ingresos netos de unos $3.000.000 por mes.${ok}` })), []);
  assert.deepEqual(marcados(demanda({ alimentos: 'Pido que la cuota se actualice periódicamente. La cuota representa el 20% de los ingresos.' })), ['indice']);
  assert.deepEqual(marcados(demanda({ alimentos: 'Pido una cuota del 20% de sus ingresos.' })), []);
  assert.deepEqual(marcados(demanda({ alimentos: `Pido litisexpensas para los gastos del juicio, con la pericia de tasación.${ok}` })), ['litis']);
  assert.deepEqual(marcados(demanda({ alimentos: `Pido litisexpensas solo para los gastos del reclamo de alimentos.${ok}` })), []);
  assert.deepEqual(marcados(demanda({ vivienda: 'Pido el plazo máximo de dos años. No corresponde una renta compensatoria.' })), ['plazo']);
  assert.deepEqual(marcados(demanda({ vivienda: 'Pido un plazo de dos años porque el hijo termina la escuela.' })), ['renta']);
});

test('avisa si no explica la cuota menor que el gasto ni la casa que pone la otra parte', () => {
  const con = (x: string) => marcados(demanda({ alimentos: `Pido una cuota definitiva del 50% de la canasta de crianza, hoy unos $400.000. ${x}` }));
  assert.deepEqual(con('El gasto mensual es de $600.000.'), ['diferencia']);
  assert.deepEqual(con('El gasto mensual es de $600.000. La diferencia entre ese gasto y la cuota la cubro yo.'), []);
  assert.deepEqual(con('El gasto mensual es de $400.000. Está a su nombre la casa en la que vivimos.'), ['casa']);
  assert.deepEqual(con('El gasto mensual es de $400.000 y no incluye la vivienda. Está a su nombre la casa en la que vivimos.'), []);
});

test('avisa si la casa es de la otra parte y no se pide que no la venda durante el juicio', () => {
  const con = (x: string) => marcados(demanda({ vivienda: `La casa figura solamente a nombre del demandado, que amenazó con cambiar las cerraduras. ${x}` })).includes('venta');
  assert.equal(con('Pido que no se enajene durante el plazo de la atribución.'), true);
  assert.equal(con('Pido que no la venda ni la grave hasta la sentencia.'), false);
  assert.equal(con('Pido la anotación de litis.'), false);
});

test('un reclamo que no está en el objeto no se controla', () => {
  assert.deepEqual(marcados(demanda({ objeto: 'una cuota alimentaria', compensacion: 'Nada.', vivienda: 'Nada.' })), []);
});
