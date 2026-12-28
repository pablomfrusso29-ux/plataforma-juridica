import assert from 'node:assert/strict';
import { test } from 'node:test';

import { componer, escribirMonto, guardarSeleccion, leerMonto, leerSeleccion, type Valores } from './bloques';
import {
  armarDemanda,
  avisosDeLaDemanda,
  BLOQUES,
  CAMPOS,
  NORMAS,
  seisMesesDespues,
  seleccionPropuesta,
  type Seleccion,
} from './demanda-alimentos';
import { MODELOS } from './modelos';

const HOY = '2026-12-28';
/** Caso inventado. */
const CASO: Valores = {
  cliente: 'Progenitora A', documento: '10.000.001', domicilio_real: 'Calle Uno 100, Ushuaia',
  otra_parte: 'Progenitor B', otra_como: 'el demandado', domicilio_otra: 'Calle Dos 200, Ushuaia',
  letrado: 'Letrada C', matricula: '000', domicilio: 'Calle Tres 300, Ushuaia',
  hijo: 'Niño Ejemplo', hijo_dni: '50.000.001', hijo_como: 'el niño', nacimiento: '14/08/2019', ciudad: 'Ushuaia',
  cuota: '540000', actualizacion: 'cada tres meses por el índice de precios al consumidor',
  mediacion_fecha: '05/10/2026', mediacion_fin: 'sin acuerdo el 02/11/2026', intimacion_fecha: '',
  hechos: 'Las partes se separaron en marzo de 2026.\nEl niño vive con su madre.',
  aporta: 'Aporta una parte', aporte_monto: '100000', aporte_desde: 'marzo de 2026', prueba_aporte: 'los comprobantes de transferencia',
  gasto_comida: '220.000', gasto_vivienda: '$ 260000', gasto_salud: '40000', prueba_gastos: 'las facturas',
  trabajo: 'un comercio, con empleo registrado,', ingresos: '2600000', oficio_a: 'el empleador',
  tareas: 'llevarlo a la escuela', prueba_cuidado: 'la constancia de la escuela',
  cuota_provisoria: '400000', urgencia: 'se deben dos meses de alquiler', prueba_urgencia: 'la intimación del locador',
  testigos: 'Testigo D, Calle Cuatro 400\nTestigo E, Calle Cinco 500', testigos_sobre: 'quién cuida al niño cada día',
};
/** Tres hijos inventados: una menor, uno de 19 y una de 22 que estudia. */
const TRES: Valores = {
  ...CASO, cuantos: 'Tres', hijo: 'Niña Uno', hijo_como: 'la niña', cuota_forma: 'Una cuota para cada uno', cuota_1: '300000', cuota_2: '200000', cuota_3: '10%',
  hijo_2: 'Joven Dos', hijo_dni_2: '48.000.001', hijo_como_2: 'el joven', nacimiento_2: '14/08/2007',
  hijo_3: 'Joven Tres', hijo_dni_3: '45.000.001', hijo_como_3: 'la joven', nacimiento_3: '14/08/2004',
  estudio_3: 'Enfermería', institucion_3: 'un instituto de Ushuaia', carga_3: 'cursar de lunes a viernes de 8 a 16', prueba_estudio_3: 'la constancia de alumna regular',
  gasto_educacion_1: '50000', gasto_salud_2: '30000', gasto_ropa_3: '20000', gasto_ropa_4: '999',
};
const TODOS = seleccionPropuesta(CASO, HOY);
const sin = (...ids: (keyof Seleccion)[]): Seleccion => ({ ...TODOS, ...Object.fromEntries(ids.map((i) => [i, false])) });

/** Todas las combinaciones de bloques. */
const COMBINACIONES = Array.from({ length: 2 ** BLOQUES.length }, (_, n) =>
  Object.fromEntries(BLOQUES.map((b, i) => [b.id, !!(n & (1 << i))])) as Seleccion,
);

test('con todos los datos no queda nada por completar ni restos de la plantilla', () => {
  for (const s of COMBINACIONES) {
    const r = armarDemanda({ ...CASO, intimacion_fecha: '10/08/2026' }, s);
    assert.deepEqual(r.faltan, []);
    assert.doesNotMatch(r.cuerpo, /[{}[\]|]|undefined|completar/);
    assert.doesNotMatch(r.cuerpo, /\b(de|a) el |\.\.|,,| {2}/);
  }
});

