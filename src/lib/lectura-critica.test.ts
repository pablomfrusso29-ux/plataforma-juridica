import assert from 'node:assert/strict';
import { test } from 'node:test';

import { citaCorta, pedidoDeCorreccion, prepararPuntos, type PuntoCrudo } from '../../supabase/functions/_shared/lectura-critica';

// Escrito inventado.
const ESCRITO = ['INICIA DEMANDA', 'El local se alquiló por "tres años" a $500.000 por mes (Ley 26.994, art. 1187).', 'Reclamo $9.000.000 por seis meses impagos.', 'Será justicia.'].join('\n\n');
const punto = (x: Partial<PuntoCrudo> = {}): PuntoCrudo => ({
  parrafo: '3',
  cita: 'Reclamo $9.000.000 por seis meses impagos',
  clase: 'monto',
  lo_que_ya_dice: 'nada',
  sigue_en_pie: true,
  importancia: 'media',
  titulo: 'El monto no cierra.',
  ataque: 'Seis meses a $500.000 son $3.000.000.',
  sugerencia: 'Corregí el monto o explicá la diferencia.',
  ...x,
});
const preparar = (crudos: PuntoCrudo[], material: string[] = [ESCRITO]) => prepararPuntos(ESCRITO, crudos, new Map([['caso-1', { cita: 'Código Civil y Comercial, art. 1208', pagina: null }]]), material);

test('un punto queda unido a su párrafo, y los graves van primero', () => {
  const r = preparar([punto(), punto({ importancia: 'alta', titulo: 'Grave' })]);
  assert.deepEqual(r.map((p) => p.titulo), ['Grave', 'El monto no cierra']);
  assert.equal(r[0].antes, 'Reclamo $9.000.000 por seis meses impagos.');
});

test('lo citado se busca en todo el escrito; si no está, el punto no se muestra', () => {
  assert.equal(preparar([punto({ parrafo: 'P1' })])[0].antes, 'Reclamo $9.000.000 por seis meses impagos.');
  // Las comillas pueden venir distintas.
  assert.match(preparar([punto({ parrafo: '2', cita: '«alquiló por “tres años” a $500.000»' })])[0].antes!, /^El local/);
  assert.equal(preparar([punto({ cita: 'Reclamo $12.000.000' })]).length, 0);
});

test('lo que falta va con el párrafo donde iría, sin cita', () => {
  const [p] = preparar([punto({ cita: '', clase: 'sin_prueba' })]);
  assert.equal(p.cita, null);
  assert.match(p.antes!, /^Reclamo/);
  assert.equal(preparar([punto({ cita: '', parrafo: '' })])[0].antes, null);
});

test('lo que el escrito ya resuelve no se marca', () => assert.equal(preparar([punto({ sigue_en_pie: false })]).length, 0));

test('no pasa una norma ni un fallo que la IA no leyó', () => {
  const ataque = 'El monto no da. El art. 1187 fija el plazo. El art. 9999 lo impide. Así lo dijo «Pérez c/ Gómez». Lo repite Fallos: 300:100.';
  assert.equal(preparar([punto({ ataque })])[0].ataque, 'El monto no da. El art. 1187 fija el plazo.');
  assert.match(preparar([punto({ ataque })], [ESCRITO, 'PÉREZ C/ GÓMEZ s/ cobro'])[0].ataque, /Pérez c\/ Gómez/);
  // Si era todo lo que decía, el punto no se muestra.
  assert.equal(preparar([punto({ ataque: 'Lo impide el art. 9999.' })]).length, 0);
});

test('las marcas de lo leído se cambian por su cita, y las inventadas se sacan', () => {
  const [p] = preparar([punto({ ataque: 'Debe el precio [caso-1]. Y los intereses [ccyc-768].' })]);
  assert.equal(p.ataque, 'Debe el precio (Código Civil y Comercial, art. 1208). Y los intereses.');
});

test('las citas de las leyes van cortas, y las de los fallos enteras', () => {
  assert.equal(citaCorta('Ley provincial N.º 804 — Política pública: resolución de disputas - Mediación, art. 18 — Obligatoriedad'), 'Ley provincial N.º 804, art. 18');
  assert.equal(citaCorta('Código Civil y Comercial de la Nación (Ley 26.994), art. 526'), 'CCyC, art. 526');
  assert.equal(citaCorta('Cámara, «A. c/ B.», expte. 1/2025'), 'Cámara, «A. c/ B.», expte. 1/2025');
});

test('el pedido de corrección entra en un mensaje y dice cuáles van', () => {
  const puntos = preparar([punto(), punto({ cita: '', titulo: 'Otro' })]);
  const todo = pedidoDeCorreccion(puntos, [0, 1], 5000);
  assert.deepEqual(todo.van, [0, 1]);
  assert.match(todo.pedido, /1\. El monto no cierra\. Dice «Reclamo[\s\S]*2\. Otro\. Iría cerca de/);
  const corto = pedidoDeCorreccion(puntos, [0, 1], todo.pedido.length - 1);
  assert.deepEqual(corto.van, [0]);
});
