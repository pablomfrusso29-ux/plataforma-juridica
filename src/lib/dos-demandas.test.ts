import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { articulosDeCautelar, bloqueDeFamilia } from '../../supabase/functions/_shared/demanda-de-familia';
import { reclamosAparte, reclamosDelEscrito } from '../../supabase/functions/_shared/estrategia-del-escrito';
import { normasDeBase } from '../../supabase/functions/_shared/normas-de-base';

import { COMO_SIEMPRE } from './como-se-hace';
import { controlarEscrito } from './control-escrito';
import { indicacionesDelEscrito } from './pedido-escrito';
import { caminoConLasDos, conReclamos, demandasDelCaso, escritosALaVista, montosDelEscrito, REEMBOLSO, repartoDelEscrito } from './reclamos';
import { gastoDeEscrito } from './saldoIA';
import type { Problema } from './tipos';

// Caso inventado: una unión convivencial que terminó, con un hijo.
const HOY = '2027-01-04';
const lista = (...nombres: string[]) => ({ lista: nombres.map((nombre) => ({ nombre, conviene: '', plazo: '' })), junto: '', aparte: '', orden: '' });
const p = (extra: Partial<Problema> = {}) =>
  ({ titulo: 'Ruptura de la convivencia', materia: 'Familia', pretension: null, hechos: 'Fueron convivientes y tienen un hijo de 7 años.', estrategia: [], decisiones: {}, plazo_sugerido: null, lado: 'particular', camino: 'judicial', reclamos: lista('Alimentos', 'Compensación económica', 'Uso de la vivienda'), ...extra }) as Problema;
const camino = { escrito: 'demanda', paso: 'Demandar' };
const salen = (extra: Partial<Problema> = {}, c: { escrito: string; paso: string; reclamos?: string[] } = camino, monto = false) => demandasDelCaso(p(extra), c, HOY, monto);

test('los alimentos van en una demanda y lo demás, con el reembolso, en otra', () => {
  const otros = ['Compensación económica', 'Uso de la vivienda', REEMBOLSO];
  assert.deepEqual(salen(), [{ van: ['Alimentos'], no: otros }, { van: otros, no: ['Alimentos'] }]);
  // Con un análisis sin reclamos separados, los nombres salen de lo que se pide.
  assert.deepEqual(salen({ reclamos: null, pretension: 'Cuota alimentaria, compensación y quedarse en la casa' })?.map((x) => x.van), [['Alimentos'], otros]);
  // Las litisexpensas son de los alimentos, y un reembolso que ya está no se repite.
  assert.deepEqual(salen({ reclamos: lista('Litisexpensas', 'Reembolso de alimentos pagados', 'Alimentos provisorios') })?.map((x) => x.van), [['Litisexpensas', 'Alimentos provisorios'], ['Reembolso de alimentos pagados']]);
});

test('sale una sola si no hay qué separar', () => {
  assert.equal(salen({}, { ...camino, reclamos: ['Alimentos'] }), null);
  assert.deepEqual(salen({ reclamos: null, pretension: 'Cuota alimentaria' }, camino, true)?.[1].van, [REEMBOLSO]);
  assert.equal(salen({}, { ...camino, reclamos: ['Compensación económica', 'Uso de la vivienda'] }), null);
  assert.equal(salen({}, { escrito: 'carta-documento', paso: 'Intimar' }), null);
  assert.equal(salen({ camino: 'contestacion_demanda' }), null);
  assert.equal(salen({ materia: 'Laboral', reclamos: null, pretension: 'Compensación por alimentos' }), null);
  assert.equal(salen({ reclamos: null, pretension: 'Reducir la cuota alimentaria y el uso de la vivienda' }), null);
});

test('si el paso pide solo los alimentos, el reembolso queda con los otros reclamos', () => {
  const uno = (reclamos: string[], extra: Partial<Problema> = {}) => repartoDelEscrito(p(extra), { ...camino, reclamos }, HOY);
  assert.deepEqual(uno(['Alimentos']), { van: ['Alimentos'], no: ['Compensación económica', 'Uso de la vivienda', REEMBOLSO] });
  assert.equal(salen({}, { ...camino, reclamos: ['Alimentos'] }, true), null);
  assert.deepEqual(montosDelEscrito(uno(['Alimentos'])!), ['cuota', 'provisorios']);
  assert.ok(uno(['Compensación económica', 'Uso de la vivienda'])!.van.includes(REEMBOLSO));
  assert.ok(uno(['Uso de la vivienda'])!.no.includes(REEMBOLSO));
  // Todo junto, sin hijos o ya separado en el análisis: no se toca.
  assert.deepEqual(uno(['Alimentos', 'Compensación económica', 'Uso de la vivienda'])!.no, []);
  assert.deepEqual(uno(['Alimentos'], { hechos: 'Los cónyuges se separaron.' })!.no, ['Compensación económica', 'Uso de la vivienda']);
  assert.deepEqual(uno(['Alimentos'], { reclamos: lista('Alimentos', 'Reembolso de gastos') })!.no, ['Reembolso de gastos']);
});

