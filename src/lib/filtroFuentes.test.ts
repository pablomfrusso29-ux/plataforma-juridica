import assert from 'node:assert/strict';
import { test } from 'node:test';

import { filtrarGrupos, filtroVigente, fuentesVisibles, SIN_FILTRO, tipoDeFuente, tiposConFuentes } from './filtroFuentes';
import { agruparPorClase } from './tablero';
import type { ClaseFuente, FuenteProblema } from './tipos';

const f = (id: string, clase: ClaseFuente, organo: string | null, extra: Partial<FuenteProblema> = {}) =>
  ({ id, clase, organo, titulo: id, origen: 'biblioteca', url: 'https://ejemplo.gob.ar/x', fuente_id: null, fecha: null, jerarquia: null, orden: 0, decision: null, cotejada_el: null, posicion: 'a_favor', ...extra }) as FuenteProblema;

test('cada fuente va a su tipo según el órgano', () => {
  const casos: [ClaseFuente, string | null, string, Partial<FuenteProblema>?][] = [
    ['Normativa', 'Tierra del Fuego', 'normas-provinciales'],
    ['Normativa', 'Legislatura de Tierra del Fuego', 'normas-provinciales'],
    ['Normativa', 'Decretos Provinciales', 'normas-provinciales'],
    ['Normativa', 'Nacional', 'normas-nacionales'],
    ['Normativa', 'Nacional / Tierra del Fuego', 'normas-nacionales'],
    ['Normativa', null, 'normas-nacionales', { origen: 'ccyc' }],
    ['Normativa', 'Internacional', 'tratados'],
    ['Normativa', 'Normativa Municipal Relacionada', 'normas-municipales'],
    ['Normativa', 'Modificatoria', 'normas-provinciales', { url: 'https://www.legistdf.gob.ar/l' }],
    ['Normativa', 'Modificatoria', 'normas-nacionales', { url: 'https://servicios.infoleg.gob.ar/l' }],
    ['Normativa', 'Modificatoria', 'otras-normas'],
    ['Fallos', 'Corte Suprema de Justicia de la Nación', 'fallos-csjn'],
    ['Fallos', 'Superior Tribunal de Justicia de Tierra del Fuego', 'fallos-provinciales'],
    ['Fallos', 'Cámara de Apelaciones de Tierra del Fuego', 'fallos-provinciales'],
    ['Fallos', 'Juzgado Federal de Tierra del Fuego', 'otros-fallos'],
    ['Fallos', 'Jurisprudencia Federal, Nacional y Otras Provincias', 'otros-fallos'],
    ['Precedentes', 'Procuración del Tesoro de la Nación', 'dictamenes-ptn'],
    ['Precedentes', 'Fiscalía de Estado de Tierra del Fuego', 'otros-dictamenes'],
    ['Doctrina', null, 'doctrina', { origen: 'ccyc' }],
  ];
  for (const [clase, organo, tipo, extra] of casos) assert.equal(tipoDeFuente(f('x', clase, organo, extra)), tipo, `${clase} · ${organo}`);
});

const lista = [
  f('ley', 'Normativa', 'Tierra del Fuego'),
  f('stj', 'Fallos', 'Superior Tribunal de Justicia de Tierra del Fuego', { cotejada_el: 'x' }),
  f('camara', 'Fallos', 'Cámara de Apelaciones de Tierra del Fuego', { posicion: 'en_contra' }),
  f('ptn', 'Precedentes', 'Procuración del Tesoro de la Nación', { decision: 'descartada' }),
];

test('solo aparecen los tipos con fuentes y suman el total', () => {
  const visibles = fuentesVisibles(lista);
  const tipos = tiposConFuentes(visibles);
  assert.deepEqual(tipos.map((t) => [t.id, t.cuenta]), [['normas-provinciales', 1], ['fallos-provinciales', 2]]);
  assert.equal(tipos.reduce((n, t) => n + t.cuenta, 0), visibles.length);
});

test('los filtros se combinan', () => {
  const ids = (filtro: Partial<typeof SIN_FILTRO>) =>
    Object.values(filtrarGrupos(agruparPorClase(lista), { ...SIN_FILTRO, ...filtro })).flatMap((g) => g.visibles.map((x) => x.id));
  assert.deepEqual(ids({}).sort(), ['camara', 'ley', 'stj']);
  assert.deepEqual(ids({ tipo: 'fallos-provinciales', posicion: 'en_contra' }), ['camara']);
  assert.deepEqual(ids({ tipo: 'fallos-provinciales', sinCotejar: true }), ['camara']);
  assert.deepEqual(ids({ tipo: 'normas-provinciales', posicion: 'en_contra' }), []);
});

test('si el tipo elegido se queda sin fuentes, vuelve a Todas', () => {
  assert.equal(filtroVigente({ ...SIN_FILTRO, tipo: 'dictamenes-ptn' }, fuentesVisibles(lista)).tipo, null);
  assert.equal(filtroVigente({ ...SIN_FILTRO, tipo: 'fallos-provinciales' }, fuentesVisibles(lista)).tipo, 'fallos-provinciales');
});
