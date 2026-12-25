import assert from 'node:assert/strict';
import { test } from 'node:test';

import { agruparPorVoces, cuantasElegidas, marcasDe, textoCoincidencia, trabajaPorVoces } from './porVoces';
import type { FuentePorVoces } from './tipos';

const fuente = (x: Partial<FuentePorVoces>): FuentePorVoces => ({
  fuente_tipo: 'articulo', fuente_id: '1', clase: 'Normativa', titulo: 'x', organo: null, fecha: null, url: null,
  detalle: null, resultado: null, voces: ['Motivación'], coincidencias: 1, en_texto: false, ...x,
});

test('agrupa por clase y separa el resto de la guía', () => {
  const g = agruparPorVoces([
    fuente({ fuente_id: 'a' }),
    fuente({ fuente_id: 'b', voces: [], coincidencias: 0 }),
    fuente({ fuente_id: 'c', clase: 'Fallos', fuente_tipo: 'fallo' }),
  ]);
  assert.deepEqual(g.map((x) => x.clase), ['Normativa', 'Fallos']);
  assert.deepEqual(g[0].coinciden.map((x) => x.fuente_id), ['a']);
  assert.deepEqual(g[0].deLaMateria.map((x) => x.fuente_id), ['b']);
});

test('dice con qué voces coincide', () => {
  assert.equal(textoCoincidencia(fuente({})), 'Coincide 1 voz: Motivación.');
  assert.equal(textoCoincidencia(fuente({ voces: ['A', 'B', 'C'] })), 'Coinciden 3 voces: A, B y C.');
  assert.equal(textoCoincidencia(fuente({ en_texto: true })), 'El texto nombra Motivación.');
  assert.equal(textoCoincidencia(fuente({ voces: [] })), null);
});

test('lee las marcas y cuenta lo que va a leer la IA', () => {
  const fuentes = [
    { clave: 'fallo:1', decision: 'aceptada', posicion: 'a_favor', por_voces: true },
    { clave: 'fallo:2', decision: 'descartada', posicion: 'neutra', por_voces: true },
    { clave: 'fallo:3', decision: null, posicion: 'en_contra' },
    { clave: 'fallo:4', decision: 'aceptada', posicion: 'neutra' },
  ] as const;
  assert.deepEqual([...marcasDe([...fuentes])], [['fallo:1', 'a_favor'], ['fallo:2', 'descartada']]);
  assert.equal(cuantasElegidas([...fuentes]), 2);
  assert.ok(trabajaPorVoces([...fuentes]));
  assert.ok(!trabajaPorVoces(fuentes.slice(1)));
});
