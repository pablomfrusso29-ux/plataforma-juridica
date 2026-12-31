import assert from 'node:assert/strict';
import { test } from 'node:test';

import { armarRevision, clausulasDecididas, compararTextos, contratoConCambios, mensajeParaElCliente, partirContrato, pendientes, type SalidaDeRevision, type Trozo } from '../../supabase/functions/_shared/contrato';

const CONTRATO = `[Página 1]
CONTRATO DE LOCACIÓN
Entre la LOCADORA y el LOCATARIO se celebra el presente contrato:
PRIMERA: La LOCADORA cede en alquiler el inmueble de la calle
Ejemplo 123, en buen estado.
SEGUNDA: El plazo es de 24 meses. TERCERA: El precio se ajusta cada tres meses y el pago
vence el día

1
[Página 2]
cinco de cada mes.
a) La mora es automática.
b) El interés es del 5% diario.`;

const vacia = { dice: '', por_que: '', normas: [], revisar: '', propuesta: '', para_cliente: '' };
const lee = (ts: Trozo[], sin: Trozo['tipo']) => ts.filter((t) => t.tipo !== sin).map((t) => t.texto).join('');

test('parte el contrato en párrafos y une lo que cortó el PDF', () => {
  const t = partirContrato(CONTRATO);
  assert.deepEqual(t.map((x) => x.texto.slice(0, 22)), ['CONTRATO DE LOCACIÓN', 'Entre la LOCADORA y el', 'PRIMERA: La LOCADORA c', 'SEGUNDA: El plazo es d', 'TERCERA: El precio se ', 'a) La mora es automáti', 'b) El interés es del 5']);
  assert.match(t[2].texto, /calle Ejemplo 123/);
  assert.match(t[4].texto, /vence el día cinco de cada mes\.$/);
  assert.equal(t[4].pagina, 1);
  assert.equal(t[5].pagina, 2);
});

const fuentes = [{ id: 'N1', cita: 'CCyC, art. 794', texto: 'Los jueces pueden reducir las penas.', url: null, vigencia: '' }];
const salida: SalidaDeRevision = {
  conclusion: 'Tiene un interés excesivo.',
  clausulas: [
    { ...vacia, titulo: 'Objeto', tramos: [1, 3], color: 'correcta' },
    { ...vacia, titulo: 'Interés por mora', tramos: [7, 7, 99], color: 'riesgosa', por_que: 'Art. 794', normas: ['N1', 'N7'], propuesta: 'b) El interés es del 5% mensual.', para_cliente: 'Bajar el interés.' },
    { ...vacia, titulo: 'Precio', tramos: [5, 7], color: 'negociar', por_que: 'Por el art. 1234.', propuesta: 'TERCERA: Otro texto\nque sigue en otro párrafo.' },
  ],
  faltan: [{ ...vacia, titulo: 'Rescisión', despues_de: 4, propuesta: 'El LOCATARIO puede rescindir.', para_cliente: 'Agregar cómo se termina.' }],
};

test('ordena por riesgo, saca lo que no existe y avisa lo que nadie revisó', () => {
  const r = armarRevision(salida, partirContrato(CONTRATO), fuentes);
  assert.deepEqual(r.clausulas.map((c) => [c.id, c.color]), [['C1', 'riesgosa'], ['C2', 'negociar'], ['C3', 'falta'], ['C4', 'correcta']]);
  assert.deepEqual(r.clausulas[0].tramos, [6]);
  assert.deepEqual(r.clausulas[0].normas, ['N1']);
  assert.equal(r.clausulas[0].norma_sin_fuente, false);
  assert.equal(r.clausulas[1].norma_sin_fuente, true);
  assert.deepEqual(r.clausulas[1].tramos, [4], 'el tramo 7 ya era de otra');
  assert.deepEqual(r.sueltos, [1, 3, 5]);
});

test('en los textos va el artículo, no la marca que usa la IA', () => {
  const mora = { ...salida.clausulas[1], por_que: 'N1 permite bajarlo.', revisar: 'Ver N1 y N8.' };
  const c = armarRevision({ ...salida, clausulas: [mora] }, partirContrato(CONTRATO), [{ ...fuentes[0], cita: 'Código Civil y Comercial, art. 794 (Ejecución)' }]).clausulas[0];
  assert.equal(c.por_que, 'art. 794 (Código Civil y Comercial) permite bajarlo.');
  assert.equal(c.revisar, 'Ver art. 794 (Código Civil y Comercial) y N8.');
  assert.equal(c.norma_sin_fuente, false);
});

test('el contrato con cambios se puede leer como estaba y como queda', () => {
  const tramos = partirContrato(CONTRATO);
  const r = armarRevision(salida, tramos, fuentes);
  const cambios = { C1: { decision: 'acepta' as const }, C2: { decision: 'deja' as const }, C3: { decision: 'acepta' as const, texto: 'Se puede rescindir\ncon aviso.' } };
  const doc = contratoConCambios(r, cambios);
  assert.deepEqual(doc.map((p) => lee(p, 'entra')).filter(Boolean), tramos.map((t) => t.texto));
  assert.deepEqual(doc.slice(4, 6), [[{ tipo: 'entra', texto: 'Se puede rescindir' }], [{ tipo: 'entra', texto: 'con aviso.' }]]);
  assert.deepEqual(doc.at(-1), [{ tipo: 'igual', texto: 'b) El interés es del 5% ' }, { tipo: 'sale', texto: 'diario.' }, { tipo: 'entra', texto: 'mensual.' }]);
  assert.equal(pendientes(clausulasDecididas(r, cambios)).length, 0);
  assert.equal(pendientes(clausulasDecididas(r, {})).length, 3);
  assert.match(mensajeParaElCliente('Locación', clausulasDecididas(r, cambios)), /contrato de locación\. Conviene pedir estos 2 cambios[\s\S]*1\. Interés por mora: Bajar/);
});

test('compara por palabras, y entero si cambia casi todo', () => {
  const ts = compararTextos('El plazo es de 24 meses corridos.', 'El plazo es de 36 meses corridos.');
  assert.deepEqual(ts.map((t) => t.tipo), ['igual', 'sale', 'entra', 'igual']);
  assert.deepEqual(compararTextos('Uno dos tres.', 'Nada que ver acá.').map((t) => t.tipo), ['sale', 'entra']);
  const [a, b] = ['a b c d e f g h', 'a x c d y z g h i'];
  assert.equal(lee(compararTextos(a, b), 'entra'), a);
  assert.equal(lee(compararTextos(a, b), 'sale'), b);
});

test('más párrafos nuevos que viejos, y menos', () => {
  const tramos = [{ pagina: null, texto: 'Uno.' }, { pagina: null, texto: 'Dos.' }];
  const con = (propuesta: string) => armarRevision({ conclusion: '', faltan: [], clausulas: [{ ...vacia, titulo: 'X', tramos: [1, 2], color: 'riesgosa', propuesta }] }, tramos, []);
  const queda = (p: string) => contratoConCambios(con(p), { C1: { decision: 'acepta' } }).map((x) => lee(x, 'sale'));
  assert.deepEqual(queda('A.\nB.\nC.'), ['A.', 'B.', 'C.']);
  assert.deepEqual(queda('A.'), ['A.', '']);
});
