import assert from 'node:assert/strict';
import test from 'node:test';

import { controlarEscrito } from './control-escrito';
import { liquidar, LIQUIDACION_VACIA, pesos } from './liquidacion';

const base = { problema: { materia: 'laboral' }, tipo: 'demanda', hoy: '2026-12-29', egreso: '2026-11-27' };
const cuantos = (t: string, x = {}) => controlarEscrito(t, { ...base, ...x }).length;

test('avisa las normas en blanco, no los demás datos', () => {
  const [a, ...otros] = controlarEscrito('[completar: norma que fija el preaviso] [completar: norma y monto] [completar: DNI del actor]', base);
  assert.ok(a.startsWith('Quedaron 2 normas') && otros.length === 0);
});

test('avisa lo que se afirma con la confirmación al lado, no la marca que reemplaza al hecho', () => {
  const [a, ...otros] = controlarEscrito('El aviso fue dado en tiempo y forma [completar: confirmar la constancia]. Los aportes fueron ingresados (completo) [completar: verificar en ARCA].', base);
  assert.match(a, /«El aviso fue dado en tiempo y forma»; «Los aportes fueron ingresados \(completo\)»/);
  assert.equal(otros.length, 0);
  assert.equal(cuantos('El aviso se dio [completar: fecha y medio del aviso, si hay constancia].'), 0);
  assert.equal(cuantos('Documental:\n[completar: verificar qué recibos hay]'), 0);
});

test('multas derogadas: avisa si las reclama, no si explica que no van', () => {
  assert.equal(cuantos('j) Agravamientos por la incorrecta registración.'), 1);
  assert.equal(cuantos('Se reclama la indemnización del art. 8 de la Ley 24.013.'), 1);
  assert.equal(cuantos('Las multas de la Ley 24.013 fueron derogadas.'), 0);
  assert.equal(cuantos('La irregularidad se informa a ARCA (Ley 24.013, art. 7 ter).'), 0);
  assert.equal(cuantos('Agravamientos por la incorrecta registración.', { egreso: '2023-05-05' }), 0);
});

test('períodos prescriptos: solo donde se reclama plata', () => {
  assert.equal(cuantos('h) Salarios adeudados desde marzo de 2019.'), 1);
  assert.equal(cuantos('Ingresó el 4/3/2019 y fue registrado el 1/9/2019.'), 0);
  assert.equal(cuantos('Se reclaman diferencias salariales desde enero de 2025.'), 0);
});

test('el trámite de la Provincia', () => {
  assert.equal(cuantos('Tramite por el proceso laboral ordinario y se corra traslado por el plazo de diez días.'), 2);
  assert.equal(cuantos('Tramite por el proceso sumario.'), 0);
});

test('el total tiene que ser el de la app', () => {
  const liquidacion = liquidar({ ...LIQUIDACION_VACIA, ingreso: '2019-03-04', egreso: '2026-11-27', registrado: 1230000 }, base.hoy)!;
  assert.equal(cuantos('Total: $1', { liquidacion }), 1);
  assert.equal(cuantos(`Total: ${pesos(liquidacion.total)}`, { liquidacion }), 0);
});

test('fuera de lo laboral solo mira las normas en blanco', () => {
  assert.equal(cuantos('Multa del proceso ordinario.', { problema: { materia: 'Administrativo' } }), 0);
});
