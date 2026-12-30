import assert from 'node:assert/strict';
import { test } from 'node:test';

import { enLetras, mensajeDeCobro, mensajeDeSaldo, montoEnLetras, NO_ES_FACTURA, reciboHtml } from './recibos';

const COBRO = { fecha: '2026-12-10', monto: 150000, moneda: 'ARS', concepto: null, medio: 'Transferencia' };

test('los importes en letras', () => {
  const casos: [number, string][] = [
    [0, 'cero'],
    [21, 'veintiuno'],
    [100, 'cien'],
    [101, 'ciento uno'],
    [342, 'trescientos cuarenta y dos'],
    [1000, 'mil'],
    [21000, 'veintiún mil'],
    [31001, 'treinta y un mil uno'],
    [150000, 'ciento cincuenta mil'],
    [201000, 'doscientos un mil'],
    [1000000, 'un millón'],
    [2500000, 'dos millones quinientos mil'],
    [21000000, 'veintiún millones'],
    [1000000000, 'mil millones'],
  ];
  for (const [n, t] of casos) assert.equal(enLetras(n), t);
  assert.equal(montoEnLetras(1000.5, 'ARS'), 'pesos mil con 50/100');
  assert.equal(montoEnLetras(0.29, 'ARS'), 'pesos cero con 29/100');
  assert.equal(montoEnLetras(200, 'USD'), 'dólares estadounidenses doscientos');
});

test('el recibo dice que no es factura y no deja renglones vacíos', () => {
  const abogado = { nombre: 'Letrada (ejemplo)', matricula: null, domicilio_constituido: null };
  const h = reciboHtml({ cobro: COBRO, cliente: { nombre: 'Empresa <ejemplo>', documento: null }, abogado });
  assert.ok(h.includes(NO_ES_FACTURA));
  assert.ok(h.includes('Empresa &lt;ejemplo&gt;'));
  assert.ok(h.includes('pesos ciento cincuenta mil ($ 150.000)'));
  assert.ok(h.includes('Honorarios profesionales'));
  assert.ok(!h.includes('<th>Caso</th>') && !h.includes('Matrícula'));
});

test('el recordatorio sale solo si debe, y no suma monedas', () => {
  assert.equal(mensajeDeSaldo({ ARS: 0, USD: -5 }), null);
  assert.match(mensajeDeSaldo({ ARS: 1000, USD: 50 })!, /pendiente de \$ 1\.000 y US\$ 50\./);
});

test('el aviso de cobro dice cuánto, cuándo y por qué', () => {
  assert.equal(mensajeDeCobro({ ...COBRO, concepto: 'Abono de diciembre' }), 'Hola, te confirmo que recibí tu pago de $ 150.000 del 10/12/2026, por: Abono de diciembre. ¡Gracias!');
});
