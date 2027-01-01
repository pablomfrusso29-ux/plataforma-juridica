import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { bloqueDeDecisiones } from '../../supabase/functions/_shared/decisiones';
import { bloqueDeDefensas } from '../../supabase/functions/_shared/defensas';
import { ESQUEMA_ESCENARIOS } from '../../supabase/functions/_shared/escenarios';
import { calcularEscenarios, conEscenarios, conLiquidacion, escenariosGuardados, ESCENARIOS_VACIO, faltaParaEscenarios, limpiarEscenarios, llevaEscenarios, type DatosEscenarios } from './escenarios';
import { LIQUIDACION_VACIA } from './liquidacion';

const HOY = '2026-12-30';
// Inventado: contrato que la empresa da por vencido el 15/11/2025 y despido indirecto el 10/2/2026.
const caso: DatosEscenarios = {
  ...ESCENARIOS_VACIO,
  egreso: '2026-02-10',
  vencimiento: '2025-11-15',
  ingreso_demanda: '2022-08-01',
  ingreso_empresa: '2024-03-01',
  sueldo_demanda: 1_500_000,
  sueldo_empresa: 1_200_000,
  diferencias: 900_000,
};
const calcular = (x: Partial<DatosEscenarios> = {}) => calcularEscenarios({ ...caso, ...x }, HOY)!;
const montos = (i: number, x: Partial<DatosEscenarios> = {}) => Object.fromEntries(calcular(x).lista[i].rubros.map((r) => [r.nombre, r.monto]));

test('el mejor caso termina en el vencimiento y paga media indemnización', () => {
  const m = montos(0);
  // Del 1/3/2024 al 15/11/2025: un año y ocho meses, dos períodos, a la mitad.
  assert.equal(m['Media indemnización por vencimiento del plazo'], 1_200_000);
  assert.equal(m['Días trabajados de 11/2025'], 600_000);
  assert.equal(m['Aguinaldo proporcional'], 450_000);
  assert.ok(!Object.keys(m).some((k) => /Preaviso|Integración|Diferencias|^Sueldos/.test(k)));
  // Con menos de un año no hay media indemnización.
  assert.equal(montos(0, { ingreso_empresa: '2025-01-10', ingreso_demanda: '2025-01-10' })['Media indemnización por vencimiento del plazo'], undefined);
});

test('sin el aviso del vencimiento, el mejor caso lleva alerta', () => {
  assert.match(calcular().lista[0].alerta!, /art\. 94/);
  assert.equal(calcular({ aviso_vencimiento: true }).lista[0].alerta, null);
  assert.equal(calcular({ vencimiento: '' }).lista[0].alerta, null);
});

test('el intermedio usa los datos de la empresa y el peor los de la demanda, a mano', () => {
  const m = montos(1);
  assert.equal(m['Indemnización por antigüedad'], 2_400_000);
  assert.equal(m['Preaviso omitido'], 1_200_000);
  assert.equal(m['Integración del mes de despido'], 771_428.57);
  assert.equal(m['Sueldos hasta el mes anterior al despido'], 3_600_000);
  assert.equal(m['Aguinaldo del segundo semestre de 2025'], 600_000);
  assert.equal(m['Vacaciones de 2025, si no las tomó'], 672_000);
  assert.equal(m['Diferencias salariales y otros rubros'], undefined);
  const x = montos(2);
  // Del 1/8/2022 al 10/2/2026: tres años y seis meses, cuatro períodos.
  assert.equal(x['Indemnización por antigüedad'], 6_000_000);
  assert.equal(x['Aguinaldo sobre preaviso e integración'], 205_357.14);
  assert.equal(x['Diferencias salariales y otros rubros'], 900_000);
});

test('van de menor a mayor, con lo pagado y la actualización', () => {
  const [a, b, c] = calcular().lista;
  assert.ok(a.total < b.total && b.total < c.total);
  const con = calcular({ pagado: 500_000, actualizacion: 20 }).lista;
  assert.equal(con[1].total, Math.round((b.total - 500_000) * 120) / 100);
  assert.equal(calcular({ pagado: 1e9 }).lista[2].total, 0);
  assert.match(calcular({ sueldo_empresa: 9_000_000 }).avisos[0], /menor a mayor/);
  assert.ok(!calcular().avisos.some((x) => /menor a mayor/.test(x)));
});

test('sin plazo fijo, el mejor caso son los rubros finales a la fecha del despido', () => {
  const m = montos(0, { vencimiento: '' });
  assert.deepEqual(Object.keys(m), ['Días trabajados de 02/2026', 'Aguinaldo proporcional', 'Vacaciones no gozadas']);
  assert.ok(!Object.keys(montos(1, { vencimiento: '' })).some((k) => /^Sueldos|semestre|2025/.test(k)));
});

test('dentro del mismo mes no se cuentan sueldos dos veces', () => {
  const m = montos(1, { vencimiento: '2026-02-03' });
  assert.ok(!Object.keys(m).some((k) => /^Sueldos|semestre|2025/.test(k)));
});

