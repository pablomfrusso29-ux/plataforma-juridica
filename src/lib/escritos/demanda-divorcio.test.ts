import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Valores } from './bloques';
import { armarDemanda, avisosDeLaDemanda, BLOQUES, CAMPOS, esDeDivorcio, NORMAS, seleccionPropuesta, type Seleccion } from './demanda-divorcio';
import { ESCRITOS_POR_BLOQUES } from './por-bloques';

const HOY = '2026-12-28';
/** Caso inventado. */
const CASO: Valores = {
  cliente: 'Cónyuge A', documento: '10.000.001', domicilio_real: 'Calle Uno 100, Ushuaia',
  otra_parte: 'Cónyuge B', domicilio_otra: 'Calle Dos 200, Ushuaia',
  letrado: 'Letrada C', matricula: '000', domicilio: 'Calle Tres 300, Ushuaia',
  matrimonio_fecha: '12/03/2014', matrimonio_lugar: 'Ushuaia', ultimo_domicilio: 'Ushuaia', separacion_fecha: '01/02/2026', regimen: 'No hicieron convención',
  hijos_menores: 'Tienen', hijos: 'una hija, Niña Ejemplo, DNI 50.000.001, de 9 años', hijos_como: 'la hija',
  prueba_separacion: 'el contrato de alquiler de Cónyuge B',
  vivienda_domicilio: 'Calle Uno 100', vivienda_para: 'Quien pide el divorcio', vivienda_plazo: 'cinco años', vivienda_motivo: 'allí vive la hija', prueba_vivienda: 'la constancia de la escuela',
  reside_con: 'Quien pide el divorcio', cuidado_dias: 'los martes y jueves', cuidado_fechas: 'por mitades', prueba_cuidado: 'la constancia de la escuela',
  paga: 'El otro cónyuge', cuota: '500000', actualizacion: 'cada tres meses', gastos: '800000', ingresos: '2400000', prueba_alimentos: 'las facturas y los recibos de sueldo',
  hay_bienes: 'Hay bienes', bienes: 'La vivienda\nUn automóvil', adjudicacion: 'el automóvil para Cónyuge B', prueba_bienes: 'el título de la vivienda',
  comp_tiempo: 'doce años', comp_tareas: 'el cuidado de la hija', comp_dejo: 'su empleo', prueba_compensacion: 'la historia laboral', comp_monto: '9000000', comp_pago: 'en una vez',
  oficio_a: 'el empleador', oficio_sobre: 'los ingresos', testigos: 'Testigo D, Calle Cuatro 400', testigos_sobre: 'la separación',
};
const COMBINACIONES = Array.from({ length: 2 ** BLOQUES.length }, (_, n) =>
  Object.fromEntries(BLOQUES.map((b, i) => [b.id, !!(n & (1 << i))])) as Seleccion,
);
const TODOS = COMBINACIONES.at(-1)!;

test('con todos los datos no queda nada por completar ni restos de la plantilla', () => {
  for (const s of COMBINACIONES) {
    const r = armarDemanda(CASO, s);
    assert.deepEqual(r.faltan, []);
    assert.doesNotMatch(r.cuerpo, /[{}[\]|]|undefined|completar/);
    assert.doesNotMatch(r.cuerpo, /\b(de|a) el |\.\.|,,| {2}/);
  }
});

test('sin datos, cada faltante queda marcado y tiene su campo', () => {
  const claves = new Set(CAMPOS.map((c) => c.clave));
  const usados = new Set<string>();
  for (const s of COMBINACIONES) for (const f of armarDemanda({}, s).faltan) usados.add(f);
  for (const f of usados) assert.ok(claves.has(f), f);
  // Lo que se pide sirve para algo: todo campo obligatorio aparece en el escrito.
  const conDatos = armarDemanda({ hijos_menores: 'Tienen', hay_bienes: 'Hay bienes', oficio_a: 'x', testigos: 'x' }, TODOS).faltan;
  for (const c of CAMPOS) {
    if (/opcional|Cómo te presentás/.test(c.etiqueta)) continue;
    assert.ok(usados.has(c.clave) || conDatos.includes(c.clave), `${c.clave} no se usa`);
  }
});

