import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cronologiaDelCaso, cuantoFalta, leerVista, separarPreguntas, type MovimientoDeCaso } from './caso';
import type { Entrevista, Nota } from './tipos';

const mov = (id: string, fecha: string, created_at: string) =>
  ({ id, fecha, created_at, expediente_id: 'x', tipo: 'cedula', titulo: id, descripcion: null }) as MovimientoDeCaso;
const nota = (id: string, created_at: string) => ({ id, caso_id: 'c', expediente_id: null, texto: id, created_at }) as Nota;
const audio = (id: string, fecha_entrevista: string, created_at: string) => ({ id, fecha_entrevista, created_at }) as Entrevista;

test('una pestaña desconocida o ausente abre el resumen', () => {
  assert.equal(leerVista(undefined), 'resumen');
  assert.equal(leerVista('cualquiera'), 'resumen');
  assert.equal(leerVista('plazos'), 'plazos');
  assert.equal(leerVista(['documentos', 'plazos']), 'documentos');
});

test('la cronología va de lo más nuevo a lo más viejo, por la fecha del hecho', () => {
  const r = cronologiaDelCaso({
    caso: { fecha_inicio: '2026-12-01', fecha_cierre: null, etapa: 'tramite' },
    // Se cargó último, pero pasó antes.
    movimientos: [mov('viejo', '2026-12-02', '2026-12-20T15:00:00Z'), mov('nuevo', '2026-12-10', '2026-12-10T15:00:00Z')],
    entrevistas: [audio('charla', '2026-12-05', '2026-12-05T15:00:00Z')],
    notas: [nota('apunte', '2026-12-07T15:00:00Z')],
  });
  assert.deepEqual(r.map((h) => h.clave), ['m-nuevo', 'n-apunte', 'e-charla', 'm-viejo', 'inicio']);
});

test('un escrito presentado sin expediente va a la cronología; con movimiento no se repite', () => {
  const r = cronologiaDelCaso({
    caso: { fecha_inicio: '2026-12-01', fecha_cierre: null, etapa: 'tramite' },
    movimientos: [mov('m', '2026-12-10', '2026-12-10T15:00:00Z')],
    entrevistas: [],
    notas: [],
    escritos: [
      { id: 'suelto', titulo: 'Recurso', presentado_el: '2026-12-12', presentado_en: null },
      { id: 'conMov', titulo: 'Nota', presentado_el: '2026-12-10', presentado_en: 'm' },
      { id: 'borrador', titulo: 'Otro', presentado_el: null, presentado_en: null },
    ],
  });
  assert.deepEqual(r.map((h) => h.clave), ['p-suelto', 'm-m', 'inicio']);
});

test('en el mismo día, el cierre va arriba, el inicio abajo y lo último cargado primero', () => {
  const dia = '2026-12-10';
  const datos = {
    movimientos: [mov('a', dia, '2026-12-10T13:00:00Z'), mov('b', dia, '2026-12-10T16:00:00Z')],
    entrevistas: [],
    notas: [],
  };
  const cerrado = cronologiaDelCaso({ caso: { fecha_inicio: dia, fecha_cierre: dia, etapa: 'cerrado' }, ...datos });
  assert.deepEqual(cerrado.map((h) => h.clave), ['cierre', 'm-b', 'm-a', 'inicio']);
  // Un caso reabierto puede conservar la fecha de cierre: no se muestra.
  const reabierto = cronologiaDelCaso({ caso: { fecha_inicio: dia, fecha_cierre: dia, etapa: 'tramite' }, ...datos });
  assert.ok(!reabierto.some((h) => h.clase === 'cierre'));
});

test('cuánto falta para un vencimiento', () => {
  assert.equal(cuantoFalta('2026-12-24', '2026-12-24'), 'Vence hoy');
  assert.equal(cuantoFalta('2026-12-24', '2026-12-25'), 'Vence mañana');
  assert.equal(cuantoFalta('2026-12-24', '2027-01-02'), 'Vence en 9 días');
  assert.equal(cuantoFalta('2026-12-24', '2026-12-23'), 'Venció ayer');
  assert.equal(cuantoFalta('2026-12-24', '2026-12-20'), 'Venció hace 4 días');
});

test('«Falta saber» se separa en renglones sin perder texto', () => {
  assert.deepEqual(separarPreguntas(null), []);
  assert.deepEqual(separarPreguntas('¿Hubo sanciones? ¿Cómo se notificó?'), ['¿Hubo sanciones?', '¿Cómo se notificó?']);
  assert.deepEqual(separarPreguntas('- ¿Uno?\n2) Pedir el legajo'), ['¿Uno?', 'Pedir el legajo']);
  assert.deepEqual(separarPreguntas('¿Uno? Revisar el nombre del organismo. Sobre el pago, ¿cuándo fue? Confirmar la fecha.'), [
    '¿Uno?',
    'Revisar el nombre del organismo.',
    'Sobre el pago, ¿cuándo fue?',
    'Confirmar la fecha.',
  ]);
  // Repetida, una sola vez: se tilda por su texto.
  assert.deepEqual(separarPreguntas('¿Uno? ¿Uno?'), ['¿Uno?']);
});

test('las preguntas numeradas en un solo renglón se separan', () => {
  assert.deepEqual(separarPreguntas('1) Cuándo se notificó el rechazo. 2) Si decía que agotaba la vía (Ley 141, inc. 9) y el plazo. 3) Si cubría todos los días.'), [
    'Cuándo se notificó el rechazo.',
    'Si decía que agotaba la vía (Ley 141, inc. 9) y el plazo.',
    'Si cubría todos los días.',
  ]);
  assert.deepEqual(separarPreguntas('Si cobró los 2) meses'), ['Si cobró los 2) meses']);
});

test('una aclaración no queda como pregunta suelta', () => {
  const explicada = '¿Entraste el 5 de abril de 2018 o antes? Dijiste « casi diez años », y esa fecha da algo menos de nueve.';
  assert.deepEqual(separarPreguntas(`${explicada}\n¿Firmaste algo?`), [explicada, '¿Firmaste algo?']);
  assert.deepEqual(separarPreguntas('¿Firmó algo? Hay que pedir el legajo.'), ['¿Firmó algo?', 'Hay que pedir el legajo.']);
  assert.deepEqual(separarPreguntas('¿Firmó algo? Confirmar la fecha.'), ['¿Firmó algo?', 'Confirmar la fecha.']);
  assert.deepEqual(separarPreguntas('El recibo no dice la fecha. ¿Cuándo entró?'), ['El recibo no dice la fecha.', '¿Cuándo entró?']);
  assert.deepEqual(separarPreguntas('¿Cuánto le pasa por mes? Confirmalo con los comprobantes.'), ['¿Cuánto le pasa por mes? Confirmalo con los comprobantes.']);
  assert.deepEqual(separarPreguntas('Control: se entendió «Tomaría» al hablar del crédito. ¿Con qué banco es?'), ['Control: se entendió «Tomaría» al hablar del crédito. ¿Con qué banco es?']);
});
