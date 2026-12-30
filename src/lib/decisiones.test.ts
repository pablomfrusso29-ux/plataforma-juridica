import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bloqueDeDecisiones } from '../../supabase/functions/_shared/decisiones';

const estrategia = [
  { paso: 'Presentar la contestación', opciones: [] },
  {
    paso: 'Decidir qué reconocer',
    opciones: [
      { titulo: 'Reconocer y pagar', detalle: 'Depositar lo indiscutido.', requiere: 'Liquidación.' },
      { titulo: 'Discutir todo', detalle: 'Negar los rubros.' },
    ],
  },
];

test('lo que eligió el abogado llega a quien redacta', () => {
  const t = bloqueDeDecisiones(estrategia, { 'Decidir qué reconocer': 'Reconocer y pagar' });
  assert.match(t, /eligió «Reconocer y pagar»: Depositar lo indiscutido\. Requiere: Liquidación\./);
  assert.ok(!t.includes('SIN ELEGIR') && !t.includes('Presentar la contestación'));
});

test('lo que no eligió se marca, y una elección vieja no vale', () => {
  const viejas: (Record<string, string> | null)[] = [null, {}, { 'Decidir qué reconocer': 'Otra opción' }];
  for (const d of viejas) {
    const t = bloqueDeDecisiones(estrategia, d);
    assert.match(t, /SIN ELEGIR\. Opciones: «Reconocer y pagar» \(Depositar lo indiscutido\.\); «Discutir todo»/);
  }
});

test('sin decisiones no agrega nada', () => {
  assert.equal(bloqueDeDecisiones(null, null), '');
  assert.equal(bloqueDeDecisiones([estrategia[0]], {}), '');
});
