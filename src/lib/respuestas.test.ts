import assert from 'node:assert/strict';
import { test } from 'node:test';

import { choque, contar, estadoDeFaltaSaber, pasoDeCarga } from './respuestas';
import type { CargaRespuestas, RespuestaProblema } from './tipos';

// Datos inventados.
function respuesta(extra: Partial<RespuestaProblema> = {}): RespuestaProblema {
  return {
    id: 'r1',
    problema_id: 'p1',
    pregunta: '¿Quién firmó?',
    respuesta: 'El ministro.',
    origen: 'cliente',
    sin_dato: false,
    pasaje: null,
    ubicacion: null,
    usada_el: null,
    ...extra,
  };
}

function carga(extra: Partial<CargaRespuestas> = {}): CargaRespuestas {
  return { id: 'c1', problema_id: 'p1', entrevista_id: null, estado: 'pendiente', error: null, items: [], iniciado_at: null, entrevistas: null, ...extra };
}

const p = { id: 'p1', preguntas: '¿Quién firmó?\n¿Qué día fue?\n¿Hay garantía?', preguntas_averiguadas: ['¿Qué día fue?'] };

test('separa pendientes, respondidas y datos sueltos, y conserva los tildes', () => {
  const e = estadoDeFaltaSaber(p, [
    respuesta({ usada_el: '2026-12-24T10:00:00Z' }),
    respuesta({ id: 'r2', pregunta: null, respuesta: 'Ya prestó el servicio.' }),
    respuesta({ id: 'r3', pregunta: '¿Una que ya no está?' }),
    respuesta({ id: 'r4', problema_id: 'otro', pregunta: '¿Hay garantía?' }),
  ]);
  assert.deepEqual(e.pendientes, ['¿Hay garantía?']);
  assert.deepEqual(e.respondidas.map((x) => [x.pregunta, x.respuesta?.id ?? null]), [['¿Quién firmó?', 'r1'], ['¿Qué día fue?', null]]);
  assert.deepEqual(e.sueltas.map((r) => r.id), ['r2', 'r3']);
  assert.equal(e.total, 3);
  assert.equal(e.sinUsar, 2);
});

test('una pregunta tildada que además tiene respuesta muestra la respuesta', () => {
  const e = estadoDeFaltaSaber(p, [respuesta({ pregunta: '¿Qué día fue?' })]);
  assert.equal(e.respondidas.length, 1);
  assert.equal(e.respondidas[0].respuesta?.id, 'r1');
});

test('el paso de una carga: audio, reparto, corte y revisión', () => {
  const ahora = Date.parse('2026-12-24T12:00:00Z');
  const conAudio = (estado: 'pendiente' | 'transcribiendo' | 'lista' | 'error') =>
    pasoDeCarga(carga({ entrevista_id: 'e1', entrevistas: { estado, error_mensaje: 'No se detectó voz en el audio.' } }), ahora);
  assert.equal(conAudio('pendiente').tipo, 'pendiente');
  assert.equal(conAudio('transcribiendo').tipo, 'trabajando');
  assert.deepEqual(conAudio('error'), { tipo: 'error', mensaje: 'No se detectó voz en el audio.' });
  assert.equal(conAudio('lista').tipo, 'pendiente');
  assert.equal(pasoDeCarga(carga({ estado: 'repartiendo', iniciado_at: '2026-12-24T11:59:00Z' }), ahora).tipo, 'trabajando');
  assert.equal(pasoDeCarga(carga({ estado: 'repartiendo', iniciado_at: '2026-12-24T11:50:00Z' }), ahora).tipo, 'error');
  assert.deepEqual(pasoDeCarga(carga({ estado: 'lista' }), ahora), { tipo: 'revisar', cantidad: 0 });
});

test('avisa cuando lo nuevo no coincide con lo que ya estaba', () => {
  const ya = [respuesta()];
  assert.equal(choque({ pregunta: '¿Quién firmó?', respuesta: 'El secretario.' }, ya)?.id, 'r1');
  assert.equal(choque({ pregunta: '¿Quién firmó?', respuesta: ' El ministro. ' }, ya), null);
  assert.equal(choque({ pregunta: null, respuesta: 'Otro dato.' }, [respuesta({ pregunta: null })]), null);
});

test('cuenta en singular y en plural', () => {
  assert.equal(contar(1, 'dato', 'datos'), '1 dato');
  assert.equal(contar(2, 'dato', 'datos'), '2 datos');
});
