import assert from 'node:assert/strict';
import { test } from 'node:test';

import { alcanzaPara, calcularSaldo, creditosDe, gastoDeAnalisis, gastoDeDatos, gastoDeEscrito, hayQueAvisar, nivelDe, PAQUETES, type UsoIA } from './saldoIA';
import { REDACCIONES } from './redaccion';

const uso = (d: Partial<UsoIA>): UsoIA => ({ created_at: '2027-01-10T12:00:00Z', tipo: 'analisis', cantidad: 1, modelo: 'claude-sonnet-5-6', tokens_entrada: 0, tokens_salida: 0, busquedas_web: 0, ...d });
/** Gasta esos créditos justos, con Sonnet (US$10 por millón de salida). */
const gasta = (creditos: number, created_at: string) => uso({ created_at, tokens_salida: creditos * 14_000 });
const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} no es ${b}`);

test('cada llamada, en créditos', () => {
  cerca(creditosDe(uso({ tokens_entrada: 70_000 })), 1);
  cerca(creditosDe(uso({ modelo: 'claude-opus-5-5', tokens_salida: 7_000 })), 1);
  cerca(creditosDe(uso({ modelo: 'claude-haiku-5-5', tokens_entrada: 100_000 })), 0.01 / 0.14);
  cerca(creditosDe(uso({ modelo: 'claude-haiku-5-5', tokens_entrada: 200_000 })), 0.1 / 0.14);
  cerca(creditosDe(uso({ tipo: 'audio', cantidad: 60, modelo: 'deepgram nova-3', tokens_entrada: null, tokens_salida: null, busquedas_web: null })), (60 * 0.0043) / 0.14);
  cerca(creditosDe(uso({ busquedas_web: 14 })), 1);
});

const base = { cupo: 50, desde: '2027-01-01T03:00:00Z', ahora: '2027-01-20T12:00:00Z' };

test('primero se usan los del plan y después los comprados', () => {
  const compras = [{ fecha: '2027-01-02T12:00:00Z', creditos: 20 }];
  const s = calcularSaldo({ ...base, compras, usos: [gasta(30, '2027-01-03T12:00:00Z'), gasta(25, '2027-01-04T12:00:00Z')] });
  cerca(s.delPlan, 0);
  cerca(s.comprados, 15);
  cerca(s.usado, 55);
});

test('al cambiar el mes en Argentina se renueva el plan y pasan los comprados', () => {
  const compras = [{ fecha: '2027-01-02T12:00:00Z', creditos: 20 }];
  // 1/2 a las 2 UTC todavía es 31/1 en Argentina.
  const usos = [gasta(60, '2027-02-01T02:00:00Z'), gasta(5, '2027-02-01T04:00:00Z')];
  const s = calcularSaldo({ ...base, compras, usos, ahora: '2027-02-02T12:00:00Z' });
  cerca(s.delPlan, 45);
  cerca(s.comprados, 10);
  cerca(s.usado, 5);
  cerca(calcularSaldo({ ...base, compras, usos, ahora: '2027-03-02T12:00:00Z' }).queda, 60);
});

test('lo anterior al inicio no cuenta y el saldo no queda en rojo', () => {
  cerca(calcularSaldo({ ...base, compras: [], usos: [gasta(40, '2026-12-30T12:00:00Z')] }).queda, 50);
  // Lo que se pasó no se cobra de la compra siguiente.
  const s = calcularSaldo({ ...base, compras: [{ fecha: '2027-01-05T12:00:00Z', creditos: 10 }], usos: [gasta(80, '2027-01-04T12:00:00Z')] });
  cerca(s.queda, 10);
});

test('pocos y nada', () => {
  assert.equal(nivelDe({ queda: 11, cupo: 50 }), 'bien');
  assert.equal(nivelDe({ queda: 10, cupo: 50 }), 'pocos');
  assert.equal(nivelDe({ queda: 5, cupo: 0 }), 'pocos');
  assert.equal(nivelDe({ queda: 0.8, cupo: 50 }), 'nada');
});

test('cuándo se avisa antes de empezar', () => {
  const s = (queda: number) => ({ queda, delPlan: queda, comprados: 0, usado: 0, cupo: 50 });
  const g = (creditos: number) => ({ nombre: 'x', creditos });
  assert.equal(hayQueAvisar(s(50), g(5), false), true);
  assert.equal(hayQueAvisar(s(50), g(5), true), false);
  assert.equal(hayQueAvisar(s(50), g(1), false), false);
  // Con este trabajo se entra en «pocos»: se avisa igual.
  assert.equal(hayQueAvisar(s(12), g(4), true), true);
  assert.equal(hayQueAvisar(s(8), g(1), true), true);
});

test('cuánto gasta cada trabajo coincide con lo que se midió', () => {
  // Caso pesado con papeles: 7. Más el cuadro y la contestación: 13.
  assert.equal(gastoDeDatos(2).creditos + gastoDeAnalisis(['Laboral']).creditos, 7);
  assert.equal(gastoDeAnalisis(['Familia', 'Civil']).creditos, 8);
  assert.equal(gastoDeEscrito('carta-documento', 'Carta', 'Familia').creditos, 1);
  assert.equal(gastoDeEscrito('carta-documento', 'Carta', 'Laboral').creditos, 2);
  // Ninguno queda sin número.
  for (const r of REDACCIONES) assert.ok(gastoDeEscrito(r.id, r.titulo, null).creditos > 0);
});

test('paquetes', () => {
  assert.match(alcanzaPara(10), /1 caso con papeles o redactar 2 contestaciones/);
  // Comprar más nunca sale más caro por crédito.
  const porUno = PAQUETES.map((p) => p.precio / p.creditos);
  assert.deepEqual(porUno, [...porUno].sort((a, b) => b - a));
});
