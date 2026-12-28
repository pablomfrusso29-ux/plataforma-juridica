import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Valores } from './bloques';
import { adaptar, armarLiquidacion, avisosDeLaLiquidacion, BLOQUES, CAMPOS, CUOTAS_IMPAGAS, NORMAS, seleccionPropuesta, type Seleccion } from './cuotas-impagas';
import { escribirFilas, filaSiguiente, leerFilas, leerMes, liquidar, mesesEnTexto } from './liquidacion';
import { ESCRITOS_POR_BLOQUES } from './por-bloques';

const HOY = '2026-12-28';
/** Caso inventado. */
const CASO: Valores = {
  caratula: 'Progenitora A c/ Progenitor B s/ alimentos', numero: '000/2023', cliente: 'Progenitora A', documento: '10.000.001', domicilio_real: 'Calle Uno 100', otra_parte: 'Progenitor B',
  letrado: 'Letrada C', matricula: '000', domicilio: 'Calle Tres 300', cuota_actual: '200000', vig_origen: 'sentencia', vig_fecha: '10/03/2024', vig_actualiza: 'Sí', vig_como: 'cada tres meses',
  pago_como: 'del 1 al 10 de cada mes, por depósito', cuotas: '08/2026|250.000|\n09/2026|250.000|100.000\n10/2026|280.000,50|0', prueba_pagos: 'los movimientos de la cuenta',
  intereses: '45000', intereses_hasta: '20/12/2026', tasa: 'activa del Banco de Tierra del Fuego', emb_conoce: 'Sí', emb_bienes: 'el automóvil dominio AA000AA', empleador: 'el Comercio E, de Calle Cinco 500',
  med_atrasos: 'ya fue intimado en marzo', med_medida: 'la suspensión de su licencia deportiva', med_motivo: 'no afecta su trabajo', documentos: 'informe de dominio',
};
const COMBINACIONES = Array.from({ length: 2 ** BLOQUES.length }, (_, n) => Object.fromEntries(BLOQUES.map((b, i) => [b.id, !!(n & (1 << i))])) as Seleccion);
const NADA = COMBINACIONES[0];
const TODO = COMBINACIONES.at(-1)!;
const textos = (v: Valores, s: Seleccion) => avisosDeLaLiquidacion(v, s, HOY).map((a) => a.texto).join('\n');
const meses = (...m: string[]) => m.map((x) => `${x}|100|`).join('\n');

test('con todos los datos no queda nada por completar ni restos de la plantilla', () => {
  for (const s of COMBINACIONES)
    for (const extra of [{}, { vig_actualiza: 'No', emb_conoce: 'No', vig_origen: 'convenio homologado', cuotas: '10/2026|100|' }] as Valores[]) {
      const r = armarLiquidacion({ ...CASO, ...extra }, s);
      assert.deepEqual(r.faltan, []);
      assert.doesNotMatch(r.cuerpo, /[{}[\]|]|undefined|completar|\b(de|a) el |\.\.|,,| {2}/);
    }
});

test('todo campo obligatorio se usa', () => {
  const usados = new Set([{}, { vig_actualiza: 'Sí', emb_conoce: 'Sí', cuotas: '10/2026|100|' }].flatMap((v) => armarLiquidacion(v as Valores, TODO).faltan));
  assert.deepEqual(CAMPOS.filter((c) => !/opcional|Cómo te presentás/.test(c.etiqueta) && !usados.has(c.clave)).map((c) => c.clave), []);
});

test('solo cita normas de la lista cotejada, y cita todas', () => {
  const vistas = new Set<string>();
  for (const p of [CASO, { ...CASO, emb_conoce: 'No', presentacion: 'Como apoderado' }].flatMap((v) => armarLiquidacion(v, TODO).renglones.flatMap((r) => r.partes))) {
    if (p.tipo === 'texto') assert.doesNotMatch(p.texto, /\barts?\./);
    if (p.tipo !== 'norma') continue;
    vistas.add(p.norma);
    const n = NORMAS[p.norma];
    assert.ok(p.texto.startsWith(`art. ${n.ccyc ?? Number(n.ley!.articulo.slice(-3))}`), `${p.texto} no es ${p.norma}`);
  }
  assert.deepEqual([...vistas].sort(), Object.keys(NORMAS).sort());
});

test('los saldos y el total cierran', () => {
  const { capital, impagas } = liquidar(CASO.cuotas);
  assert.equal(capital, 680000.5);
  assert.deepEqual(impagas.map((c) => c.saldo), [250000, 150000, 280000.5]);
  const t = armarLiquidacion(CASO, TODO).cuerpo;
  assert.match(t, /Septiembre de 2026: cuota \$ 250\.000, pagado \$ 100\.000, saldo \$ 150\.000\./);
  assert.match(t, /El capital suma \$ 680\.000,50\. Los intereses suman \$ 45\.000,.*El total es de \$ 725\.000,50\./);
  assert.equal(t.match(/\$ 725\.000,50/g)!.length, 4);
  assert.match(t, /Progenitor B no pagó las cuotas de agosto y octubre de 2026, y pagó solo en parte la cuota de septiembre de 2026/);
  assert.equal(liquidar('01/2026|0,1|\n02/2026|0,2|').capital, 0.3);
});