test('las dos demandas vienen elegidas aunque el primer paso sea solo de alimentos', () => {
  const paso = (titulo: string, escrito: string | null, ...reclamos: string[]) => ({ paso: titulo, escrito, reclamos });
  const primero = { escrito: 'demanda', paso: 'Pedir alimentos' };
  const con = (...estrategia: ReturnType<typeof paso>[]) => caminoConLasDos(p({ estrategia }), primero, HOY) as { reclamos?: string[] };
  const alimentos = paso('Pedir alimentos', 'demanda', 'Alimentos');
  const todos = ['Alimentos', 'Compensación económica', 'Uso de la vivienda'];
  assert.deepEqual(con(alimentos, paso('Demandar', 'demanda', 'Compensación económica', 'Uso de la vivienda')).reclamos, todos);
  // Sin escrito dicho, va en la demanda; si el análisis propuso intimar antes, no.
  assert.deepEqual(con(alimentos).reclamos, todos);
  assert.deepEqual(con(alimentos, paso('Intimar', 'carta-documento', 'Compensación económica')).reclamos, ['Alimentos', 'Uso de la vivienda']);
  // Sin nada que separar, el camino queda como estaba.
  assert.equal(con(alimentos, paso('Intimar', 'carta-documento', 'Compensación económica', 'Uso de la vivienda')), primero);
  assert.deepEqual(caminoConLasDos(p(), { escrito: 'carta-documento', paso: 'Intimar' }, HOY), { escrito: 'carta-documento', paso: 'Intimar' });
});

const indicaciones = (i: 0 | 1) => indicacionesDelEscrito({ titulo: 'Ruptura', materia: 'Familia', contraargumentos: [] }, 'demanda', conReclamos(COMO_SIEMPRE, salen()![i]));
const bloque = (i: 0 | 1, jurisdiccion = 'tdf') => {
  const reclama = reclamosDelEscrito(indicaciones(i))!.join('\n');
  const caso = { tipo: 'demanda', materia: 'Familia', reclama, hechos: p().hechos!, ccyc: [] };
  return { caso, normas: normasDeBase(caso).map((n) => n.articulo), texto: bloqueDeFamilia(caso, { aparte: reclamosAparte(indicaciones(i)), jurisdiccion }) };
};

test('cada demanda recibe solo lo suyo', () => {
  assert.deepEqual(reclamosAparte(indicaciones(0)), salen()![0].no);
  assert.deepEqual(reclamosAparte('Reclamos de este escrito: Alimentos. Van todos: cada uno con su punto.'), []);

  const a = bloque(0);
  for (const r of [/van solos en este escrito/, /no se pide acá: es un crédito/, /canasta de crianza/, /en representación del hijo/, /art\. 710/]) assert.match(a.texto, r);
  assert.doesNotMatch(a.texto, /Compensación económica\.|Uso de la vivienda\.|Medida cautelar|por derecho propio y no/);
  for (const n of [103, 543, 661, 710]) assert.ok(a.normas.includes(n), String(n));
  assert.ok(!a.normas.includes(524) && !a.normas.includes(526));
  // Desde cuándo se debe la cuota: en Tierra del Fuego, desde el formulario de mediación.
  assert.deepEqual(articulosDeCautelar(a.caso, 'tdf'), ['ley-tdf-147-592']);
  assert.match(a.texto, /art\. 592\.1.*lo que ocurra primero/);
  assert.doesNotMatch(bloque(0, 'mendoza').texto, /592|formulario/);
  assert.match(bloque(0, 'mendoza').texto, /arts\. 548 y 669/);
  assert.deepEqual(articulosDeCautelar(a.caso, 'mendoza'), []);

  const b = bloque(1);
  for (const r of [/van en otra demanda/, /trayectoria laboral/, /por derecho propio y no en representación/, /Ley provincial 147: el art\. 258/, /226\.1/]) assert.match(b.texto, r);
  assert.doesNotMatch(b.texto, /^Alimentos\.|^Litisexpensas\./m);
  for (const n of [103, 524, 526, 669]) assert.ok(b.normas.includes(n), String(n));
  assert.ok(!b.normas.includes(544));
  for (const n of ['257', '258', '259']) assert.ok(articulosDeCautelar(b.caso, 'tdf').includes(`ley-tdf-147-${n}`), n);
  assert.match(b.texto, /mientras dure el juicio no la venda/);
  // En otra provincia, la cautelar va sin las normas fueguinas.
  assert.match(bloque(1, 'mendoza').texto, /Medida cautelar/);
  assert.doesNotMatch(bloque(1, 'mendoza').texto, /Ley provincial 147/);
  assert.deepEqual(articulosDeCautelar(b.caso, 'mendoza'), []);
});

