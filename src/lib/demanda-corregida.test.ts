import assert from 'node:assert/strict';
import { test } from 'node:test';

import { aplicarCambio, deshacerCambio } from '../../supabase/functions/_shared/dialogo';
import { SISTEMA_ESCRITO } from '../../supabase/functions/_shared/dialogo-pedido';
import { llevaTasa } from '../../supabase/functions/_shared/tasa';
import { acortarCitas, acortarEnElEscrito, citasEnOrden } from './citas-cortas';
import { controlarEscrito } from './control-escrito';
import { ponerDato } from './escritos/completar';
import type { FuenteProblema } from './tipos';

const control = (t: string, tipo = 'demanda') => controlarEscrito(t, { problema: { materia: 'familia' }, tipo, hoy: '2026-12-10' });
const con = (t: string, r: RegExp, tipo?: string) => control(t, tipo).filter((x) => r.test(x));

const escrito = ({ suma = 'PROMUEVE DEMANDA', objeto = 'una cuota alimentaria', capitulo = 'HECHOS', cuerpo = 'Tenemos un hijo.', petitorio = 'Fije la cuota alimentaria' } = {}) =>
  `${suma}\nSeñor Juez:\n\nI. OBJETO\nVengo a pedir ${objeto}.\n\nII. ${capitulo}\n${cuerpo}\n\nIII. PETITORIO\n1. ${petitorio}.`;

test('avisa el pedido que falta en el objeto o en el petitorio', () => {
  const r = /litisexpensas/;
  assert.equal(con(escrito(), /falta en/).length, 0);
  assert.match(con(escrito({ suma: 'PROMUEVE DEMANDA. LITISEXPENSAS', petitorio: 'Fije la cuota y las litisexpensas' }), r)[0], /en la suma y en el petitorio, y falta en el objeto/);
  assert.match(con(escrito({ capitulo: 'LITISEXPENSAS' }), r)[0], /en un capítulo propio, y falta en el objeto y en el petitorio/);
  assert.match(con(escrito({ objeto: 'las litisexpensas' }), r)[0], /en el objeto, y falta en el petitorio/);
  assert.equal(con(escrito({ objeto: 'las litisexpensas', petitorio: 'Haga lugar a la demanda en todas sus partes' }), r).length, 0);
  assert.equal(con(escrito({ objeto: 'las litisexpensas' }), /falta en/, 'contestacion-demanda').length, 0);
});