test('un renglón que no se entiende deja la cuenta sin cerrar', () => {
  const v = { ...CASO, cuotas: `${CASO.cuotas}\n13/2026|100|` };
  assert.ok(armarLiquidacion(v, NADA).faltan.includes('cuotas'));
  assert.doesNotMatch(armarLiquidacion(v, NADA).cuerpo, /El capital suma \$/);
  assert.match(textos(v, NADA), /Hay un renglón sin completar/);
  assert.ok(armarLiquidacion({ ...CASO, cuotas: '' }, NADA).faltan.includes('cuotas'));
});

test('cuenta las cuotas para el Registro como dice la ley', () => {
  const casos: [string, boolean][] = [
    [meses('01/2026', '02/2026'), false],
    [meses('12/2025', '01/2026', '02/2026'), true],
    [meses('01/2026', '03/2026', '05/2026', '07/2026'), false],
    [meses('01/2026', '03/2026', '05/2026', '07/2026', '09/2026'), true],
    [meses('01/2024', '07/2024', '01/2025', '07/2025', '01/2026'), true],
    [meses('01/2024', '07/2024', '01/2025', '07/2025', '02/2026'), false],
    [meses('02/2026', '02/2026', '02/2026'), false],
    ['01/2026|100|100\n02/2026|100|\n03/2026|100|', false],
  ];
  for (const [cuotas, va] of casos) assert.equal(seleccionPropuesta({ cuotas }).reg, va, cuotas);
  assert.match(armarLiquidacion(CASO, TODO).cuerpo, /adeuda 3 cuotas consecutivas/);
  assert.match(armarLiquidacion({ ...CASO, cuotas: casos[3][0] }, TODO).cuerpo, /adeuda 5 cuotas alternadas/);
  assert.match(armarLiquidacion({ ...CASO, cuotas: `${casos[1][0]}\n${meses('06/2026')}` }, TODO).cuerpo, /adeuda 4 cuotas, 3 de ellas consecutivas/);
  assert.match(textos({ ...CASO, cuotas: casos[0][0] }, TODO), /no se llega/);
});

test('avisa lo que hay que revisar', () => {
  assert.equal(textos(CASO, TODO), '');
  assert.match(textos({ ...CASO, cuotas: meses('12/2024') }, NADA), /Una cuota tiene dos años o más.*prescripción/);
  assert.doesNotMatch(textos({ ...CASO, cuotas: meses('01/2025') }, NADA), /prescripción/);
  assert.match(textos({ ...CASO, cuotas: meses('10/2026', '10/2026') }, NADA), /repetido/);
  assert.match(textos({ ...CASO, cuotas: '10/2026|100|150' }, NADA), /supera la cuota/);
  assert.match(textos({ ...CASO, cuotas: meses('01/2027') }, NADA), /todavía no llegaron/);
  assert.match(textos({ ...CASO, intereses: 'muchos' }, NADA), /monto en pesos/);
});

test('sin bienes conocidos pide la inhibición y no el embargo', () => {
  const r = armarLiquidacion({ ...CASO, emb_conoce: 'No' }, TODO);
  assert.doesNotMatch(`${r.sumilla} ${r.cuerpo}`, /el embargo|Y EMBARGO/);
  assert.match(r.cuerpo, /Si no paga, se ordene la inhibición general/);
  assert.doesNotMatch(armarLiquidacion(CASO, NADA).cuerpo, /embargo|sueldo|Registro|Se disponga/);
});

test('la planilla se guarda y sigue con el mes que corresponde', () => {
  const filas = leerFilas(CASO.cuotas);
  assert.equal(escribirFilas(filas), CASO.cuotas);
  assert.deepEqual(filaSiguiente([{ mes: '12/2025', cuota: '100', pagado: '50' }]), { mes: '01/2026', cuota: '100', pagado: '' });
  // Un renglón recién agregado y vacío no se pierde.
  assert.equal(leerFilas(escribirFilas([{ mes: '', cuota: '', pagado: '' }])).length, 1);
  assert.equal(mesesEnTexto(['11/2025', '12/2025', '01/2026', '03/2026', '04/2026'].map((m) => leerMes(m)!)), 'noviembre de 2025 a enero de 2026 y marzo y abril de 2026');
});

test('toma la cuota del pedido de aumento o del convenio', () => {
  assert.equal(adaptar({ cuota_actual: '200000', cuota: '500000', vig_fecha: '10/03/2024' }).cuota_actual, '200000');
  const t = adaptar({ cuota: '500000', cuota_dia: '10', cuota_medio: 'transferencia', actualizacion: 'cada tres meses' });
  assert.deepEqual([t.cuota_actual, t.vig_origen, t.pago_como], ['500000', 'convenio homologado', 'del 1 al 10 de cada mes, por transferencia']);
});

test('está en la lista de escritos y se ofrece en los casos de alimentos', () => {
  const e = ESCRITOS_POR_BLOQUES.find((x) => x.modelo === CUOTAS_IMPAGAS.modelo)!;
  assert.ok(e.corresponde({ titulo: 'Alimentos', materia: 'Familia' }));
  assert.ok(e.enExpediente);
});
