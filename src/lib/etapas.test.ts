import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MODELOS } from './escritos/modelos';
import {
  accionesDelPaso,
  elegirTipo,
  guiaDelCaso,
  irAlPaso,
  loQueFalta,
  nombreDeEtapa,
  PASOS_DE,
  pasosConEstado,
  type Guia,
} from './etapas';
import { buscarRedaccion } from './redaccion';

const estados = (g: Guia, cerrado = false) => pasosConEstado(g, cerrado).map((p) => p.estado);
const sumario = elegirTipo('sumario', 'tramite', null);

test('avanzar deja hecho el actual y salteados los del medio', () => {
  const g = irAlPaso(irAlPaso(sumario, 'vista'), 'prueba');
  assert.deepEqual(g.pasos_hechos, ['inicio', 'vista']);
  assert.deepEqual(estados(g), ['hecho', 'hecho', 'salteado', 'actual', 'falta', 'falta']);
});

test('volver destilda lo que sigue', () => {
  const g = irAlPaso(irAlPaso(irAlPaso(sumario, 'vista'), 'descargo'), 'vista');
  assert.deepEqual(estados(g), ['hecho', 'actual', 'falta', 'falta', 'falta', 'falta']);
});

test('volver a un paso salteado y seguir lo deja hecho', () => {
  const g = irAlPaso(irAlPaso(irAlPaso(sumario, 'descargo'), 'vista'), 'descargo');
  assert.deepEqual(g.pasos_hechos, ['inicio', 'vista']);
});

test('al elegir el tipo arranca según la etapa general que ya tenía', () => {
  assert.deepEqual(elegirTipo('reclamo_pago', 'negociacion', null), {
    tipo: 'reclamo_pago', paso: 'negociacion', pasos_hechos: ['consulta', 'intimacion'],
  });
  // Un sumario no tiene etapa de consulta: arranca por el principio.
  assert.equal(elegirTipo('sumario', 'consulta', null).paso, 'inicio');
});

test('al cambiar de tipo sigue en el mismo paso si existe', () => {
  const g = irAlPaso(sumario, 'resolucion');
  assert.deepEqual(elegirTipo('mixto', 'tramite', g), { tipo: 'mixto', paso: 'resolucion', pasos_hechos: [] });
  assert.equal(elegirTipo('juicio', 'tramite', g).paso, 'reclamo_previo');
});

test('cerrado: el último paso se ve hecho y el nombre es «Cerrado»', () => {
  assert.equal(estados(irAlPaso(sumario, 'recurso'), true).at(-1), 'hecho');
  assert.equal(nombreDeEtapa({ ...sumario, etapa: 'cerrado' }), 'Cerrado');
  assert.equal(nombreDeEtapa({ ...sumario, etapa: 'tramite' }), 'Inicio');
  assert.equal(nombreDeEtapa({ tipo: null, paso: null, pasos_hechos: [], etapa: 'tramite' }), 'Juicio o trámite');
});

test('un paso guardado que ya no existe vuelve al primero', () => {
  assert.deepEqual(guiaDelCaso({ tipo: 'sumario', paso: 'viejo', pasos_hechos: ['viejo', 'vista'] }), {
    tipo: 'sumario', paso: 'inicio', pasos_hechos: ['vista'],
  });
});

test('todo paso tiene acciones, y sus escritos y modelos existen', () => {
  for (const paso of Object.values(PASOS_DE).flat()) {
    const acciones = accionesDelPaso(paso);
    assert.ok(acciones.length > 0, paso);
    for (const { destino: d } of acciones) {
      if (d.a === 'redactar' && d.tipo) assert.ok(buscarRedaccion(d.tipo), d.tipo);
      if (d.a === 'modelo') assert.ok(MODELOS.some((m) => m.id === d.modelo), d.modelo);
    }
  }
});

test('avisa qué falta para hacer la acción', () => {
  const nada = { analizado: false, expedientes: [] };
  assert.equal(loQueFalta({ a: 'redactar', tipo: 'descargo' }, nada), 'analisis');
  assert.equal(loQueFalta({ a: 'redactar' }, { ...nada, analizado: true }), null);
  const vista = { a: 'modelo', modelo: 'vista-actuaciones', expediente: 'administrativo' } as const;
  assert.equal(loQueFalta(vista, { ...nada, expedientes: [{ tipo: 'judicial' }] }), 'expediente');
  assert.equal(loQueFalta(vista, { ...nada, expedientes: [{ tipo: 'administrativo' }] }), null);
  assert.equal(loQueFalta({ a: 'biblioteca' }, nada), null);
});
