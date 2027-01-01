import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { leerReclamos, reclamosDelPaso } from '../../supabase/functions/_shared/reclamos';

import { COMO_SIEMPRE, eleccionGuardada } from './como-se-hace';
import { indicacionesDelEscrito, LARGO_INDICACIONES } from './pedido-escrito';
import { conReclamos, escritoDelReclamo, estrategiaPorReclamo, plazosDelReclamo, reclamosDelEscrito } from './reclamos';
import type { PasoGuardado, Problema } from './tipos';

// Ejemplo inventado: un comerciante le reclama al locador y son tres cosas distintas.
const HOY = '2027-01-04';
const reclamos = {
  lista: ['Arreglos', 'Devolución del depósito', 'Cartel'].map((nombre) => ({ nombre, conviene: `Estrategia de ${nombre}.`, plazo: '' })),
  junto: 'Los arreglos y el depósito.',
  aparte: 'El cartel.',
  orden: 'Primero la carta.',
};
const paso = (p: string, suyos: string[], extra: Partial<PasoGuardado> = {}): PasoGuardado => ({
  paso: p, escrito: null, detalle: null, cuando: 'proximos', vence: false, decision: false, opciones: [], solo_con: null, reclamos: suyos, ...extra,
});
const estrategia = [
  paso('Intimar por carta', ['Arreglos', 'Devolución del depósito'], { cuando: 'ya', escrito: 'carta-documento' }),
  paso('Pedir el depósito', ['Devolución del depósito'], { escrito: 'demanda' }),
  paso('Constatar los daños', ['Arreglos'], { cuando: 'ya', vence: true }),
  paso('Sacar fotos', ['Cartel']),
];
const p = (extra: Partial<Problema> = {}) => ({ titulo: 'Local', estrategia, reclamos, decisiones: {}, plazo_sugerido: null, lado: 'particular', camino: 'intimacion', ...extra }) as Problema;

test('cada reclamo tiene sus pasos y lo compartido va una sola vez', () => {
  const e = estrategiaPorReclamo(p(), HOY)!;
  const nombres = (xs: { paso: { paso: string } }[]) => xs.map((x) => x.paso.paso);
  assert.deepEqual(nombres(e.compartidos), ['Intimar por carta']);
  assert.deepEqual(e.reclamos.map((r) => [r.nombre, nombres(r.pasos), nombres(r.compartidos), r.tieneEscrito]), [
    ['Arreglos', ['Constatar los daños'], ['Intimar por carta'], true],
    ['Devolución del depósito', ['Pedir el depósito'], ['Intimar por carta'], true],
    ['Cartel', ['Sacar fotos'], [], false],
  ]);
  assert.equal(e.delPlazo, 'Arreglos');
  assert.equal(escritoDelReclamo(p()), 'demanda');
  assert.equal(escritoDelReclamo(p({ camino: 'contestacion_demanda' })), null);
});

test('un solo reclamo o un análisis viejo se ven como siempre', () => {
  for (const r of [undefined, null, { ...reclamos, lista: reclamos.lista.slice(0, 1) }]) {
    assert.equal(estrategiaPorReclamo(p({ reclamos: r }), HOY), null);
    assert.equal(reclamosDelEscrito(p({ reclamos: r }), { escrito: 'demanda', paso: 'x' }, HOY), null);
  }
});

test('ningún paso queda oculto: sin reclamo conocido va con los compartidos', () => {
  const e = estrategiaPorReclamo(p({ estrategia: [...estrategia, paso('Suelto', []), paso('Ajeno', ['Otro']), 'Viejo'] }), HOY)!;
  assert.deepEqual(e.compartidos.map((x) => x.paso.paso).sort(), ['Ajeno', 'Intimar por carta', 'Suelto', 'Viejo']);
});