test('con varios hijos cada uno queda con sus datos', () => {
  const s = seleccionPropuesta(TRES, HOY);
  assert.deepEqual([s.may, s.est, s.cui], [true, true, true]);
  for (const c of COMBINACIONES) {
    const r = armarDemanda({ ...TRES, intimacion_fecha: '10/08/2026' }, c, HOY);
    assert.deepEqual(r.faltan, []);
    assert.doesNotMatch(r.cuerpo, /[{}[\]|]|undefined|completar|\b(de|a) el |\.\.|,,| {2}/);
  }
  const t = armarDemanda(TRES, s, HOY).cuerpo;
  assert.match(t, /a favor de sus hijos: Niña Uno, Joven Dos y Joven Tres\. Pide una cuota mensual de \$ 300\.000 para Niña Uno, de \$ 200\.000 para Joven Dos y de 10% para Joven Tres,/);
  assert.match(t, /porque la niña tiene su centro de vida/);
  assert.match(t, /3\. Joven Tres, DNI 45\.000\.001, nacida el 14\/08\/2004, de 22 años\./);
  assert.match(t, /Joven Dos tiene 19 años y vive con Progenitora A/);
  assert.match(t, /Joven Tres tiene 22 años y estudia Enfermería en un instituto/);
  assert.match(t, /cuidado personal de la niña tienen/);
  // La comida y la vivienda se suman una vez, y no entra un hijo que no está.
  assert.match(t, /Gastos comunes de la casa: comida, \$ 220\.000; vivienda y servicios, \$ 260\.000\.\nGastos de Niña Uno: educación y transporte, \$ 50\.000\./);
  assert.match(t, /Suman \$ 580\.000 /);
  assert.match(t, /partidas de nacimiento;.*certificado de domicilio;.*constancia de alumna regular/);
  assert.match(armarDemanda({ ...TRES, cuota_forma: 'Una cuota para todos' }, s, HOY).cuerpo, /una cuota mensual única de \$ 540\.000 para los tres hijos,/);
  assert.equal(avisosDeLaDemanda(TRES, s, HOY).length, 0);
});

test('dos hijas, y dos hijos de 18 a 20', () => {
  const dos = { ...TRES, cuantos: 'Dos', hijo_como_2: 'la joven', nacimiento: '01/01/2008', hijo: 'Joven Uno' };
  const s = seleccionPropuesta(dos, HOY);
  const t = armarDemanda({ ...dos, cuota_forma: 'Una cuota para todos' }, s, HOY).cuerpo;
  assert.match(t, /a favor de sus hijas: /);
  assert.match(t, /para las dos hijas/);
  // La primera cumple 18 el 01/01/2026 y la segunda ya tiene 19.
  assert.match(t, /Joven Uno y Joven Dos tienen entre 18 y 20 años y viven con/);
  assert.match(t, /Las hijas no pueden esperar/);
  assert.doesNotMatch(t, /716|661/);
  assert.equal(s.cui, false);
  assert.match(avisosDeLaDemanda(dos, s, HOY).map((a) => a.texto).join(), /revisá con qué norma/);
});

test('sin datos, cada faltante queda marcado y tiene su campo', () => {
  const claves = new Set(CAMPOS.map((c) => c.clave));
  for (const s of COMBINACIONES) {
    const r = armarDemanda({}, s);
    for (const f of r.faltan) assert.ok(claves.has(f), f);
    assert.ok(r.cuerpo.includes('[completar: quien reclama]'));
  }
});

test('solo cita normas de la lista cotejada', () => {
  for (const s of COMBINACIONES) {
    const partes = [CASO, TRES].flatMap((v) => armarDemanda(v, s, HOY).renglones.flatMap((r) => r.partes));
    for (const p of partes) {
      if (p.tipo === 'texto') assert.doesNotMatch(p.texto, /\barts?\./);
      if (p.tipo !== 'norma') continue;
      const n = NORMAS[p.norma];
      assert.ok(n, p.norma);
      // El número que se lee es el de la norma que se abre.
      const numero = n.nombre.match(/art\. ([\d.]+)/)![1];
      assert.ok(p.texto.includes(`art. ${numero}`), `${p.texto} no es ${n.nombre}`);
      const ley = n.nombre.match(/^Ley provincial (\d+)/)?.[1];
      if (!ley) assert.ok(/Código Civil y Comercial|del mismo Código$/.test(p.texto));
      else if (!/misma ley|^art\. 5$/.test(p.texto)) assert.ok(p.texto.includes(`Ley ${ley}`));
    }
  }
});

test('sacar un bloque lo saca de todo el escrito y renumera los fundamentos', () => {
  const r = armarDemanda(CASO, sin('pro', 'nec'));
  assert.doesNotMatch(`${r.sumilla} ${r.cuerpo}`, /provisori|400\.000|locador/i);
  assert.doesNotMatch(r.cuerpo, /facturas/);
  const numeros = r.renglones.filter((x) => x.clase === 'subtitulo').map((x) => x.partes[0].texto[0]);
  assert.deepEqual(numeros, ['1', '2', '3', '4']);
  assert.match(armarDemanda(CASO, sin('pos')).cuerpo, /Se ordene la prueba y se señale/);
  assert.doesNotMatch(armarDemanda(CASO, sin('pos')).cuerpo, /oficio/);
});

