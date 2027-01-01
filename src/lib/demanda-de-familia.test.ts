import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { articulosDeCautelar, bloqueDeFamilia } from '../../supabase/functions/_shared/demanda-de-familia';
import { bloqueDeFeria } from '../../supabase/functions/_shared/feria';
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

// --- Feria, monto abierto, mediación y vivienda. Caso inventado. ---

const conMontos = (objeto: string, petitorio: string, medio = '') =>
  `PROMUEVE DEMANDA\n\nI. OBJETO\n\n${objeto}\n\nII. HECHOS\n\nVivo en Ushuaia. ${medio}\n\nIII. PETITORIO\n\n${petitorio}`;
const avisa = (t: string, hoy = '2027-01-05') => controlarEscrito(t, { problema: { materia: 'Familia' }, tipo: 'demanda', hoy }).join('\n');

test('en feria, lo urgente lleva el pedido de habilitación', () => {
  const t = conMontos('Pido una medida cautelar.', 'Dicte la medida cautelar.');
  assert.match(avisa(t), /Hoy es feria judicial/);
  assert.doesNotMatch(avisa(t, '2027-03-05'), /feria/);
  const pide = 'Pido una medida cautelar y que se habilite la feria judicial.';
  assert.doesNotMatch(avisa(conMontos(pide, pide)), /feria/);
  assert.match(avisa(conMontos(pide, 'Dicte la medida cautelar.')), /habilitación de la feria.*falta en el petitorio/);
  assert.match(bloqueDeFeria('2027-01-05'), /feria judicial de enero/);
  assert.match(bloqueDeFeria('2027-07-15'), /coincidieran con ella/);
  assert.equal(bloqueDeFeria('2027-04-10'), '');
});

test('«en más o en menos» va también en el objeto y en el petitorio', () => {
  const formula = 'Pido $5.000.000, o lo que en más o en menos resulte de la prueba.';
  assert.match(avisa(conMontos('Pido $5.000.000.', 'Condene a pagar $5.000.000.', formula)), /no lo dice en el objeto ni en el petitorio/);
  assert.match(avisa(conMontos(formula, 'Condene a pagar $5.000.000.', formula)), /no lo dice en el petitorio/);
  assert.doesNotMatch(avisa(conMontos(formula, formula, formula)), /tope/);
});

test('la mediación no se da por hecha con la fecha en blanco', () => {
  const mal = 'El formulario fue presentado el [completar: fecha de presentación del formulario de mediación].';
  assert.match(avisa(conMontos('x', 'x', mal)), /Da por hecha la mediación/);
  assert.doesNotMatch(avisa(conMontos('x', 'x', '[completar: si se hizo la mediación, cuándo se presentó el formulario y cómo terminó].')), /Da por hecha/);
});

test('en Tierra del Fuego avisa si la cuota se pide solo desde la demanda', () => {
  const ley = 'Pido la cautelar (Ley provincial N.º 147, art. 259).';
  const solo = 'Por ello pido que la cuota rija desde la demanda.';
  assert.match(avisa(conMontos('x', 'x', `${solo} ${ley}`)), /art\. 592\.1/);
  assert.doesNotMatch(avisa(conMontos('x', 'x', solo)), /592/);
  assert.doesNotMatch(avisa(conMontos('x', 'x', `Pido la cuota desde la presentación del formulario de mediación o desde la demanda, lo que ocurra primero. ${ley}`)), /592/);
});

test('si el hijo vive en la casa del otro, se dice qué pasa si tiene que dejarla', () => {
  const casa = 'Mi hijo y yo vivimos en la casa familiar, que está a nombre del demandado.';
  const t = (m: string) => conMontos('Pido una cuota alimentaria.', 'Fije la cuota alimentaria.', m);
  assert.match(avisa(t(casa)), /qué pasa con la cuota si tiene que dejarla/);
  assert.doesNotMatch(avisa(t(`${casa} Si mi hijo tuviera que dejar esa casa, pido que la cuota se ajuste.`)), /tiene que dejarla/);
});

test('un ingreso no se toma como el gasto del hijo, y el monto puede ir en su propio capítulo', () => {
  const t = `PROMUEVE DEMANDA\n\nI. OBJETO\n\nReclamo una compensación económica de $36.000.000 y el reembolso de $5.000.000.\n\nII. LA COMPENSACIÓN ECONÓMICA\n\nMi punto de partida era el de una empleada: tenía un ingreso propio. Nos separamos el 10/09/2026.\n\nIII. MONTO DE LA COMPENSACIÓN\n\nLa cuenta toma la diferencia de sueldos por 36 meses.\n\nIV. BENEFICIO\n\nNo puedo pagar los gastos del proceso: mi único ingreso es de $400.000 mensuales.\n\nV. PETITORIO\n\nCondene a pagar la compensación económica de $36.000.000 y el reembolso de $5.000.000.`;
  assert.doesNotMatch(avisa(t), /supera todo el gasto|no explica de dónde sale|cómo estaba tu cliente/);
});

test('lo que va en otra demanda no se toma como un pedido de esta', () => {
  const t = conMontos('Pido una cuota alimentaria.\n\nPor eso el uso de la vivienda, la compensación económica y el reembolso de lo gastado van por separado, sin que renuncie a ninguno.', 'Fije la cuota alimentaria.');
  assert.doesNotMatch(avisa(t, '2027-03-05'), /falta en el petitorio|exención de tasa/);
});

test('avisa si la comida sola supera la canasta de crianza', () => {
  const t = (comida: string) => conMontos('Pido una cuota alimentaria.', 'Fije la cuota alimentaria.', comida);
  assert.match(avisa(t('Gasto $2.000.000 en comida.')), /supera sola la canasta/);
  assert.match(avisa(t('Los gastos son:\nComida: $2.000.000')), /supera sola la canasta/);
  assert.doesNotMatch(avisa(t('Gasto $300.000 en comida.')), /supera sola/);
  assert.doesNotMatch(avisa(t('Mis hijos gastan $2.000.000 en comida.')), /supera sola/);
});

test('no alcanza con decir que el caso de un fallo es igual', () => {
  assert.match(avisa(conMontos('x', 'x', 'Es de otra provincia, pero el supuesto es análogo.')), /en qué se diferencia/);
  assert.doesNotMatch(avisa(conMontos('x', 'x', 'Allí la hija era mayor de edad y acá es un niño, con más razón.')), /en qué se diferencia/);
});

test('en Tierra del Fuego se propone el trámite y se pide el registro de deudores', () => {
  const caso = (reclama: string) => ({ tipo: 'demanda', materia: 'Familia', reclama, hechos: 'Son ex convivientes y tienen un hijo de 5 años.', ccyc: [] });
  const dinero = caso('Compensación económica');
  assert.match(bloqueDeFamilia(dinero, { jurisdiccion: 'tdf' }), /juicio ordinario/);
  for (const n of ['097', '335', '336']) assert.ok(articulosDeCautelar(dinero, 'tdf').includes(`ley-tdf-147-${n}`), n);
  assert.doesNotMatch(bloqueDeFamilia(dinero, { jurisdiccion: 'cordoba' }), /juicio ordinario|Ley provincial 531/);
  const cuota = bloqueDeFamilia(caso('Alimentos del hijo'), { jurisdiccion: 'tdf' });
  assert.match(cuota, /Registro de Deudores Alimentarios Morosos/);
  assert.doesNotMatch(cuota, /juicio ordinario/);
});
