import assert from 'node:assert/strict';
import { test } from 'node:test';

import { estadoDelVencimiento, sugerencia, textoDelSeguimiento } from './seguimiento-plazos';
import type { SeguimientoVencimiento } from './tipos';

const paso = (estado: SeguimientoVencimiento['estado'], fecha: string, i = 0): SeguimientoVencimiento => ({ id: `${estado}${fecha}`, vencimiento_id: 'v', estado, fecha, detalle: null, created_at: `2027-01-01T00:00:0${i}Z` });
const v = (seguimiento: SeguimientoVencimiento[], cumplido = false) => ({ fecha: '2027-02-16', cumplido, seguimiento });

test('en qué quedó cada uno', () => {
  assert.equal(estadoDelVencimiento({ cumplido: false }).estado, 'pendiente');
  assert.equal(textoDelSeguimiento(v([])), null);
  assert.equal(textoDelSeguimiento(v([paso('pedido', '2027-02-01')])), 'Pedido el 01/02/2027');
  // Aunque se carguen desordenados.
  assert.equal(textoDelSeguimiento(v([paso('reiterado', '2027-02-12'), paso('pedido', '2027-02-01'), paso('reiterado', '2027-02-08')])), 'Reiterado 2 veces, la última el 12/02/2027');
});

test('cumplido lo dice el vencimiento; si se vuelve atrás, queda lo pedido', () => {
  const l = [paso('pedido', '2027-02-01'), paso('cumplido', '2027-02-10')];
  assert.equal(textoDelSeguimiento(v(l, true)), 'Cumplido el 10/02/2027');
  assert.equal(estadoDelVencimiento(v([...l, paso('pendiente', '2027-02-11')])).estado, 'pedido');
  // Marcado antes de que existiera el seguimiento.
  assert.deepEqual(estadoDelVencimiento(v([], true)), { estado: 'cumplido', desde: null, reiteraciones: 0 });
});

test('si venció sin cumplirse, sugiere reiterar', () => {
  const pedido = [paso('pedido', '2027-02-01')];
  assert.equal(sugerencia(v(pedido), '2027-02-16'), null);
  assert.equal(sugerencia(v(pedido), '2027-02-17'), 'Venció hace 1 día y no figura cumplido. Conviene reiterarlo.');
  assert.match(sugerencia(v([]), '2027-02-18')!, /pedilo y anotalo/);
  assert.equal(sugerencia(v([...pedido, paso('reiterado', '2027-02-17')]), '2027-02-20'), null);
  assert.equal(sugerencia(v(pedido, true), '2027-02-20'), null);
});
