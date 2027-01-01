import assert from 'node:assert/strict';
import test from 'node:test';

import { conDuracionContada, controlarEscrito } from './control-escrito';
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

const familia = { problema: { materia: 'familia' }, tipo: 'demanda', hoy: '2027-01-01' };
const avisos = (t: string, x = {}) => controlarEscrito(t, { ...familia, ...x });

test('avisa si la duración no coincide con las fechas', () => {
  assert.match(avisos('Convivimos durante nueve años, desde 02 de junio de 2013 hasta el 10 de septiembre de 2026, sin inscribir la unión.')[0], /Dice nueve años, .* hay 13 años y 3 meses/);
  assert.match(avisos('Trabajó 3 años, del 1/2/2020 al 1/2/2026.')[0], /hay 6/);
  for (const t of ['Convivimos nueve años, desde el 2 de junio de 2017 hasta el 10 de septiembre de 2026.', 'Convivimos nueve años, desde octubre de 2016 hasta septiembre de 2026.', 'Mi hijo de 7 años vivió allí desde el 1/2/2025 hasta el 1/2/2026.']) assert.deepEqual(avisos(t), [], t);
});

test('cuenta los años con las fechas para corregir la duración', () => {
  const t = (n: string) => `Cesó la unión. Convivimos durante ${n} años, desde el 2 de junio de 2013 hasta el 10 de septiembre de 2026.`;
  assert.deepEqual(conDuracionContada(t('nueve')), { texto: t('trece'), anios: 'trece años' });
  assert.equal(conDuracionContada(t('9'))?.texto, t('13'));
  assert.equal(conDuracionContada(t('trece')), null);
});

test('avisa si dos personas tienen el mismo DNI', () => {
  assert.match(avisos('ACTORA INVENTADA, de 41 años, DNI 20000000, dice.\nEl demandado es OTRO EJEMPLO, DNI 20.000.000.')[0], /ACTORA INVENTADA y OTRO EJEMPLO figuran con el mismo DNI/);
  assert.deepEqual(avisos('ACTORA INVENTADA, DNI 20000000.\nLa actora, Actora Inventada, DNI 20000000, y Otro Ejemplo, DNI 30000000.'), []);
});

test('avisa si el escrito no dice lo mismo que la ficha del cliente', () => {
  const cliente = { cliente: 'Actriz Inventada', documento: '20000000' };
  assert.equal(avisos('ACTORA INVENTADA, DNI 30000000, dice.', { cliente }).length, 2);
  assert.deepEqual(avisos('ACTRIZ INVENTADA, DNI 20.000.000, dice.', { cliente }), []);
  assert.deepEqual(avisos('La actora, DNI [completar: DNI del actor], demanda a Otro Ejemplo, DNI 30000000.', { cliente }), []);
});

test('avisa importes iguales, mayores al gasto o sin formato, y el juez repetido', () => {
  const t = (c: string, a: string) => `1) Se fije una compensación económica de ${c}, en un pago.\n2) Se fije una cuota alimentaria mensual a favor del hijo de ${a}.\nEl costo mensual del hijo es, según estimo, de $1.800.000.`;
  const todos = avisos(t('2500000', '2500000'));
  assert.equal(todos.length, 3);
  assert.match(todos[0], /mismo importe/);
  assert.match(todos[1], /supera el gasto/);
  assert.match(todos[2], /2500000 va como/);
  assert.deepEqual(avisos(t('$9.000.000', '$1.500.000')), []);
  assert.equal(avisos('Señor/a Juez/a de Familia de Ushuaia Juez de Familia:').length, 1);
  assert.deepEqual(avisos('Señor juez o señora jueza de Familia:'), []);
});
