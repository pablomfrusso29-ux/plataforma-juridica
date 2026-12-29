import assert from 'node:assert/strict';
import { test } from 'node:test';

import { leerEscrito } from './argumentos';
import { acortarCitas } from './citas-cortas';
import type { FuenteProblema } from './tipos';

const f = (id: string, cita: string, pagina: number | null = null) => ({ id, clase: 'Normativa', cita, titulo: cita, pagina }) as FuenteProblema;
const LCT = 'Nacional, Ley 20.744 — Contrato de Trabajo (t.o. 1976), art.';
const CODIGO = 'Tierra del Fuego, Ley provincial N.º 147 — Código Procesal Civil, Comercial, Laboral, Rural y Minero, art.';
const fs = [
  f('a243', `${LCT} 243 — Comunicación`),
  f('a121', `${LCT} 121 — Concepto`),
  f('a123', `${LCT} 123 — Extinción del contrato de trabajo - Pago proporcional`),
  f('a92', `${LCT} 92 bis — Período de prueba`),
  f('c638', `${CODIGO} 638`),
  f('c642', `${CODIGO} 642`),
  f('arca', 'Nacional, Resolución General ARCA 5848/2026 — Certificado de trabajo (art. 80 de la Ley de Contrato de Trabajo), art. 4'),
  f('fallo', 'Cámara Inventada, 1/4/2022, «ROLES C/ OTROS», expte. 1.', 3),
];
const c = (id: string) => {
  const x = fs.find((y) => y.id === id)!;
  return `(${x.cita}${x.pagina ? `, p. ${x.pagina}` : ''})`;
};

test('la norma va entera la primera vez y después abreviada', () => {
  assert.equal(
    acortarCitas(`Uno ${c('a243')}. Dos ${c('a92')}.\nTres ${c('c638')}, cuatro ${c('c642')}. Cinco ${c('arca')}.`, fs),
    'Uno (Ley 20.744 de Contrato de Trabajo, LCT, art. 243). Dos (LCT, art. 92 bis).\nTres (Ley provincial N.º 147, Código Procesal Civil, Comercial, Laboral, Rural y Minero, art. 638), cuatro (Ley 147, art. 642). Cinco (Resolución General ARCA 5848/2026, Certificado de trabajo, art. 4).',
  );
});

test('las citas seguidas se juntan y el fallo repetido va corto', () => {
  const corto = acortarCitas(`Va ${c('a243')}. Junto ${c('a121')} ${c('a123')} ${c('c638')}. Fallo ${c('fallo')}. Otra vez ${c('fallo')}.`, fs);
  assert.match(corto, /Junto \(LCT, arts\. 121 y 123; Ley provincial N\.º 147, .* art\. 638\)\./);
  assert.match(corto, /Fallo \(Cámara Inventada, 1\/4\/2022, «ROLES C\/ OTROS», expte\. 1, p\. 3\)\. Otra vez \(«ROLES C\/ OTROS», ya citado, p\. 3\)\.$/);
  assert.equal(acortarCitas(corto, fs), corto);
  // Las citas cortas se siguen pudiendo tocar.
  assert.deepEqual(leerEscrito(corto, fs).flatMap((p) => p.trozos).flatMap((t) => t.fuente?.id ?? []), ['a243', 'a121', 'fallo', 'fallo']);
  assert.equal(leerEscrito(corto, fs)[0].trozos.map((t) => t.texto).join(''), corto);
});

test('lo que no es una cita de una fuente no se toca', () => {
  const t = 'Pedido (ver punto IV, art. 9 del reglamento interno) y (Ley 99.999, art. 1).';
  assert.equal(acortarCitas(t, fs), t);
  assert.ok(leerEscrito(t, fs)[0].trozos.every((x) => !x.fuente));
});

test('el convenio colectivo se abrevia igual que una ley', () => {
  const cct = [f('v5', 'Nacional, Convenio colectivo 507/07 — Vigiladores, art. 5 — Ámbito'), f('v9', 'Nacional, Convenio colectivo 507/07 — Vigiladores, art. 9')];
  assert.equal(acortarCitas(`Uno (${cct[0].cita}). Dos (${cct[1].cita}).`, cct), 'Uno (Convenio colectivo 507/07, Vigiladores, art. 5). Dos (Convenio colectivo 507/07, art. 9).');
});