test('cita el texto que regía el día del despido', () => {
  const norma = (x: Partial<DatosEscenarios>) => calcular(x).lista[1].rubros.find((r) => r.nombre.startsWith('Indemnización'))!.norma;
  assert.equal(norma({}), 'LCT, art. 245, texto de la Ley 25.877');
  assert.equal(norma({ egreso: '2026-03-06' }), 'LCT, art. 245');
  assert.ok(calcular({ promedio_convenio: 200_000 }).avisos.some((x) => x.includes('Vizzoti')));
  assert.ok(!calcular({ promedio_convenio: 200_000, egreso: '2026-03-06' }).avisos.some((x) => x.includes('Vizzoti')));
  // El tope baja la base al 67%.
  assert.equal(montos(1, { promedio_convenio: 200_000 })['Indemnización por antigüedad'], 1_608_000);
});

test('dice lo que falta en vez de estimarlo', () => {
  assert.equal(faltaParaEscenarios(ESCENARIOS_VACIO, HOY).length, 3);
  assert.equal(calcularEscenarios({ ...caso, egreso: '2024-07-08', vencimiento: '' }, HOY), null);
  assert.match(faltaParaEscenarios({ ...caso, vencimiento: '2026-02-11' }, HOY)[0], /vencimiento/);
  assert.match(faltaParaEscenarios({ ...caso, egreso: '2027-01-01' }, HOY)[0], /haya pasado/);
  const { avisos } = calcular({ sueldo_empresa: 0, ingreso_empresa: '', diferencias: 0 });
  assert.ok(avisos.some((x) => /Falta el sueldo que sostiene la empresa/.test(x)) && avisos.some((x) => /Falta la fecha de ingreso que sostiene la empresa/.test(x)));
  assert.ok(avisos.some((x) => /sin actualizar/.test(x)) && avisos.some((x) => /No hay un monto cargado/.test(x)));
});

test('lo guardado vuelve igual y lo que no se entiende queda vacío', () => {
  const decisiones = conEscenarios({ decisiones: { Paso: 'Opción' } }, caso);
  assert.equal(decisiones.Paso, 'Opción');
  assert.deepEqual(escenariosGuardados({ decisiones }), caso);
  assert.equal(escenariosGuardados({ decisiones: {} }), null);
  assert.deepEqual(limpiarEscenarios({ egreso: 'febrero', sueldo_demanda: -1, preaviso: 'sí', dudas: [1, 'Una.'] }), { ...ESCENARIOS_VACIO, dudas: ['Una.'] });
});

test('lo cargado en la liquidación no se vuelve a pedir', () => {
  const l = { ...LIQUIDACION_VACIA, ingreso: '2024-04-01', egreso: '2026-02-11', registrado: 1_100_000 };
  const sinSueldo = { ...caso, sueldo_empresa: 0 };
  // Sin revisar completa lo que falta; revisado por el abogado, manda.
  const a = conLiquidacion(sinSueldo, l, false);
  assert.deepEqual([a.sueldo_empresa, a.egreso, a.ingreso_empresa, a.sueldo_demanda], [1_100_000, '2026-02-10', '2024-03-01', 1_500_000]);
  const b = conLiquidacion(caso, l, true);
  assert.deepEqual([b.sueldo_empresa, b.egreso, b.ingreso_empresa, b.sueldo_demanda], [1_100_000, '2026-02-11', '2024-04-01', 1_500_000]);
  assert.deepEqual(conLiquidacion(caso, null, false), caso);
  // Alcanza con la liquidación para tener los tres montos.
  assert.ok(calcularEscenarios(conLiquidacion(ESCENARIOS_VACIO, l, true), HOY));
});

test('ningún monto llega a quien redacta', () => {
  const decisiones = conEscenarios({ decisiones: {} }, caso);
  const estrategia = [{ paso: 'Contestar', opciones: [{ titulo: 'A', detalle: 'x' }], defensas: [{ titulo: 'El plazo venció', rol: 'principal', sostiene: '', requiere: '', en_contra: '' }] }];
  assert.doesNotMatch(bloqueDeDecisiones(estrategia, decisiones) + bloqueDeDefensas(estrategia, decisiones), /1500000|arriesga/);
  const redactar = readFileSync('supabase/functions/redactar-escrito/index.ts', 'utf8');
  assert.match(redactar, /e\.tipo === 'contestacion-demanda' \? respuestas\.filter\(\(r\) => r\.pregunta !== 'Datos para la liquidación'\)/);
});

test('la IA devuelve los campos que usa la app', () => {
  assert.ok(ESQUEMA_ESCENARIOS.required.every((k) => k in ESCENARIOS_VACIO));
});

test('solo al contestar una demanda por despido', () => {
  const p = { titulo: 'Despido', materia: 'laboral', hechos: '', camino: 'contestacion_demanda' as const };
  assert.ok(llevaEscenarios(p, undefined));
  assert.ok(llevaEscenarios({ ...p, camino: 'otro' }, 'contestacion-demanda'));
  assert.ok(!llevaEscenarios({ ...p, camino: 'otro' }, 'demanda'));
  assert.ok(!llevaEscenarios({ ...p, materia: 'civil' }, undefined));
});
