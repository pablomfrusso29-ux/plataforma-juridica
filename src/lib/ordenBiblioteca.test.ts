import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ItemBiblioteca } from './biblioteca';
import type { Lugar } from './gruposNormas';
import { agrupar, delMismoTema, filtrar, ID_CCYC, ordenar, type Filtros } from './ordenBiblioteca';

const item = (id: string, categoria: string, lugar: Lugar | null, voces: number[] = [], extra: Partial<ItemBiblioteca> = {}): ItemBiblioteca => ({
  id,
  tipo: 'norma',
  titulo: `${categoria} ${id}`,
  categoria,
  fecha: null,
  voces: voces.map((v) => ({ id: v, nombre: `voz ${v}`, sugerida: true })),
  url: null,
  lugar,
  ambito: null,
  ...extra,
});

const MATERIAS = new Map([
  [1, 'Derecho del trabajo'],
  [2, 'Derecho del trabajo'],
  [3, 'Consumo'],
]);
const FUENTES = ordenar(
  [
    item('n-cn', 'Constitución', 'nacion'),
    item(ID_CCYC, 'Código', 'nacion', [], { titulo: 'Código Civil y Comercial de la Nación — Ley 26.994' }),
    item('n-lct', 'Ley', 'nacion', [1, 2]),
    item('n-art', 'Ley', 'nacion', [2]),
    item('n-tdf', 'Ley', 'tdf'),
    item('n-mza', 'Ley', 'mendoza', [1, 3]),
    item('r-1', 'Normativa provincial', null),
    item('r-2', 'Jurisprudencia', null, [], { tipo: 'fallo' }),
    item('r-3', 'Dictamen PTN', null, [], { tipo: 'dictamen' }),
  ],
  MATERIAS,
);
const TODO: Filtros = { lugar: null, conNacional: true, seccion: null, materia: null };
const ids = (l: { id: string }[]) => l.map((x) => x.id);

test('cada fuente aparece una sola vez, en su sección', () => {
  const grupos = agrupar(FUENTES);
  assert.deepEqual(ids(grupos), ['constituciones', 'codigos', 'leyes', 'fallos', 'dictamenes', 'citadas']);
  assert.deepEqual(ids(grupos.flatMap((g) => g.lugares.flatMap((l) => l.fuentes))).sort(), ids(FUENTES).sort());
  assert.deepEqual(grupos[2].lugares.map((l) => l.nombre), ['Nación', 'Tierra del Fuego', 'Mendoza']);
});

test('con una provincia queda lo suyo y, si se pide, lo nacional', () => {
  assert.deepEqual(ids(filtrar(FUENTES, { ...TODO, lugar: 'tdf', conNacional: false }).lista), ['n-tdf']);
  const conTodo = ids(filtrar(FUENTES, { ...TODO, lugar: 'tdf' }).lista);
  assert.ok(conTodo.includes('n-lct') && conTodo.includes('r-3'));
  // Ni lo de otra provincia ni un fallo de una provincia sin cargar.
  assert.ok(!conTodo.includes('n-mza') && !conTodo.includes('r-2'));
});

test('los filtros se combinan y cada número anticipa lo que se va a ver', () => {
  const laboral = { ...TODO, materia: 'Derecho del trabajo' };
  const r = filtrar(FUENTES, laboral);
  assert.deepEqual(ids(r.lista), ['n-lct', 'n-art', 'n-mza']);
  assert.equal(r.porLugar.de.get('mendoza'), filtrar(FUENTES, { ...laboral, lugar: 'mendoza', conNacional: false }).lista.length);
  assert.equal(r.porMateria.de.get('Consumo'), filtrar(FUENTES, { ...TODO, materia: 'Consumo' }).lista.length);
});

test('el filtro de materia avisa qué normas no tienen ninguna', () => {
  assert.deepEqual(ids(filtrar(FUENTES, { ...TODO, materia: 'Consumo' }).sinMateria), ['n-cn', 'n-tdf']);
  assert.deepEqual(filtrar(FUENTES, TODO).sinMateria, []);
});

test('un acceso se muestra aunque no haya fuentes', () => {
  const grupos = agrupar([], [{ seccion: 'fallos', lugar: 'tdf' }]);
  assert.deepEqual(grupos.map((g) => [g.id, g.total, g.lugares[0].nombre]), [['fallos', 0, 'Tierra del Fuego']]);
});

test('del mismo tema: primero la que comparte más voces', () => {
  const lct = FUENTES.find((f) => f.id === 'n-lct')!;
  assert.deepEqual(ids(delMismoTema(lct, FUENTES)), ['n-art', 'n-mza']);
  assert.deepEqual(delMismoTema(FUENTES[0], FUENTES), []);
});
