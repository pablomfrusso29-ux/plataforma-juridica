import assert from 'node:assert/strict';
import { test } from 'node:test';

import { convieneLeer, estadoDeLosEnlaces, nombrarResoluciones, OTRO_ARCHIVO, resolucionesSinLeer, sinIdentificar, sumarArchivos } from './archivos-sumados';

// Enlaces inventados.
const K = 'https://kayen.justierradelfuego.gov.ar';
const enlaces = [
  { url: `${K}/get_pdf/aaaaaa11`, clase: 'resolucion' as const },
  { url: `${K}/get_pdf/bbbbbb22`, clase: 'resolucion' as const },
  { url: `${K}/escrito-archivo/cccccc33`, clase: 'copia' as const },
];
const f = (name: string, size = 1) => ({ uri: `blob:${name}`, name, mimeType: 'application/pdf', size });
const estados = (s: ReturnType<typeof sumarArchivos>, leidos: string[] = []) => estadoDeLosEnlaces(enlaces, s, leidos).map((e) => e.estado);

test('cada archivo subido en su renglón marca solo ese', () => {
  let s = sumarArchivos(enlaces, [], [f('uno.pdf')], enlaces[0].url);
  assert.deepEqual(estados(s), ['listo', 'falta', 'falta']);
  assert.equal(convieneLeer(enlaces, s, []), false);
  s = sumarArchivos(enlaces, s, [f('dos.pdf')], enlaces[1].url);
  assert.equal(convieneLeer(enlaces, s, []), true);
  const e = estadoDeLosEnlaces(enlaces, s, ['blob:uno.pdf', 'blob:dos.pdf']);
  assert.deepEqual(e.map((x) => [x.nombre, x.estado]), [['Resolución 1', 'leido'], ['Resolución 2', 'leido'], ['Copia', 'falta']]);
  assert.deepEqual(resolucionesSinLeer(e), []);
  assert.equal(convieneLeer(enlaces, s, ['blob:uno.pdf', 'blob:dos.pdf']), false);
});

test('subidos juntos, no se adivina cuál es cada uno', () => {
  const s = sumarArchivos(enlaces, [], [f('x.pdf'), f('y.pdf')], null);
  assert.deepEqual(estados(s, ['blob:x.pdf', 'blob:y.pdf']), ['falta', 'falta', 'falta']);
  assert.equal(sinIdentificar(enlaces, s).length, 2);
  // Con tantos archivos como enlaces no hace falta preguntar.
  const todos = sumarArchivos(enlaces, s, [f('z.pdf')], null);
  assert.equal(sinIdentificar(enlaces, todos).length, 0);
  assert.deepEqual(estados(todos), ['listo', 'listo', 'listo']);
  assert.deepEqual(estados(todos, ['blob:x.pdf', 'blob:y.pdf', 'blob:z.pdf']), ['leido', 'leido', 'leido']);
  // Uno que no es de la cédula no cuenta.
  assert.deepEqual(estados(todos.map((x, i) => (i ? x : { ...x, es: OTRO_ARCHIVO }))), ['falta', 'falta', 'falta']);
});

test('el código del enlace en el nombre alcanza, y el mismo archivo no se suma dos veces', () => {
  const s = sumarArchivos(enlaces, [], [f('bbbbbb22.pdf'), f('bbbbbb22.pdf')], null);
  assert.equal(s.length, 1);
  assert.deepEqual(estados(s), ['falta', 'listo', 'falta']);
  assert.equal(sumarArchivos(enlaces, s, [f('otra.pdf', 2)], enlaces[1].url).length, 1);
});

test('sin enlaces se lee lo que se suma; las que faltan se nombran juntas', () => {
  assert.equal(convieneLeer([], sumarArchivos([], [], [f('hoja.jpg')], null), []), true);
  assert.equal(nombrarResoluciones(['Resolución']), 'la resolución');
  assert.equal(nombrarResoluciones(['Resolución 1', 'Resolución 2']), 'las resoluciones 1 y 2');
});
