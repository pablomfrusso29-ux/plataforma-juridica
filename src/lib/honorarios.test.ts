/// <reference types="node" />
// Pruebas del resumen de honorarios. Correr con: npm run test:honorarios
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type AcuerdoHonorarios,
  type Cobro,
  type RegistroTiempo,
  formatoHoras,
  formatoMonto,
  leerMonto,
  resumenDelMes,
  sumarMeses,
} from './honorarios';

const acuerdo = (o: Partial<AcuerdoHonorarios>): AcuerdoHonorarios => ({
  id: 'a',
  cliente_id: 'c',
  caso_id: null,
  modalidad: 'abono',
  moneda: 'ARS',
  monto: null,
  cuotas: null,
  horas_incluidas: null,
  consultas_incluidas: null,
  porcentaje: null,
  desde: '2026-10-01',
  hasta: null,
  notas: null,
  created_at: '',
  ...o,
});
const registro = (o: Partial<RegistroTiempo>): RegistroTiempo => ({
  id: 'r',
  cliente_id: 'c',
  caso_id: null,
  consulta_id: null,
  entrevista_id: null,
  origen: 'manual',
  fecha: '2026-12-10',
  minutos: 60,
  inicio: null,
  fin: null,
  descripcion: null,
  created_at: '',
  ...o,
});
const cobro = (o: Partial<Cobro>): Cobro => ({
  id: 'p',
  cliente_id: 'c',
  caso_id: null,
  acuerdo_id: null,
  fecha: '2026-12-05',
  monto: 0,
  moneda: 'ARS',
  concepto: null,
  medio: null,
  created_at: '',
  ...o,
});

describe('resumen del mes', () => {
  it('suma horas por origen y avisa cuando se pasa del abono', () => {
    const r = resumenDelMes({
      mes: '2026-12',
      acuerdos: [acuerdo({ modalidad: 'abono', monto: 500000, horas_incluidas: 2 })],
      registros: [
        registro({ origen: 'audio', minutos: 4 }),
        registro({ origen: 'manual', minutos: 120 }),
        registro({ origen: 'manual', minutos: 30, fecha: '2026-11-30' }),
        registro({ origen: 'cronometro', minutos: null, inicio: '2026-12-10T10:00:00Z' }),
      ],
      cobros: [],
      fechasConsultas: [],
    });
    assert.equal(r.minutos, 124);
    assert.deepEqual(r.minutosPorOrigen, { audio: 4, manual: 120 });
    assert.equal(r.alertas.length, 1);
    assert.match(r.alertas[0], /2 h 4 min trabajadas de 2 h/);
    assert.ok(r.cronometro);
  });

  it('cobra las consultas que exceden las incluidas en el abono', () => {
    const r = resumenDelMes({
      mes: '2026-12',
      acuerdos: [
        acuerdo({ modalidad: 'abono', monto: 100000, consultas_incluidas: 2 }),
        acuerdo({ modalidad: 'consulta', monto: 30000 }),
      ],
      registros: [],
      cobros: [],
      fechasConsultas: ['2026-12-01', '2026-12-03', '2026-12-09', '2026-11-20'],
    });
    assert.deepEqual(r.pactado, { ARS: 130000 });
    assert.equal(r.alertas.length, 1);
  });

  it('reparte el caso en cuotas mensuales y calcula el saldo acumulado', () => {
    const acuerdos = [acuerdo({ modalidad: 'caso', caso_id: 'k', monto: 900000, cuotas: 3, desde: '2026-11-15' })];
    const cobros = [cobro({ monto: 300000, fecha: '2026-11-20' })];
    const nov = resumenDelMes({ mes: '2026-11', acuerdos, registros: [], cobros, fechasConsultas: [] });
    const dic = resumenDelMes({ mes: '2026-12', acuerdos, registros: [], cobros, fechasConsultas: [] });
    const feb = resumenDelMes({ mes: '2027-02', acuerdos, registros: [], cobros, fechasConsultas: [] });
    assert.deepEqual(nov.pactado, { ARS: 300000 });
    assert.deepEqual(nov.saldo, { ARS: 0 });
    assert.deepEqual(dic.saldo, { ARS: 300000 });
    assert.deepEqual(feb.pactado, {});
    assert.deepEqual(feb.saldo, { ARS: 600000 });
  });

  it('no suma la cuota litis a lo pactado', () => {
    const r = resumenDelMes({
      mes: '2026-12',
      acuerdos: [acuerdo({ modalidad: 'cuota_litis', caso_id: 'k', porcentaje: 20 })],
      registros: [],
      cobros: [],
      fechasConsultas: [],
    });
    assert.deepEqual(r.pactado, {});
    assert.equal(r.cuotaLitis.length, 1);
  });

  it('respeta el fin del acuerdo', () => {
    const r = resumenDelMes({
      mes: '2026-12',
      acuerdos: [acuerdo({ modalidad: 'abono', monto: 1000, hasta: '2026-11-30' })],
      registros: [],
      cobros: [],
      fechasConsultas: [],
    });
    assert.deepEqual(r.pactado, {});
    assert.deepEqual(r.saldo, { ARS: 2000 });
  });
});

describe('formatos', () => {
  it('formatea horas, montos y meses', () => {
    assert.equal(formatoHoras(45), '45 min');
    assert.equal(formatoHoras(120), '2 h');
    assert.equal(formatoHoras(125.4), '2 h 5 min');
    assert.equal(formatoMonto(1500000), '$ 1.500.000');
    assert.equal(formatoMonto(-1234.5, 'USD'), '−US$ 1.234,50');
    assert.equal(sumarMeses('2026-12', 1), '2027-01');
    assert.equal(sumarMeses('2026-01', -1), '2025-12');
  });

  it('lee montos escritos a la argentina', () => {
    assert.equal(leerMonto('500.000'), 500000);
    assert.equal(leerMonto('$ 1.234,5'), 1234.5);
    assert.equal(leerMonto('1234.5'), 1234.5);
    assert.equal(leerMonto('abc'), null);
    assert.equal(leerMonto(''), null);
  });
});