test('avisa los importes que no cierran', () => {
  const t = (reembolso: string, provisorios: string) => escrito({
    cuerpo: `Nos separamos el 10 de septiembre de 2026. Los gastos del hijo son de $500.000 por mes. Pido el reembolso de $${reembolso}. Pido una cuota alimentaria de $400.000 y alimentos provisorios por $${provisorios}.`,
  });
  const mal = control(t('1.600.000', '450.000'));
  assert.ok(mal.some((x) => /3 meses a \$500\.000 son \$1\.500\.000/.test(x)), mal.join('\n'));
  assert.ok(mal.some((x) => /provisorios \(\$450\.000\) superan/.test(x)), mal.join('\n'));
  assert.equal(con(t('750.000', '300.000'), /reembolso que pide|provisorios \(/).length, 0);
});

test('la compensación sin cuenta se avisa', () => {
  const t = (x: string) => escrito({ capitulo: 'COMPENSACIÓN ECONÓMICA', cuerpo: `Pido una compensación económica de $9.000.000${x}.` });
  assert.equal(con(t(''), /no explica de dónde sale/).length, 1);
  assert.equal(con(t(', que resulta de multiplicar un sueldo por treinta'), /no explica/).length, 0);
});

test('la duración se controla con la fecha de la separación', () => {
  const t = (anios: string) => escrito({ cuerpo: `Convivimos ${anios} años, desde el 5 de marzo de 2014. Nos separamos el 10 de abril de 2026.` });
  assert.equal(con(t('ocho'), /^Dice ocho/).length, 1);
  assert.equal(con(t('doce'), /^Dice/).length, 0);
});

test('un empleo provincial o municipal fueguino lleva la Caja provincial', () => {
  const t = (donde: string, mas = '') => escrito({ cuerpo: `Vivo en Ushuaia. Trabajo en ${donde}. Pido informes a ANSES${mas}.` });
  assert.match(con(t('la Municipalidad de Ushuaia'), /561/)[0], /Caja de Previsión Social de la Provincia/);
  assert.equal(con(t('el Ministerio de Salud de la Provincia'), /561/).length, 1);
  assert.equal(con(t('un comercio'), /561/).length, 0);
  assert.equal(con(t('la Municipalidad de Ushuaia', ' y a la Caja de Previsión Social'), /561/).length, 0);
});

test('la compensación paga tasa aunque los alimentos estén exentos', () => {
  const t = (cuerpo: string, objeto = 'una cuota alimentaria y una compensación económica de $10.000.000') => escrito({ objeto, petitorio: 'Haga lugar a la demanda en todas sus partes', cuerpo: `Vivo en Ushuaia. ${cuerpo}` });
  const exenta = 'La demanda está exenta de la tasa de justicia (Ley 162, art. 13).';
  assert.match(con(t(exenta), /art\. 13, inc\. i/)[0], /el 3%: serían \$300\.000, la mitad al iniciar/);
  assert.equal(con(t(exenta, 'una cuota alimentaria'), /inc\. i/).length, 0);
  assert.equal(con(t('Pido el beneficio de litigar sin gastos.'), /inc\. i/).length, 0);
  assert.equal(con(t(`${exenta} Por la compensación acompaño el pago de la tasa.`), /inc\. i/).length, 0);
  assert.equal(con(t(exenta).replace('Ushuaia', 'Mendoza'), /inc\. i/).length, 0);
});

test('a quien redacta se le separa lo exento de lo que paga', () => {
  const caso = { tipo: 'demanda', jurisdiccion: 'tdf', materia: 'familia (alimentos)', reclama: 'Cuota alimentaria; compensación por la convivencia' };
  assert.ok(llevaTasa(caso));
  for (const x of [{ jurisdiccion: 'mendoza' }, { materia: 'laboral' }, { reclama: 'Cuota alimentaria' }, { tipo: 'contestacion-demanda' }]) assert.ok(!llevaTasa({ ...caso, ...x }));
});

test('los incisos de una lista no son una afirmación', () => {
  assert.equal(con('Ofrezco: a) la partida; b) [completar: confirmar si hay recibos].', /da por cierto/).length, 0);
});

test('el dato entra con el artículo que pide la frase', () => {
  const casos = [
    ['Convivimos desde', '5 de junio de 2013', 'Convivimos desde el 5 de junio de 2013.'],
    ['Convivimos desde el', '5 de junio de 2013', 'Convivimos desde el 5 de junio de 2013.'],
    ['Convivimos desde', 'junio de 2013', 'Convivimos desde junio de 2013.'],
    ['Trabaja en', 'Poder Ejecutivo Provincial', 'Trabaja en el Poder Ejecutivo Provincial.'],
    ['Oficio a', 'Poder Ejecutivo Provincial', 'Oficio al Poder Ejecutivo Provincial.'],
    ['Recibo de', 'Banco Inventado', 'Recibo del Banco Inventado.'],
    ['Oficio a', 'Municipalidad de Ushuaia', 'Oficio a la Municipalidad de Ushuaia.'],
    ['Oficio a', 'ANSES', 'Oficio a ANSES.'],
    ['Trabaja en', 'el Banco Inventado', 'Trabaja en el Banco Inventado.'],
  ];
  for (const [antes, valor, queda] of casos) assert.equal(ponerDato(`${antes} [completar: dato].`, 'dato', valor), queda);
});

const norma = (n: number) => `Nacional, Código Civil y Comercial de la Nación (Ley 26.994), art. ${n}`;
const fuente = (n: number) => ({ id: `a${n}`, clase: 'Normativa', cita: norma(n), titulo: norma(n), pagina: null }) as FuenteProblema;

test('lo que suma la charla cita como el resto, y se puede deshacer', () => {
  const ya = acortarCitas(`Uno (${norma(509)}).\nDos (${norma(524)}).\nTres.`, [fuente(509), fuente(524)]);
  for (const citadas of [[fuente(509), fuente(524), fuente(526)], [fuente(509)]]) {
    const texto = citadas.length > 1 ? `Dos y medio (${norma(526)}).` : 'Dos y medio (Código Civil y Comercial de la Nación (Ley 26.994), art. 526).';
    const cambio = { accion: 'reemplazar' as const, antes: 'Tres.', texto, motivo: '', linea: 2, vez: 0 };
    const queda = { ...cambio, texto: acortarEnElEscrito(cambio, citadas, ya) };
    assert.equal(queda.texto, 'Dos y medio (CCyC, art. 526).');
    const nuevo = aplicarCambio(ya, queda)!;
    assert.equal(acortarEnElEscrito(cambio, citadas, nuevo), queda.texto);
    assert.equal(deshacerCambio(nuevo, queda), ya);
  }
});

test('al descargar, la norma va entera la primera vez', () => {
  const entera = 'Código Civil y Comercial de la Nación, CCyC';
  assert.equal(citasEnOrden(`A (CCyC, art. 1). B (${entera}, art. 2).`), `A (${entera}, art. 1). B (CCyC, art. 2).`);
  assert.equal(citasEnOrden('A (CCyC, art. 1).'), 'A (CCyC, art. 1).');
});

test('la charla propone, y lleva cada pretensión a todas sus partes', () => {
  assert.match(SISTEMA_ESCRITO, /nunca «agregué»/);
  assert.match(SISTEMA_ESCRITO, /en el objeto, en el capítulo que la funda y en el petitorio/);
});
