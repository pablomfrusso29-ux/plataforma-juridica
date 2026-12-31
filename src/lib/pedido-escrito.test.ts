import assert from 'node:assert/strict';
import test from 'node:test';

import { enContraParaAvisar, indicacionesDelEscrito, LARGO_INDICACIONES } from './pedido-escrito';
import type { FuenteProblema } from './tipos';

const largo = 'palabra '.repeat(400);

test('entra siempre en lo que guarda el servidor, con lo del abogado primero', () => {
  const p = { titulo: 'Cuota alimentaria', materia: 'Familia', contraargumentos: Array.from({ length: 4 }, () => ({ argumento: largo, respuesta: largo })) };
  const t = indicacionesDelEscrito(p, 'demanda', { breve: true, fallos: false, algoMas: `Tono firme. ${largo}` });
  assert.ok(t.length <= LARGO_INDICACIONES, String(t.length));
  assert.ok(t.startsWith('El abogado pidió: Tono firme.'));
  assert.ok(t.includes('Anticipá y contestá'));
});

test('los puntos del tema van solo si el tema los tiene', () => {
  const familia = { titulo: 'Cuota alimentaria', materia: 'Familia', contraargumentos: [] };
  assert.ok(indicacionesDelEscrito(familia, 'demanda').includes('Obligación de ambos progenitores'));
  assert.ok(!indicacionesDelEscrito(familia, 'carta-documento').includes('Puntos habituales'));
  assert.ok(!indicacionesDelEscrito({ ...familia, titulo: 'Cesantía', materia: 'Empleo público' }, 'demanda').includes('Puntos habituales'));
});

test('lo ya presentado va como un hecho con su fecha; los borradores no', () => {
  const p = { titulo: 'Despido', materia: 'Laboral', contraargumentos: [] };
  const t = indicacionesDelEscrito(p, 'demanda', undefined, [
    { titulo: 'Telegrama laboral: rechazo del despido', presentado_el: '2026-12-29' },
    { titulo: 'Borrador viejo', presentado_el: null },
  ]);
  assert.ok(t.includes('«Telegrama laboral: rechazo del despido»') && /29\/12/.test(t));
  assert.ok(!t.includes('Borrador viejo') && t.length <= LARGO_INDICACIONES);
  assert.ok(!indicacionesDelEscrito(p, 'demanda').includes('Ya se presentó'));
});

test('lo que está en contra no se cita en el escrito del cliente y se avisa aparte', () => {
  const p = { titulo: 'Despido', materia: 'Laboral', contraargumentos: [] };
  assert.ok(indicacionesDelEscrito(p, 'demanda').includes('en_contra no los cites'));
  assert.ok(!indicacionesDelEscrito(p, 'dictamen-juridico').includes('en_contra no los cites'));
  const f = (id: string, clase: string, posicion: string, decision: string | null = null) => ({ id, clase, posicion, decision }) as FuenteProblema;
  const fs = [f('a', 'Fallos', 'en_contra'), f('b', 'Fallos', 'a_favor'), f('c', 'Fallos', 'en_contra', 'descartada'), f('d', 'Normativa', 'en_contra')];
  assert.deepEqual(enContraParaAvisar(fs, 'demanda').map((x) => x.id), ['a']);
  assert.deepEqual(enContraParaAvisar(fs, 'dictamen-juridico'), []);
});

test('al contestar una demanda no se piden rubros ni se nombra lo que la otra parte no invocó', () => {
  const p = { titulo: 'Contestar una demanda', materia: 'Laboral', contraargumentos: [] };
  const t = indicacionesDelEscrito(p, 'contestacion-demanda');
  assert.ok(!t.includes('Reclamá todo'));
  assert.ok(t.includes('rubro por rubro') && t.includes('solo si la otra parte la invoca'));
  assert.ok(indicacionesDelEscrito(p, 'demanda').includes('Reclamá todo'));
});
