import assert from 'node:assert/strict';
import test from 'node:test';

import { actualizar, avisoDeFecha, buscarEn, criterio, primerDiaDeMora, regimenDe, type Buscar, type Serie } from './creditos';
import { calcularEscenarios, ESCENARIOS_VACIO, type Suma } from './escenarios';
import { diasEntre } from './fechas';

const HOY = '2026-12-30';
/** Índices inventados que crecen parejo por año desde 2020; se publican hasta `ultimo`. */
const indices =
  (anual: Partial<Record<Serie, number>>, ultimo = HOY): Buscar =>
  (serie, f) => {
    const fecha = f > ultimo ? ultimo : f;
    const factor = (1 + (anual[serie] ?? 0)) ** (diasEntre('2020-01-01', fecha) / 365);
    return { fecha, valor: serie === 'cer' ? factor * 20 : factor * 100 - 100 };
  };
const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.02, `${a} no es ${b}`);
// 365 días de mora, del 31/12/2025 al 30/12/2026.
const base = { capital: 1000, inicio: '2025-12-31', hoy: HOY, regimen: 'art55' as const, jurisdiccion: 'tdf' };

test('el régimen depende de cuándo empezó el juicio', () => {
  assert.equal(regimenDe('2025-10-01', '2026-03-05'), 'art55');
  assert.equal(regimenDe('2025-10-01', '2026-03-06'), 'art276');
  assert.equal(regimenDe('2025-10-01', ''), null);
  assert.equal(regimenDe('2026-04-01', ''), 'art276');
});

test('la mora empieza pasados los cuatro días hábiles', () => {
  // Martes 10/2/2026: miércoles, jueves, viernes y lunes 16.
  assert.equal(primerDiaDeMora('2026-02-10'), '2026-02-17');
  assert.equal(primerDiaDeMora('2026-02-06'), '2026-02-13');
});

test('art. 276: inflación más 3%', () => {
  cerca(actualizar({ ...base, regimen: 'art276' }, indices({ cer: 0.3 }))!.total, 1339);
});

test('art. 55: tasa pasiva entre el piso y el techo', () => {
  const con = (pasiva55: number, cer: number) => actualizar(base, indices({ pasiva55, cer }))!;
  cerca(con(0.25, 0.3).total, 1250);
  cerca(con(0.6, 0.3).total, 1339);
  assert.match(con(0.6, 0.3).regla, /techo/);
  // Techo 2060; piso de la ley 1380,20, y como lo calcula el Banco Central 1710,20.
  const x = con(0.2, 1);
  cerca(x.total, 1380.2);
  assert.match(x.regla, /piso/);
  cerca(x.detalle.at(-1)!.monto, 1710.2);
  assert.equal(con(0.25, 0.3).detalle.length, 3);
});

test('Córdoba parte la cuenta el 6/3/2026', () => {
  const r = actualizar({ ...base, inicio: '2022-12-02', jurisdiccion: 'cordoba' }, indices({ pasiva: 0, pasiva55: 0, cer: 0 }))!;
  // Treinta días al 2% mensual y 1160 al 3%; con índices quietos el tramo nuevo no suma nada.
  cerca(r.total, 1000 * (1 + (30 * 12 * 0.02) / 365 + (1160 * 12 * 0.03) / 365));
  assert.equal(actualizar({ ...base, inicio: '2026-03-10', jurisdiccion: 'cordoba' }, indices({}))!.regla.includes('Seren'), false);
});

test('usa el último día con todos los índices y lo dice', () => {
  const r = actualizar(base, indices({ cer: 0.3, pasiva55: 0.25 }, '2026-12-01'))!;
  assert.equal(r.hasta, '2026-12-01');
  assert.match(avisoDeFecha(r.hasta, HOY), /Ojo.*01\/12\/2026/);
  assert.match(avisoDeFecha('2026-12-28', HOY), /^Con los índices/);
});

test('si falta un índice no inventa: lo pide', () => {
  const faltan = new Set<string>();
  assert.equal(actualizar(base, buscarEn(new Map(), faltan)), null);
  assert.deepEqual([...faltan], [`cer|${HOY}`, `pasiva55|${HOY}`]);
  // Un índice que empieza después de la mora tampoco sirve.
  const corto: Buscar = (s, f) => (f < '2026-01-01' ? null : indices({})(s, f));
  assert.equal(actualizar(base, corto), null);
});

test('cada jurisdicción dice su criterio o que no se encontró', () => {
  assert.match(criterio('art55', 'pba').texto, /Fernández/);
  assert.match(criterio('art55', 'cordoba').texto, /Manzanelli/);
  for (const j of ['tdf', 'mendoza']) assert.match(criterio('art55', j).texto, /No se encontró/);
  assert.match(criterio('art55', 'otra').texto, /No se buscó/);
  assert.doesNotMatch(criterio('art276', 'pba').texto, /discutido/);
});

test('los escenarios actualizan cada suma desde que se debía', () => {
  const d = { ...ESCENARIOS_VACIO, egreso: '2026-02-10', vencimiento: '2025-11-15', ingreso_demanda: '2022-08-01', ingreso_empresa: '2024-03-01', sueldo_demanda: 1_500_000, sueldo_empresa: 1_200_000, diferencias: 900_000 };
  const pedidas: Suma[][] = [];
  const r = calcularEscenarios(d, HOY, (s) => (pedidas.push(s), 2 * s.reduce((n, x) => n + x.monto, 0)))!;
  for (const [i, e] of r.lista.entries()) {
    cerca(pedidas[i].reduce((n, x) => n + x.monto, 0), e.subtotal);
    cerca(e.total, e.subtotal * 2);
  }
  assert.ok(pedidas[0].every((x) => x.debida === '2025-11-15'));
  assert.deepEqual(pedidas[1].filter((x) => x.monto === 1_200_000 && x.debida < '2026-02-10').map((x) => x.debida), ['2025-11-30', '2025-12-31', '2026-01-31']);
  assert.ok(pedidas[1].some((x) => x.debida === '2025-12-18' && x.monto === 600_000));
  // Lo pagado baja el capital, no la fecha; y sin índices queda dicho.
  cerca(calcularEscenarios({ ...d, pagado: 1_000_000 }, HOY, (s) => s.reduce((n, x) => n + x.monto, 0))!.lista[1].actualizacion, 0);
  assert.ok(calcularEscenarios(d, HOY, () => null)!.avisos.some((x) => /sin actualizar/.test(x)));
  assert.equal(calcularEscenarios({ ...d, inicio_juicio: '2026-01-01' }, HOY), null);
});
