import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bloqueDeFeriados } from '../../supabase/functions/_shared/feriados';

const HOY = '2027-01-02';

test('el feriado del 20/11/2026 es el lunes 23', () => {
  const b = bloqueDeFeriados('tdf', HOY);
  assert.match(b, /- lunes 23\/11\/2026: Día de la Soberanía Nacional, trasladado del viernes 20\/11\/2026\n/);
  assert.doesNotMatch(b, /- viernes 20\/11\/2026/);
  // El 12/10/2026 cae lunes: no se traslada.
  assert.match(b, /- lunes 12\/10\/2026: Día del Respeto a la Diversidad Cultural\n/);
});

test('cada provincia lleva lo suyo y solo lo suyo', () => {
  const tdf = bloqueDeFeriados('tdf', HOY);
  assert.match(tdf, /1\/6\/2026: Día de la Provincia de Tierra del Fuego \(provincial\)/);
  assert.match(tdf, /Feria judicial de verano 2026\/2027: del 17\/12\/2026 al 31\/1\/2027/);
  assert.doesNotMatch(bloqueDeFeriados('pba', HOY), /Tierra del Fuego/);
  const otra = bloqueDeFeriados('otra', HOY);
  assert.match(otra, /no están cargados: hay que confirmarlos/);
  assert.doesNotMatch(otra, /\(provincial\)|Ferias judiciales cargadas|solo para la justicia/);
});

test('no dice nada de antes de lo cargado, y los no laborables van aparte', () => {
  const b = bloqueDeFeriados('tdf', '2026-03-01');
  assert.match(b, /^<feriados desde="1\/1\/2026"/);
  assert.match(b, /No laborables[^<]*- lunes 23\/3\/2026/);
  assert.equal(b.match(/2\/4\/2026/g)?.length, 1, 'Jueves Santo y Malvinas el mismo día: va como feriado');
  assert.match(bloqueDeFeriados('tdf', HOY), /fines turísticos de 2027 todavía no están cargados/);
  assert.doesNotMatch(b.split('No laborables')[0], /- lunes 23\/3\/2026/);
});
