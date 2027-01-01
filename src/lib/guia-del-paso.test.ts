import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parteActual, partesDeActuar, partesDeEntrevista, partesDeEvaluar, partesDeProblemas, partesDeReunir, type Parte } from './guia-del-paso';

const ids = (x: Parte[]) => x.map((y) => y.id);
const evaluar = (extra: Partial<Parameters<typeof partesDeEvaluar>[0]> = {}) =>
  partesDeEvaluar({ analizado: true, armando: false, preguntas: 4, quedaContestar: true, montos: 'Elegir cuánto pedir', conMontos: false, hayEscrito: false, sePuedeRedactar: true, dosDemandas: true, ...extra });
const escrito = (extra = {}) => ({ escritoId: 'e', faltan: 5, porDecidir: 0, avisos: 4, lectura: 'sin-hacer' as const, presentado: false, ...extra });

test('la guía de Evaluar muestra las dos demandas desde el principio', () => {
  assert.deepEqual(ids(evaluar()), ['saber', 'montos', 'elegir', 'redactar']);
  assert.match(evaluar().at(-1)!.detalle!, /Dos demandas/);
  assert.deepEqual(ids(evaluar({ quedaContestar: false, montos: null })), ['elegir', 'redactar']);
});

test('sin el análisis solo se puede pedirlo', () => {
  const x = evaluar({ analizado: false });
  assert.deepEqual(x.filter((y) => !y.bloqueada).map((y) => y.id), ['analizar']);
  assert.equal(parteActual(x, 'redactar')?.id, 'analizar');
  assert.match(evaluar({ analizado: false, armando: true })[0].ahora, /esperá/);
  assert.equal(parteActual(evaluar({ sePuedeRedactar: false }), 'redactar')?.id, 'saber');
});

test('en Actuar, la lectura crítica está a la vista y lo hecho queda marcado', () => {
  assert.deepEqual(ids(partesDeActuar(escrito())), ['completar', 'revisar', 'lectura', 'salir']);
  assert.equal(parteActual(partesDeActuar(escrito()), null)?.ahora, 'completá los 5 datos resaltados.');
  assert.equal(partesDeActuar(escrito({ faltan: 1 }))[0].titulo, 'Completar 1 dato');
  assert.equal(parteActual(partesDeActuar(escrito({ faltan: 0 })), null)?.id, 'revisar');
  assert.equal(parteActual(partesDeActuar(escrito({ faltan: 0, avisos: 0, lectura: 'hecha' })), null)?.id, 'salir');
  assert.ok(!ids(partesDeActuar(escrito({ lectura: null }))).includes('lectura'));
  assert.equal(parteActual(partesDeActuar(escrito({ presentado: true })), null)?.id, 'novedad');
  assert.equal(parteActual(partesDeActuar(null), null), null);
});

test('con cambios de la IA sin decidir, Actuar empieza por ahí', () => {
  const partes = partesDeActuar(escrito({ porDecidir: 17 }));
  assert.equal(parteActual(partes, null)?.titulo, 'Decidir 17 cambios de la IA');
  assert.equal(parteActual(partes, 'completar')?.id, 'completar');
  assert.ok(!ids(partesDeActuar(escrito({ porDecidir: 3, presentado: true }))).includes('hablar'));
});

test('Entrevista, Problemas y Reunir', () => {
  const e = { conProblemas: true, conPapeles: true, verPreguntas: false, preguntas: 1, hayMaterial: true, leyendo: false };
  assert.deepEqual(ids(partesDeEntrevista(e)), ['papeles', 'preguntas']);
  assert.deepEqual(ids(partesDeEntrevista({ ...e, conPapeles: false })), ['preguntas', 'relato']);
  assert.equal(parteActual(partesDeEntrevista({ ...e, conProblemas: false, hayMaterial: false }), null)?.id, 'cargar');
  assert.equal(parteActual(partesDeEntrevista({ ...e, conProblemas: false }), null)?.id, 'sacar');
  assert.deepEqual(ids(partesDeProblemas({ cuantos: 2, porValidar: 2 })), ['juntar', 'leer', 'validar']);
  assert.deepEqual(ids(partesDeProblemas({ cuantos: 1, porValidar: 1 })), ['leer', 'validar']);
  const r = { documentos: 0, mandado: false, montos: null, conMontos: false };
  assert.equal(parteActual(partesDeReunir(r), null)?.id, 'pedir');
  assert.deepEqual(ids(partesDeReunir({ ...r, montos: 'Elegir cuánto pedir' })), ['marcar', 'pedir', 'montos']);
});
