import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buscarPlazo, calcularPlazo, normaDelRegimen } from './plazos';
import { claseDelVencimiento, origenDelVencimiento, plazosComunes, regimenDelExpediente, semanasDelMes, sumarMeses, type ExpedienteConRegimen } from './vencimientos';

const exp = (x: Partial<ExpedienteConRegimen>): ExpedienteConRegimen => ({ tipo: 'judicial', tipo_proceso: null, fuero: null, organismo: null, jurisdiccion: 'tdf', ...x });

test('el régimen sale del expediente', () => {
  const id = (x: Partial<ExpedienteConRegimen>) => regimenDelExpediente(exp(x))?.id ?? null;
  assert.equal(id({ tipo_proceso: 'laboral' }), 'civil');
  assert.equal(id({ tipo: 'administrativo' }), 'administrativo');
  assert.equal(id({ fuero: 'Contencioso administrativo' }), 'contencioso');
  assert.equal(id({ jurisdiccion: 'cordoba' }), 'cba-civil');
  assert.equal(id({ jurisdiccion: 'cordoba', fuero: 'Familia' }), 'cba-familia');
  assert.equal(id({ jurisdiccion: 'pba', tipo_proceso: 'laboral' }), 'pba-laboral');
  assert.equal(id({ jurisdiccion: 'mendoza', tipo: 'administrativo' }), 'mza-administrativo');
  assert.equal(id({ jurisdiccion: 'caba' }), 'nac-civil');
  assert.equal(id({ jurisdiccion: 'otra' }), null);
});

test('con el tipo de proceso cargado se ofrece un solo plazo para contestar', () => {
  const e = exp({ tipo_proceso: 'sumario' });
  const ids = plazosComunes(e, regimenDelExpediente(e)!).map((r) => r.id);
  assert.equal(ids[0], 'civ-contestacion-sumario');
  assert.ok(!ids.includes('civ-contestacion-ordinario'));
});

test('todos los plazos comunes existen', () => {
  for (const x of [{}, { tipo_proceso: 'ejecutivo' }, { tipo_proceso: 'laboral' }, { tipo_proceso: 'contencioso' }, { tipo: 'administrativo' }] as const) {
    const e = exp(x);
    assert.ok(plazosComunes(e, regimenDelExpediente(e)!).length >= 4);
  }
});

function guardado(id: string, desde: string) {
  const { regla, regimen } = buscarPlazo(id)!;
  const r = calcularPlazo({ notificacion: desde, dias: regla.dias, regimen, tipoDias: regla.tipoDias });
  return { fecha: r.vencimiento, plazo_dias: r.dias, tipo_dias: r.tipoDias, norma: normaDelRegimen(regimen, regla) };
}

test('rehace la cuenta de lo guardado, en cualquier provincia', () => {
  const v = guardado('lab-apelacion-definitiva', '2027-02-01');
  const o = origenDelVencimiento({ ...v, cuenta_desde: '2027-02-01' }, exp({ tipo_proceso: 'laboral' }), 'tdf', null);
  assert.equal(o?.regla?.id, 'lab-apelacion-definitiva');
  assert.equal(o?.resultado?.vencimiento, v.fecha);
  const c = guardado('cba-contestacion-abreviado', '2027-02-02');
  assert.equal(origenDelVencimiento({ ...c, cuenta_desde: '2027-02-02' }, null, 'tdf', null)?.regimen.id, 'cba-civil');
});

test('la fecha de la cédula se usa solo si da el mismo vencimiento', () => {
  const v = guardado('civ-traslado', '2027-02-02');
  assert.equal(origenDelVencimiento(v, exp({}), 'tdf', '2027-02-02')?.inicio, '2027-02-02');
  const otra = origenDelVencimiento(v, exp({}), 'tdf', '2027-02-15');
  assert.equal(otra?.inicio, null);
  assert.equal(otra?.resultado, null);
});

test('lo cargado a mano no tiene cuenta', () => {
  assert.equal(origenDelVencimiento({ fecha: '2027-02-02', plazo_dias: null, tipo_dias: null, norma: null }, null, 'tdf', null), null);
  assert.equal(claseDelVencimiento({ titulo: 'Audiencia, 10:00', plazo_dias: null }), 'audiencia');
  assert.equal(claseDelVencimiento({ titulo: 'Recurso contra lo resuelto en audiencia', plazo_dias: 3 }), 'vence');
});

test('el mes va en semanas enteras de lunes a domingo', () => {
  assert.equal(semanasDelMes('2027-02').length, 4);
  const enero = semanasDelMes('2027-01');
  assert.equal(enero[0][0], '2026-12-28');
  assert.equal(enero.at(-1)![6], '2027-01-31');
  assert.equal(sumarMeses('2026-12', 1), '2027-01');
  assert.equal(sumarMeses('2027-01', -1), '2026-12');
});
