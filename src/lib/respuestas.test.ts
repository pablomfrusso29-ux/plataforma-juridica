import assert from 'node:assert/strict';
import { test } from 'node:test';

import { avisoSinLeer, choque, contar, estadoDeFaltaSaber, pasoDeCarga, sinRespuestaEnCarga } from './respuestas';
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
    duda: null,
    usada_el: null,
    ...extra,
  };
}

function carga(extra: Partial<CargaRespuestas> = {}): CargaRespuestas {
  return { id: 'c1', problema_id: 'p1', entrevista_id: null, documento_id: null, estado: 'pendiente', error: null, items: [], iniciado_at: null, entrevistas: null, consulta_documentos: null, ...extra };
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

test('mientras lee un documento dice cuánto falta', () => {
  const doc = { nombre: 'Pliego.pdf', estado: 'pendiente' as const, paginas_total: null, por_leer: [], sin_leer: [] };
  const leyendo = (d: object) =>
    pasoDeCarga(carga({ documento_id: 'd1', estado: 'repartiendo', iniciado_at: new Date(0).toISOString(), consulta_documentos: { ...doc, ...d } }), 1000);
  assert.deepEqual(leyendo({}), { tipo: 'trabajando', mensaje: 'Leyendo el documento…' });
  assert.deepEqual(leyendo({ paginas_total: 45, por_leer: [2, 3] }), { tipo: 'trabajando', mensaje: 'Leyendo páginas escaneadas: faltan 2 de 45…' });
  assert.deepEqual(leyendo({ paginas_total: 45, estado: 'listo' }), { tipo: 'trabajando', mensaje: 'Ubicando cada dato en su pregunta…' });
});

test('avisa las páginas que no se pudieron leer', () => {
  assert.equal(avisoSinLeer({ nombre: 'Pliego.pdf', sin_leer: [] }), null);
  assert.equal(avisoSinLeer({ nombre: 'Pliego.pdf', sin_leer: [7] }), 'No se pudo leer la página 7 de Pliego.pdf.');
  assert.equal(avisoSinLeer({ nombre: 'Pliego.pdf', sin_leer: [7, 9, 12] }), 'No se pudieron leer las páginas 7, 9 y 12 de Pliego.pdf.');
});

test('dice qué preguntas no responde el documento', () => {
  const item = { pregunta: '¿Hay garantía?', respuesta: 'Sí', origen: 'documento' as const, pasaje: null, ubicacion: null, duda: null };
  assert.deepEqual(sinRespuestaEnCarga({ items: [item] }, ['¿Quién firmó?', '¿Hay garantía?']), ['¿Quién firmó?']);
});
