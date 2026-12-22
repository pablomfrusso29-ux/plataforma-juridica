/// <reference types="node" />
// Pruebas del motor de plazos. Correr con: npm run test:plazos
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { calendarioAnual, domingoDePascua, esDiaHabil, calcularPlazo } from './index';
import { REGLAS } from './reglas';

describe('calendario', () => {
  it('calcula el domingo de Pascua', () => {
    assert.equal(domingoDePascua(2025), '2025-04-20');
    assert.equal(domingoDePascua(2026), '2026-04-05');
    assert.equal(domingoDePascua(2027), '2027-03-28');
  });

  it('traslada los feriados según el art. 6 de la Ley 27.399', () => {
    const fechas = calendarioAnual(2026).dias.map((d) => d.fecha);
    assert.ok(fechas.includes('2026-06-15'), 'Güemes 17/6 (miércoles) pasa al lunes 15/6');
    assert.ok(!fechas.includes('2026-06-17'));
    assert.ok(fechas.includes('2026-11-23'), 'Soberanía 20/11 (viernes) pasa al lunes 23/11');
    assert.ok(fechas.includes('2026-08-17'), 'San Martín 17/8 cae lunes y queda');
  });

  it('deja pendiente el traslado de un trasladable en fin de semana (Decreto 614/2025)', () => {
    const pend = calendarioAnual(2027).trasladosPendientes;
    assert.equal(pend.length, 1);
    assert.equal(pend[0].original, '2027-11-20');
    assert.deepEqual(pend[0].candidatos, ['2027-11-19', '2027-11-22']);
  });

  it('incluye el feriado provincial del 1 de junio (Ley 7)', () => {
    assert.equal(esDiaHabil('2026-06-01', 'habiles_administrativos'), false);
  });

  it('la feria judicial es inhábil solo para plazos judiciales', () => {
    assert.equal(esDiaHabil('2026-12-21', 'habiles_judiciales'), false);
    assert.equal(esDiaHabil('2026-12-21', 'habiles_administrativos'), true);
  });
});

describe('calcularPlazo', () => {
  it('reconsideración: 10 días hábiles administrativos', () => {
    const r = calcularPlazo({ notificacion: '2026-03-02', dias: 10, fuero: 'administrativo' });
    assert.equal(r.vencimiento, '2026-03-16');
    assert.equal(r.gracia?.fecha, '2026-03-17');
    assert.equal(r.recorrido.filter((d) => d.numero !== null).length, 10);
  });

  it('saltea Malvinas, Jueves Santo y Viernes Santo', () => {
    const r = calcularPlazo({ notificacion: '2026-03-30', dias: 5, fuero: 'administrativo' });
    assert.equal(r.vencimiento, '2026-04-08');
  });

  it('cuenta el día turístico como hábil y avisa', () => {
    const r = calcularPlazo({ notificacion: '2026-03-20', dias: 3, fuero: 'administrativo' });
    assert.equal(r.vencimiento, '2026-03-26');
    const dia = r.recorrido.find((d) => d.fecha === '2026-03-23');
    assert.equal(dia?.numero, 1);
    assert.equal(dia?.dudoso, true);
    assert.ok(r.avisos.some((a) => a.includes('no laborable')));
  });

  it('feriado provincial', () => {
    const r = calcularPlazo({ notificacion: '2026-05-29', dias: 1, fuero: 'administrativo' });
    assert.equal(r.vencimiento, '2026-06-02');
  });

  it('apelación civil que atraviesa la feria de verano y Carnaval 2027', () => {
    const r = calcularPlazo({ notificacion: '2026-12-14', dias: 15, fuero: 'civil' });
    assert.equal(r.vencimiento, '2027-02-19');
    assert.equal(r.gracia?.fecha, '2027-02-22');
    assert.ok(r.avisos.some((a) => a.includes('turísticos de 2027')));
  });

  it('notificación durante la feria: corre desde el primer día hábil', () => {
    const r = calcularPlazo({ notificacion: '2027-01-15', dias: 3, fuero: 'civil' });
    assert.equal(r.vencimiento, '2027-02-03');
  });

  it('avisa si falta la feria de invierno', () => {
    const r = calcularPlazo({ notificacion: '2026-06-29', dias: 10, fuero: 'contencioso' });
    assert.ok(r.avisos.some((a) => a.includes('feria judicial de invierno de 2026')));
  });

  it('avisa el traslado pendiente si cae dentro del plazo', () => {
    const r = calcularPlazo({ notificacion: '2027-11-15', dias: 10, fuero: 'administrativo' });
    assert.ok(r.avisos.some((a) => a.includes('Decreto 614/2025')));
  });

  it('rechaza datos inválidos', () => {
    assert.throws(() => calcularPlazo({ notificacion: '2026-02-30', dias: 5, fuero: 'civil' }));
    assert.throws(() => calcularPlazo({ notificacion: '2026-03-02', dias: 0, fuero: 'civil' }));
  });
});

describe('reglas', () => {
  it('toda regla cita el texto oficial de su norma', () => {
    for (const r of REGLAS) {
      assert.equal(r.fuente.oficial, true, `${r.id} no apunta al texto oficial`);
      assert.match(r.fuente.norma, /\S/);
    }
  });
});
