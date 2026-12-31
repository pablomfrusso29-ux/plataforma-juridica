import assert from 'node:assert/strict';
import test from 'node:test';

import { mejoresArgumentos } from './mejores-argumentos';
import type { FuenteProblema } from './tipos';

const f = (id: string, orden: number, x: Partial<FuenteProblema>) =>
  ({ id, orden, clase: 'Normativa', cita: '', titulo: '', por_que: '', posicion: 'a_favor', decision: null, pasaje: 'texto', ...x }) as FuenteProblema;

const p = {
  por_que_camino: null,
  estrategia: [{ paso: 'Presentar la demanda', detalle: 'Invocar el art. 16 inc. 12.' }] as never,
  contraargumentos: [{ argumento: 'x', respuesta: 'La Constitución (art. 16 inc. 12) y «Pérez c/ Provincia» lo impiden.' }],
};

test('primero van las que el análisis usa, no las primeras de la lista', () => {
  const fuentes = [
    f('mora', 1, { cita: 'Constitución, art. 48' }),
    f('sumario', 2, { cita: 'Constitución, art. 16' }),
    f('contra', 3, { cita: 'Ley, art. 16', posicion: 'en_contra' }),
    f('fallo', 4, { clase: 'Fallos', titulo: 'Pérez c/ Provincia' }),
    f('sin-pasaje', 5, { cita: 'Convenio, art. 16', pasaje: null }),
    f('descartada', 6, { cita: 'Decreto, art. 16', decision: 'descartada' }),
  ];
  assert.deepEqual(mejoresArgumentos(p, fuentes).map((x) => x.id), ['sumario', 'fallo', 'mora']);
  assert.deepEqual(mejoresArgumentos(p, fuentes, 1).map((x) => x.id), ['sumario']);
});

test('no confunde el art. 16 con el 162', () => {
  const fuentes = [f('a', 2, { cita: 'Ley, art. 162' }), f('b', 1, { cita: 'Ley, art. 1' })];
  assert.deepEqual(mejoresArgumentos(p, fuentes).map((x) => x.id), ['b', 'a']);
});
