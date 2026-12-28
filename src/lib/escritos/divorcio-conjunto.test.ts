import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Valores } from './bloques';
import { adaptar, armarPeticion, avisosDeLaPeticion, BLOQUES, CAMPOS, DIVORCIO_CONJUNTO, NORMAS, seleccionPropuesta, type Seleccion } from './divorcio-conjunto';
import { ESCRITOS_POR_BLOQUES } from './por-bloques';

const HOY = '2026-12-28';
/** Caso inventado. */
const CASO: Valores = {
  cliente: 'Persona A', documento: '10.000.001', domicilio_real: 'Calle Uno 100', otra_parte: 'Persona B', documento_otra: '10.000.002', domicilio_otra: 'Calle Dos 200',
  patrocinio: 'El mismo para los dos', letrado: 'Letrada C', matricula: '000', domicilio: 'Calle Tres 300', letrado_otra: 'Letrado D', matricula_otra: '001', constituido_otra: 'Calle Cuatro 400',
  matrimonio_fecha: '10/03/2012', matrimonio_lugar: 'Ushuaia', separacion_fecha: '01/02/2026', competencia: 'Cónyuge B', ciudad: 'Ushuaia',
  hijos_menores: 'Tienen', hijos_como: 'los hijos', hijos: 'Niña Uno, DNI 50.000.001, de 9 años; Niño Dos, DNI 50.000.002, de 7 años',
  vivienda_como: 'Uno se queda', vivienda_domicilio: 'Calle Uno 100', vivienda_para: 'Cónyuge A', vivienda_plazo: 'cinco años', vivienda_vender: 'Sí', vivienda_renta: '100000',
  cuidado_modo: 'Compartido indistinto', reside_con: 'Cónyuge A', cuidado_dias: 'los martes y jueves', cuidado_periodo: 'una semana', cuidado_fechas: 'por mitades',
  paga: 'Cónyuge B', cuota: '500000', cuota_dia: '10', cuota_medio: 'transferencia', actualizacion: 'cada tres meses por el índice de precios al consumidor', extraordinarios: 'por mitades',
  bienes_como: 'Se dividen ahora', bienes: 'Vivienda, matrícula 000\nAutomóvil, dominio AA000AA', bienes_a: 'la vivienda', bienes_b: 'el automóvil', diferencia: '9000000', diferencia_pago: 'por Persona A, en seis cuotas',
  deudas: 'el préstamo del automóvil', deudas_cargo: 'Cónyuge B', prueba_bienes: 'el título de la vivienda',
  comp_como: 'Se acuerda una', comp_paga: 'Cónyuge B', comp_monto: '3000000', comp_pago: 'en una vez', gar_que: 'el pago de la diferencia', gar_quien: 'Cónyuge A', gar_cual: 'una hipoteca', documentos: 'certificado de domicilio',
};
const VARIANTES: Valores[] = [
  {},
  { patrocinio: 'Uno para cada uno', hijos_menores: 'No tienen', vivienda_como: 'Ninguno la pide', cuidado_modo: 'Compartido alternado', bienes_como: 'No hay bienes', comp_como: 'Ninguno la reclama' },
  { hijos_como: 'la hija', vivienda_vender: 'No', vivienda_renta: '', bienes_como: 'Se dividen después' },
  { bienes: 'Un automóvil.', diferencia: '', deudas: '', documentos: '' },
];
const COMBINACIONES = Array.from({ length: 2 ** BLOQUES.length }, (_, n) => Object.fromEntries(BLOQUES.map((b, i) => [b.id, !!(n & (1 << i))])) as Seleccion);
const TODO = COMBINACIONES.at(-1)!;
const textos = (v: Valores, s: Seleccion) => avisosDeLaPeticion(v, s, HOY).map((a) => a.texto).join('\n');

test('con todos los datos no queda nada por completar ni restos de la plantilla', () => {
  for (const s of COMBINACIONES)
    for (const extra of VARIANTES) {
      const r = armarPeticion({ ...CASO, ...extra }, s);
      assert.deepEqual(r.faltan, []);
      assert.doesNotMatch(r.cuerpo, /[{}[\]|]|undefined|completar|\b(de|a) el |\.\.|,,| {2}/);
    }
});

test('todo campo obligatorio se usa y se pide solo cuando está a la vista', () => {
  const usados = new Set<string>();
  const elecciones = Object.fromEntries(CAMPOS.filter((c) => c.opciones).map((c) => [c.clave, c.opciones!]));
  for (const i of [0, 1, 2, 3])
    for (const extra of [{}, { diferencia: 'x', deudas: 'x' }] as Valores[]) {
      const v: Valores = { ...Object.fromEntries(['patrocinio', 'hijos_menores', 'vivienda_como', 'cuidado_modo', 'bienes_como', 'comp_como'].map((c) => [c, elecciones[c][i] ?? ''])), ...extra };
      const { faltan } = armarPeticion(v, TODO);
      for (const f of faltan) {
        usados.add(f);
        // La propuesta saca los bloques de los hijos si no hay.
        if (f !== 'hijos_como') assert.ok(DIVORCIO_CONJUNTO.campoVisible(CAMPOS.find((c) => c.clave === f)!, v), `${f} falta pero no se ve`);
      }
    }
  assert.deepEqual(CAMPOS.filter((c) => !/opcional/.test(c.etiqueta) && !usados.has(c.clave)).map((c) => c.clave), []);
});