test('la fecha desde la que se pide depende de la intimación', () => {
  const con = { ...CASO, intimacion_fecha: '10/8/2026' };
  assert.equal(TODOS.int, false);
  assert.equal(seleccionPropuesta(con, HOY).int, true);
  const r = armarDemanda(con, seleccionPropuesta(con, HOY)).cuerpo;
  assert.match(r, /Progenitor B fue intimado por medio fehaciente el 10\/08\/2026/);
  assert.match(r, /desde el 10\/08\/2026\.\n/);
  assert.match(r, /carta documento con aviso de recibo/);
  assert.match(armarDemanda(con, sin('int')).cuerpo, /desde el 05\/10\/2026\.\n/);
});

test('los seis meses de la intimación', () => {
  assert.equal(seisMesesDespues('2026-08-10'), '2027-02-10');
  assert.equal(seisMesesDespues('2026-08-31'), '2027-02-28');
  const vieja = { ...CASO, intimacion_fecha: '27/06/2026' };
  assert.equal(seleccionPropuesta(vieja, HOY).int, false);
  assert.equal(seleccionPropuesta({ ...CASO, intimacion_fecha: '28/06/2026' }, HOY).int, true);
  assert.equal(seleccionPropuesta({ ...CASO, intimacion_fecha: '01/01/2027' }, HOY).int, false);
  assert.ok(avisosDeLaDemanda(vieja, { ...TODOS, int: true }, HOY).some((a) => a.grupo === 'int' && a.texto.includes('27/12/2026')));
});

test('suma los gastos, y si un monto no se entiende no inventa el total', () => {
  const r = armarDemanda(CASO, TODOS).cuerpo;
  assert.match(r, /Comida: \$ 220\.000\./);
  assert.match(r, /Suman \$ 520\.000 y surgen de las facturas/);
  const mal = { ...CASO, gasto_salud: 'unos 40 mil' };
  assert.deepEqual(armarDemanda(mal, TODOS).faltan, ['gasto_salud']);
  assert.ok(avisosDeLaDemanda(mal, TODOS, HOY).some((a) => a.grupo === 'nec'));
});

test('avisa lo que no corresponde', () => {
  const textos = (v: Valores, s = TODOS) => avisosDeLaDemanda(v, s, HOY).map((a) => a.texto).join('\n');
  assert.equal(textos(CASO), '');
  assert.match(textos(CASO, sin('nec', 'pos')), /calcular la cuota[\s\S]*586\.2/);
  assert.match(textos({ ...CASO, nacimiento: '28/12/2008' }), /cumplió 18/);
  assert.doesNotMatch(textos({ ...CASO, nacimiento: '29/12/2008' }), /cumplió/);
  assert.match(textos({ ...CASO, nacimiento: '01/01/2004' }), /cumplió 21/);
  assert.match(textos({ ...CASO, nacimiento: '01/01/2001' }), /cumplió 25/);
  assert.match(textos(CASO, { ...TODOS, may: true }), /Ningún hijo tiene entre 18 y 20/);
  assert.match(textos({ ...CASO, testigos: 'A\nB\nC\nD' }), /tres testigos/);
  assert.match(textos({ ...CASO, mediacion_fecha: '31/02/2026' }), /no es válida/);
  // La fecha mal escrita tampoco entra en el texto.
  assert.deepEqual(armarDemanda({ ...CASO, mediacion_fecha: '31/02/2026' }, TODOS).faltan, ['mediacion_fecha']);
});

test('concuerda con una hija y una demandada', () => {
  const r = armarDemanda({ ...CASO, hijo_como: 'la niña', otra_como: 'la demandada', intimacion_fecha: '10/08/2026' }, { ...TODOS, int: true }).cuerpo;
  assert.match(r, /a favor de su hija, /);
  assert.match(r, /es hija de/);
  assert.match(r, /no la libera/);
  assert.match(r, /fue intimada/);
  assert.match(r, /La niña no puede esperar/);
  assert.match(r, /los ingresos de la demandada/);
});

test('contracciones, puntos repetidos y montos', () => {
  const plano = (t: string, valor: string) => componer(t, () => ({ valor })).map((p) => p.texto).join('');
  assert.equal(plano('oficio a {{x}}', 'el empleador'), 'oficio al empleador');
  assert.equal(plano('gastos de {{x}} son', 'el niño'), 'gastos del niño son');
  assert.equal(plano('vive en {{x}}.', 'Calle Uno.'), 'vive en Calle Uno.');
  assert.equal(plano('de {{x}}', 'El Calafate'), 'de El Calafate');
  assert.equal(leerMonto('1.234.567,5'), 1234567.5);
  assert.equal(leerMonto('220.5'), null);
  assert.equal(escribirMonto('1234567,50'), '$ 1.234.567,50');
  assert.equal(escribirMonto('30% de sus ingresos'), '30% de sus ingresos');
});

test('la selección se guarda y se lee igual', () => {
  for (const s of COMBINACIONES) assert.deepEqual(leerSeleccion(BLOQUES, guardarSeleccion(BLOQUES, s)), s);
  assert.equal(leerSeleccion(BLOQUES, undefined), null);
});

test('el identificador no choca con los modelos que ya existen', () => {
  assert.ok(!MODELOS.some((m) => m.id === 'alim-demanda-bloques'));
});
