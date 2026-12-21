import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contarHabiles } from './contador';
import { calcularPlazo } from './motor';

test('el contador coincide con el motor de plazos', () => {
  for (const [notif, dias] of [['2026-03-02', 10], ['2026-06-10', 15], ['2026-12-10', 5]] as const) {
    const r = calcularPlazo({ notificacion: notif, dias, fuero: 'civil' });
    assert.equal(contarHabiles(notif, r.vencimiento, 'habiles_judiciales').habiles, dias);
    const a = calcularPlazo({ notificacion: notif, dias, fuero: 'administrativo' });
    assert.equal(contarHabiles(notif, a.vencimiento, 'habiles_administrativos').habiles, dias);
  }
});

test('una semana sin feriados tiene 5 hábiles y rechaza fechas al revés', () => {
  const c = contarHabiles('2026-03-08', '2026-03-15', 'habiles_administrativos');
  assert.equal(c.corridos, 7);
  assert.equal(c.habiles, 5);
  assert.throws(() => contarHabiles('2026-03-15', '2026-03-08', 'habiles_judiciales'));
});