test('cada demanda lleva sus montos, y se avisa lo que gastan las dos', () => {
  const [a, b] = salen()!;
  assert.deepEqual(montosDelEscrito(a), ['cuota', 'provisorios']);
  assert.deepEqual(montosDelEscrito(b), ['reembolso', 'compensacion']);
  assert.deepEqual(montosDelEscrito({ van: ['Alimentos'], no: ['Uso de la vivienda'] }), ['cuota', 'provisorios', 'reembolso']);
  assert.equal(montosDelEscrito({ van: ['Alimentos', 'Uso de la vivienda'], no: [] }), null);
  assert.equal(montosDelEscrito(undefined), null);
  const una = gastoDeEscrito('demanda', 'Demanda', 'Familia');
  assert.equal(gastoDeEscrito('demanda', 'Demanda', 'Familia', 2).creditos, una.creditos * 2);
});

test('las dos demandas quedan a la vista y el borrador que las juntaba no', () => {
  const e = (id: string, i: string | null, presentado_el: string | null = null, tipo = 'demanda') => ({ id, tipo, indicaciones: i, presentado_el });
  const xs = [e('a2', indicaciones(0)), e('b', indicaciones(1)), e('a1', indicaciones(0)), e('junta', null), e('vieja', null, '2026-12-01'), e('carta', null, null, 'carta-documento')];
  assert.deepEqual(escritosALaVista(xs, 'a2').map((x) => x.id), ['a2', 'b', 'vieja', 'carta']);
  assert.ok(escritosALaVista(xs, 'junta').some((x) => x.id === 'junta'));
});

const avisos = (objeto: string, tipo = 'demanda') =>
  controlarEscrito(`PROMUEVE DEMANDA\n\nI. OBJETO\n${objeto}\n\nII. PETITORIO\nHaga lugar a la demanda.`, { problema: { materia: 'familia' }, tipo, hoy: HOY }).filter((x) => x.includes('543'));

test('avisa si una demanda junta los alimentos con otra cosa', () => {
  assert.equal(avisos('Vengo a pedir una cuota alimentaria y una compensación económica.').length, 1);
  assert.equal(avisos('Vengo a pedir una cuota alimentaria.').length, 0);
  assert.equal(avisos('Vengo a pedir una compensación económica. Los alimentos del hijo se reclaman por separado.').length, 0);
  assert.equal(avisos('Vengo a contestar una cuota alimentaria y una compensación económica.', 'contestacion-demanda').length, 0);
});

test('el análisis y la redacción lo saben', () => {
  assert.match(readFileSync('supabase/functions/analizar-consulta/index.ts', 'utf8'), /Los alimentos no se acumulan a otra pretensión \(Código Civil y Comercial, art\. 543\)/);
  const f = readFileSync('supabase/functions/redactar-escrito/index.ts', 'utf8');
  for (const x of ['aparte: reclamosAparte(e.indicaciones)', 'articulosDeCautelar(reclamo, jurisdiccion)']) assert.ok(f.includes(x), x);
});

test('si el cliente no quiere discutir los alimentos, no se arma esa demanda', () => {
  const hechos = 'Tienen un hijo de 7 años. Él le pasa 500000 pesos por mes por transferencia. La cliente dice que por ahora no quiere discutir ese monto porque le alcanza.';
  const divorcio = p({ titulo: 'Divorcio', hechos, reclamos: lista('Divorcio', 'Atribución de vivienda', 'Alimentos') });
  const elegido = caminoConLasDos(divorcio, camino, HOY);
  assert.equal(demandasDelCaso(divorcio, elegido, HOY, false), null);
  const esperado = { van: ['Divorcio', 'Atribución de vivienda'], no: ['Alimentos'] };
  assert.deepEqual(repartoDelEscrito(divorcio, elegido, HOY), esperado);
  // Si el abogado los tilda, van.
  assert.deepEqual(demandasDelCaso(divorcio, { ...camino, reclamos: ['Divorcio', 'Alimentos'] }, HOY, false)?.[0].van, ['Alimentos']);
  // La propuesta reguladora igual dice qué se paga (CCyC, art. 439).
  const bloque = bloqueDeFamilia({ tipo: 'demanda', materia: 'Familia', reclama: 'Divorcio; Atribución de vivienda', hechos, ccyc: [] }, { aparte: ['Alimentos'] });
  assert.match(bloque, /propuesta reguladora igual tiene que decir/);
  assert.doesNotMatch(bloque, /se reclaman por separado\.$/m);
});

test('por un despido se demanda todo junto, aunque el paso nombre un solo reclamo', () => {
  const pasos = [{ paso: 'Demandar', detalle: null, escrito: 'demanda', cuando: 'proximos', vence: false, decision: false, opciones: [], solo_con: null, reclamos: ['Despido'] }];
  const de = (titulo: string) => repartoDelEscrito(p({ titulo, materia: 'Laboral', hechos: 'Lo echaron.', estrategia: pasos as unknown as Problema['estrategia'], reclamos: lista('Despido', 'Horas extras') }), camino, HOY);
  assert.deepEqual(de('Despido sin causa'), { van: ['Despido', 'Horas extras'], no: [] });
  assert.deepEqual(de('Sueldos')?.van, ['Despido']);
});
