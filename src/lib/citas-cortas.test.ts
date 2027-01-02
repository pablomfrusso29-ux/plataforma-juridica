import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { leerEscrito } from './argumentos';
import { acortarCitas, citadasEnElTexto, sinCitasDe } from './citas-cortas';
import type { FuenteProblema } from './tipos';

import { fueLeida } from '../../supabase/functions/_shared/fuente-leida';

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
  assert.match(corto, /Fallo \(Cámara Inventada, 1\/4\/2022, "ROLES C\/ OTROS", expte\. 1, p\. 3\)\. Otra vez \("ROLES C\/ OTROS", ya citado, p\. 3\)\.$/);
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

test('el Código Civil y Comercial y su comentario se abrevian después de la primera vez', () => {
  const C = 'Código Civil y Comercial de la Nación';
  const cc = [f('n1', `${C} (Ley 26.994), art. 658`), f('n2', `${C} (Ley 26.994), art. 659`), f('d1', `${C} comentado (Infojus), comentario al art. 658`, 10), f('d2', `${C} comentado (Infojus), comentario al art. 659`, 12)];
  const [n1, n2, d1, d2] = cc.map((x) => `(${x.cita}${x.pagina ? `, p. ${x.pagina}` : ''})`);
  const corto = acortarCitas(`Uno ${n1} ${d1}. Dos ${n2} ${d2}. Tres ${n1} ${n2}.`, cc);
  assert.equal(corto, `Uno (${C}, CCyC, art. 658) (${C} comentado (Infojus), comentario al art. 658, p. 10). Dos (CCyC, art. 659) (CCyC comentado, art. 659, p. 12). Tres (CCyC, arts. 658 y 659).`);
  assert.equal(acortarCitas(corto, cc), corto);
  assert.deepEqual(leerEscrito(corto, cc).flatMap((p) => p.trozos).flatMap((t) => t.fuente?.id ?? []), ['n1', 'd1', 'n2', 'd2', 'n1']);
});

test('las comillas salen rectas y la cita se puede tocar con las dos formas', () => {
  const t = `Dijo que «corresponde» ${c('fallo')}.`;
  const corto = acortarCitas(t, fs);
  assert.ok(!/[«»]/.test(corto) && corto.startsWith('Dijo que "corresponde" (Cámara'));
  for (const x of [t, corto]) assert.ok(leerEscrito(x, fs)[0].trozos.some((y) => y.fuente?.id === 'fallo'), x);
});

test('saca del escrito las citas de lo que no se leyó y deja la frase', () => {
  const C = 'Código Civil y Comercial de la Nación';
  const cc = [f('n1', `${C} (Ley 26.994), art. 525`), f('d1', `${C} comentado (Infojus), comentario al art. 525`, 244), f('d2', `${C} comentado (Infojus), comentario al art. 526`, 246)];
  const servidor = `Caduca (${cc[0].cita}) (${cc[1].cita}, p. 244). Otra (${cc[2].cita}, p. 246).`;
  for (const t of [servidor, acortarCitas(servidor, cc)]) {
    assert.deepEqual(citadasEnElTexto(t, cc.slice(1)).map((x) => x.id), ['d1', 'd2']);
    const limpio = sinCitasDe(t, cc.slice(1));
    assert.match(limpio, /^Caduca \(Código .*art\. 525\)\. Otra\.$/);
    assert.deepEqual(citadasEnElTexto(limpio, cc.slice(1)), []);
  }
});

test('ninguna función le pasa a la IA una fuente sin texto como si la hubiera leído', () => {
  assert.equal(fueLeida({ texto: null, regla: ' ', pasaje: null }), false);
  assert.equal(fueLeida({ texto: null, regla: 'Resumen', pasaje: null }), true);
  for (const x of ['analizar-consulta', 'redactar-escrito', 'dialogar', 'cuadro-demanda']) assert.match(readFileSync(`supabase/functions/${x}/index.ts`, 'utf8'), /!== 'descartada' && fueLeida\(f\)/, x);
});

test('un fallo citado con otra página, con dos o sin ninguna se sigue reconociendo', () => {
  const x = { ...f('fx', 'Cámara Inventada, 1/4/2022, «ROLES C/ OTROS», expte. 1.', 3), clase: 'Fallos' } as FuenteProblema;
  const t = `Uno (${x.cita}, p. 3). Dos (${x.cita}, pp. 3 y 9). Tres (${x.cita}).`;
  const corto = acortarCitas(t, [x]);
  assert.match(corto, /Uno \(Cámara Inventada.*expte\. 1, p\. 3\)\. Dos \("ROLES C\/ OTROS", ya citado, pp\. 3 y 9\)\. Tres \("ROLES C\/ OTROS", ya citado\)\.$/);
  assert.equal(acortarCitas(corto, [x]), corto);
  for (const y of [t, corto]) assert.equal(leerEscrito(y, [x])[0].trozos.filter((z) => z.fuente?.id === 'fx').length, 3);
  assert.deepEqual(citadasEnElTexto('Va ("ROLES C/ OTROS", ya citado, p. 9).', [x]).length, 1);
  assert.equal(sinCitasDe(corto, [x]), 'Uno. Dos. Tres.');
});