test('solo cita normas de la lista cotejada', () => {
  for (const s of COMBINACIONES) {
    for (const p of armarDemanda(CASO, s).renglones.flatMap((r) => r.partes)) {
      if (p.tipo === 'texto') assert.doesNotMatch(p.texto, /\barts?\./);
      if (p.tipo !== 'norma') continue;
      assert.ok(p.texto.startsWith(`art. ${NORMAS[p.norma].ccyc}`), `${p.texto} no es ${p.norma}`);
    }
  }
});

test('las secciones y los temas de la propuesta se renumeran', () => {
  const r = armarDemanda(CASO, { ...TODOS, sep: false, cui: false });
  const de = (clase: string) => r.renglones.filter((x) => x.clase === clase).map((x) => x.partes[0].texto);
  assert.deepEqual(de('titulo'), ['I. OBJETO', 'II. MATRIMONIO Y COMPETENCIA', 'III. PROPUESTA REGULADORA', 'IV. PRUEBA', 'V. PETITORIO']);
  assert.deepEqual(de('subtitulo').map((t) => t[0]), ['1', '2', '3', '4']);
  assert.doesNotMatch(r.cuerpo, /separados de hecho|extinguida|contrato de alquiler/);
});

test('se propone según los hijos, los bienes y la separación', () => {
  assert.deepEqual(seleccionPropuesta(CASO), { sep: true, viv: true, cui: true, ali: true, bie: true, com: false });
  assert.deepEqual(seleccionPropuesta({ hijos_menores: 'No tienen', regimen: 'Eligieron la separación de bienes' }), {
    sep: false, viv: true, cui: false, ali: false, bie: false, com: false,
  });
});

test('los nombres salen de quién se eligió', () => {
  const r = armarDemanda({ ...CASO, reside_con: 'El otro cónyuge', hijos_como: 'los hijos' }, TODOS).cuerpo;
  assert.match(r, /que residan de manera principal con Cónyuge B/);
  assert.match(r, /Estarán con Cónyuge A los martes/);
  assert.match(armarDemanda(CASO, TODOS).cuerpo, /Allí vive la hija, según surge/);
  // Si falta el nombre, se pide el nombre.
  assert.ok(armarDemanda({ ...CASO, otra_parte: '' }, TODOS).faltan.includes('otra_parte'));
});

test('sin bienes ni hijos, el escrito lo dice', () => {
  const r = armarDemanda({ ...CASO, hay_bienes: 'No hay bienes', hijos_menores: 'No tienen' }, { ...TODOS, cui: false, ali: false }).cuerpo;
  assert.match(r, /No hay bienes gananciales para dividir\./);
  assert.match(r, /No tienen hijos menores de edad\./);
  assert.doesNotMatch(r, /partidas de nacimiento|título de la vivienda/);
});

test('avisa lo que no corresponde', () => {
  const textos = (v: Valores, s = seleccionPropuesta(v)) => avisosDeLaDemanda(v, s, HOY).map((a) => a.texto).join('\n');
  assert.equal(textos(CASO), '');
  assert.match(textos(CASO, COMBINACIONES[0]), /Falta la propuesta reguladora/);
  assert.match(textos(CASO, { ...TODOS, ali: false }), /art\. 439/);
  assert.match(textos({ ...CASO, separacion_fecha: '01/02/2010' }), /anterior al matrimonio/);
  assert.match(textos({ ...CASO, separacion_fecha: '01/02/2030' }), /posterior a hoy/);
  assert.match(textos({ ...CASO, paga: 'Quien pide el divorcio' }), /quien vive con los hijos/);
  assert.match(textos({ ...CASO, cuota: '3000000' }), /supera los ingresos/);
});

test('la app reconoce el caso y cada escrito tiene su identificador', () => {
  assert.ok(esDeDivorcio({ titulo: 'Divorcio unilateral', materia: null }));
  assert.ok(!esDeDivorcio({ titulo: 'Alimentos', materia: 'Familia' }));
  assert.equal(new Set(ESCRITOS_POR_BLOQUES.map((e) => e.modelo)).size, ESCRITOS_POR_BLOQUES.length);
});
