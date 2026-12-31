import assert from 'node:assert/strict';
import { test } from 'node:test';

import { marcarDecisivas, opcionesDe, opcionesLimpias, type ClaseGuardada } from '../../supabase/functions/_shared/preguntas';
import { avisosDeRevision, bloqueDeRevision, COMPLETAR, conRevision, partirRespuesta, puntosDeRevision, unirRespuesta, type RespuestaParaRevisar } from '../../supabase/functions/_shared/revision';
import { PREGUNTA_LIQUIDACION } from './liquidacion';

// Datos inventados.
const PREGUNTA = '¿La empresa avisó el despido con anticipación?';
const opciones = [
  { texto: 'Sí, por escrito', choca: '', perjudica: false },
  { texto: 'Sí, de palabra', choca: 'La carta dice que se avisó por escrito.', perjudica: false },
  { texto: 'No', choca: '', perjudica: true },
];
const clases: ClaseGuardada[] = [{ pregunta: PREGUNTA, quien: 'cliente', clave: true, porque: 'La carta lo afirma y falta la nota.', opciones }];
const r = (x: Partial<RespuestaParaRevisar>): RespuestaParaRevisar => ({ pregunta: PREGUNTA, respuesta: '', origen: 'cliente', sin_dato: false, duda: null, ...x });
const papeles = {
  datos: [
    { id: 'D1', documento: 'Demanda.pdf', pagina: 2, dato: 'Ingreso', valor: '1 de marzo', quien: 'contraparte', pasaje: 'x', nota: null },
    { id: 'D2', documento: 'Recibo.pdf', pagina: 1, dato: 'Ingreso', valor: '1 de junio', quien: 'papel', pasaje: 'x', nota: null },
  ],
  contradicciones: [{ tema: 'Fecha de ingreso', datos: ['D1', 'D2'] }],
};
const de = (respuestas: RespuestaParaRevisar[], decisiones: Record<string, string> | null = null, p: unknown = {}) => puntosDeRevision({ papeles: p, clases, respuestas, decisiones });

test('parte la respuesta en opción y detalle, y la vuelve a armar', () => {
  for (const t of ['Sí, de palabra', 'Sí, de palabra. Un lunes. Con testigos ', 'Lo que sea', '']) {
    const { opcion, detalle } = partirRespuesta(t, opciones);
    assert.equal(unirRespuesta(opcion?.texto ?? null, detalle), t);
  }
  assert.equal(partirRespuesta('Sí, de palabra. Un lunes', opciones).detalle, 'Un lunes');
  // «No» no es el comienzo de «No recuerda».
  assert.equal(partirRespuesta('No recuerda', opciones).opcion, null);
});

test('una respuesta clara no se revisa', () => {
  assert.deepEqual(de([r({ respuesta: 'Sí, por escrito. En abril' })]), []);
});

test('lo que se contradice entre papeles muestra las dos versiones con su hoja', () => {
  const [p] = de([], null, papeles);
  assert.equal(p.motivo, 'contradiccion');
  assert.deepEqual(p.versiones, [{ de: 'Demanda.pdf, hoja 2', dice: '1 de marzo' }, { de: 'Recibo.pdf, hoja 1', dice: '1 de junio' }]);
  assert.deepEqual(p.opciones, ['1 de marzo', '1 de junio']);
});

test('lo que nadie sabe se revisa si es clave o si alguna respuesta perjudica', () => {
  const deDetalle = clases.map((c) => ({ ...c, clave: false }));
  assert.equal(puntosDeRevision({ papeles: {}, clases: deDetalle, respuestas: [r({ sin_dato: true })], decisiones: null }).length, 1);
  assert.equal(de([r({ sin_dato: true })])[0].motivo, 'sin_confirmar');
  assert.deepEqual(de([r({ pregunta: '¿De qué color era el local?', sin_dato: true })]), []);
});

test('reconocer algo que perjudica pide confirmación y no ofrece decir lo contrario', () => {
  const [p] = de([r({ respuesta: 'No. Se fue ese día' })]);
  assert.equal(p.motivo, 'perjudica');
  assert.deepEqual(p.opciones, ['No. Se fue ese día']);
});

test('los datos de la liquidación y los datos sueltos no son preguntas', () => {
  assert.deepEqual(de([r({ pregunta: PREGUNTA_LIQUIDACION, respuesta: '{}', duda: 'x' }), r({ pregunta: null, respuesta: 'Dato', duda: 'x' })]), []);
});

test('la decisión vale mientras no cambien las versiones', () => {
  const respuestas = [r({ respuesta: 'Sí, de palabra', duda: opciones[1].choca })];
  const [p] = de(respuestas);
  assert.equal(p.motivo, 'duda');
  const decisiones = conRevision({ otra: 'queda' }, p, 'Sí, de palabra');
  assert.equal(decisiones.otra, 'queda');
  assert.equal(de(respuestas, decisiones)[0].elegida, 'Sí, de palabra');
  assert.equal(de([r({ respuesta: 'Sí, de palabra. Un lunes', duda: opciones[1].choca })], decisiones)[0].elegida, null);
  assert.equal(de(respuestas, conRevision(decisiones, p, null))[0].elegida, null);
  assert.equal(de(respuestas, { [p.clave]: 'roto' })[0].elegida, null);
});

test('la IA sigue lo decidido y no afirma ni niega lo demás', () => {
  const respuestas = [r({ sin_dato: true })];
  const [ingreso] = de(respuestas, null, papeles);
  const puntos = de(respuestas, conRevision(null, ingreso, '1 de junio'), papeles);
  const t = bloqueDeRevision(puntos);
  assert.match(t, /Fecha de ingreso EL ABOGADO DECIDIÓ: «1 de junio»/);
  assert.match(t, /anticipación\? SIN DECIDIR/);
  assert.equal(avisosDeRevision(puntos).length, 1);
  // Dejarlo para completar no es decidirlo.
  const marcado = de(respuestas, conRevision(null, puntos[1], COMPLETAR), papeles);
  assert.match(bloqueDeRevision(marcado), /anticipación\? SIN DECIDIR/);
  assert.equal(bloqueDeRevision([]), '');
});

test('limpia las opciones y no las pierde al marcar las decisivas', () => {
  const l = opcionesLimpias({ porque: ' Falta  la nota ', opciones: [{ texto: 'Sí.', choca: '', perjudica: false }, { texto: 'sí', choca: '', perjudica: false }, { texto: 'No', choca: '', perjudica: true }, { texto: 'No se sabe', choca: '', perjudica: false }] });
  assert.deepEqual(l.opciones?.map((o) => o.texto), ['Sí', 'No']);
  assert.equal(l.porque, 'Falta la nota');
  assert.deepEqual(opcionesLimpias({ porque: '', opciones: [{ texto: 'Sí', choca: '', perjudica: false }] }), {});
  const [m] = marcarDecisivas(clases, [PREGUNTA], [{ pregunta: PREGUNTA, decide: 'Si corresponde el preaviso.' }]);
  assert.deepEqual([m.opciones, m.porque, m.decide], [opciones, clases[0].porque, 'Si corresponde el preaviso.']);
});

test('las opciones de una pregunta doble no se ofrecen en cada mitad', () => {
  const doble: ClaseGuardada[] = [{ pregunta: '¿Cobró? ¿Cuánto?', quien: 'cliente', clave: true, opciones }];
  assert.deepEqual(opcionesDe(doble, '¿Cuánto?'), []);
  assert.equal(opcionesDe(doble, '¿Cobró? ¿Cuánto?').length, 3);
});