test('cada plazo de fondo va con su reclamo, y el que no es de ninguno no se pierde', () => {
  const xs = [{ reclamo: 'Compensación económica' }, { reclamo: 'Otro plazo' }];
  const todos = ['Alimentos', 'La compensación económica'];
  assert.deepEqual(plazosDelReclamo(xs, todos[1], todos), [xs[0]]);
  assert.deepEqual(plazosDelReclamo(xs, 'Alimentos', todos), []);
  assert.deepEqual(plazosDelReclamo(xs, null, todos), [xs[1]]);
});

test('limpia lo que devuelve la IA', () => {
  const r = leerReclamos({ lista: [{ nombre: ' «Arreglos»; ' }, { nombre: 'arreglos' }, {}, { nombre: 'Cartel.' }], junto: 1 })!;
  assert.deepEqual(r.lista.map((x) => x.nombre), ['Arreglos', 'Cartel']);
  assert.equal(r.junto, '');
  assert.equal(leerReclamos({ lista: [{ nombre: 'Cartel' }] }), null);
  assert.deepEqual(reclamosDelPaso(r, ['cartel']), ['Cartel']);
  assert.deepEqual(reclamosDelPaso(r, []), ['Arreglos', 'Cartel']);
  assert.deepEqual(reclamosDelPaso(null, ['Cartel']), []);
});

test('el escrito lleva los reclamos de su paso, y se pueden cambiar', () => {
  const van = (c: { escrito: string; paso: string; reclamos?: string[] }) => reclamosDelEscrito(p(), c, HOY);
  assert.deepEqual(van({ escrito: 'demanda', paso: 'Pedir el depósito' }), { van: ['Devolución del depósito'], no: ['Arreglos', 'Cartel'] });
  assert.deepEqual(van({ escrito: 'demanda', paso: 'Demanda' })?.no, []);
  assert.deepEqual(van({ escrito: 'demanda', paso: 'Pedir el depósito', reclamos: ['Cartel', 'Arreglos'] })?.van, ['Arreglos', 'Cartel']);
  // Al contestar se responde todo.
  assert.equal(van({ escrito: 'contestacion-demanda', paso: 'Contestar' }), null);
});

test('quien redacta sabe qué va y qué no, y se recupera al pedirlo de nuevo', () => {
  const familia = { titulo: 'Cuota alimentaria y vivienda', materia: 'Familia', contraargumentos: [] };
  const reparto = { van: ['Vivienda'], no: ['Alimentos', 'Compensación económica'] };
  const t = indicacionesDelEscrito(familia, 'demanda', conReclamos(COMO_SIEMPRE, reparto));
  assert.match(t, /^Reclamos de este escrito: Vivienda\. No pidas acá, porque va por separado: Alimentos; Compensación económica\./);
  assert.ok(!t.includes('Reclamá todo en este único escrito'));
  assert.ok(!t.includes('Puntos habituales'), 'los puntos de alimentos no van en la demanda de vivienda');
  assert.deepEqual(eleccionGuardada(t).reclamos, reparto);

  const todos = { van: ['Alimentos', 'Vivienda'], no: [] };
  const junto = indicacionesDelEscrito(familia, 'demanda', conReclamos(COMO_SIEMPRE, todos));
  assert.ok(junto.includes('Reclamá todo en este único escrito') && junto.includes('Puntos habituales'));
  assert.deepEqual(eleccionGuardada(junto).reclamos, todos);
  const largo = { van: Array(3).fill('x'.repeat(50)), no: Array(3).fill('y'.repeat(50)) };
  assert.ok(indicacionesDelEscrito(familia, 'demanda', { breve: true, fallos: false, algoMas: 'palabra '.repeat(200), reclamos: largo }).length <= LARGO_INDICACIONES);
});

test('el servidor pide los reclamos y los guarda con la estrategia', () => {
  const s = readFileSync('supabase/functions/analizar-consulta/index.ts', 'utf8');
  assert.match(s, /\n12\. reclamos: /);
  assert.match(s, /required: \['reclamos', 'paso'/);
  assert.match(s, /'contraargumentos', 'reclamos', 'estrategia'/);
  assert.match(s, /      estrategia,\n      reclamos,/);
});