test('solo cita normas de la lista cotejada, y cita todas', () => {
  const vistas = new Set<string>();
  for (const p of VARIANTES.flatMap((e) => armarPeticion({ ...CASO, ...e }, TODO).renglones.flatMap((r) => r.partes))) {
    if (p.tipo === 'texto') assert.doesNotMatch(p.texto, /\barts?\./);
    if (p.tipo !== 'norma') continue;
    vistas.add(p.norma);
    assert.ok(p.texto.startsWith(`art. ${NORMAS[p.norma].ccyc}`));
  }
  assert.deepEqual([...vistas].sort(), Object.keys(NORMAS).sort());
});

test('cada obligación queda a nombre de quien corresponde', () => {
  const t = armarPeticion(CASO, TODO).cuerpo;
  assert.match(t, /competente porque Persona B vive en Ushuaia/);
  assert.match(t, /se atribuye a Persona A por cinco años/);
  assert.match(t, /residencia principal con Persona A .*Estarán con Persona B los martes/);
  assert.match(t, /Persona B pagará una cuota mensual de \$ 500\.000, del 1 al 10/);
  assert.match(t, /Persona B pagará a Persona A una compensación económica de \$ 3\.000\.000/);
  assert.match(t, /Persona A ofrece una hipoteca/);
});

test('la ratificación en persona es optativa y no se propone', () => {
  assert.equal(seleccionPropuesta(CASO).rat, false);
  assert.doesNotMatch(armarPeticion(CASO, seleccionPropuesta(CASO)).cuerpo, /ratificar/);
  assert.match(armarPeticion(CASO, TODO).cuerpo, /ratificar en persona el convenio/);
  assert.match(BLOQUES.find((b) => b.id === 'rat')!.porque(CASO, HOY), /consultá su criterio/);
});

test('sin hijos ni separación, el escrito no los nombra', () => {
  const v = { ...CASO, hijos_menores: 'No tienen', separacion_fecha: '' };
  const t = armarPeticion(v, seleccionPropuesta(v)).cuerpo;
  assert.doesNotMatch(t, /Ministerio Público|cuota mensual|extinguida|nacimiento/);
  assert.match(t, /No tienen hijos menores de edad/);
});

test('avisa lo que el convenio debe tratar', () => {
  assert.equal(textos(CASO, TODO), '');
  assert.match(textos(CASO, { ...TODO, viv: false }), /tratar la vivienda/);
  assert.match(textos(CASO, { ...TODO, ali: false }), /Tienen hijos menores/);
  assert.match(textos({ ...CASO, comp_como: 'Ninguno la reclama' }, TODO), /a qué renuncia/);
  assert.match(textos({ ...CASO, paga: 'Cónyuge A' }, TODO), /paga la cuota quien vive/);
  assert.match(textos({ ...CASO, separacion_fecha: '01/01/2010' }, TODO), /anterior al matrimonio/);
});

test('toma lo ya cargado en la demanda de divorcio', () => {
  const t = adaptar({ matrimonio_fecha: '10/03/2012', hijos_menores: 'Tienen', hijos: 'una hija, Niña Ejemplo, DNI 50.000.001, de 9 años', hijos_como: 'la hija', reside_con: 'El otro cónyuge', paga: 'Quien pide el divorcio', hay_bienes: 'No hay bienes', cuota: '500000' });
  assert.equal(t.hijos, 'Niña Ejemplo, DNI 50.000.001, de 9 años');
  assert.equal(t.reside_con, 'Cónyuge B');
  assert.equal(t.paga, 'Cónyuge A');
  assert.equal(t.bienes_como, 'No hay bienes');
  assert.equal(t.cuota, '500000');
  const opciones = (c: string) => CAMPOS.find((x) => x.clave === c)!.opciones!;
  for (const c of ['reside_con', 'paga', 'bienes_como', 'cuidado_modo']) assert.ok(opciones(c).includes(t[c]));
  assert.equal(adaptar({ hijos: 'X', hijos_como: 'el hijo', cuota: '1' }).cuota, undefined);
});

test('está en la lista de escritos y se ofrece en los divorcios', () => {
  const e = ESCRITOS_POR_BLOQUES.find((x) => x.modelo === DIVORCIO_CONJUNTO.modelo)!;
  assert.ok(e.corresponde({ titulo: 'Divorcio', materia: 'Familia' }));
});
