import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { buscarRedaccion, faltantesEnTexto, fuentesParaRedactar, pasosDeEstrategia, REDACCIONES, redaccionesDelLado } from './redaccion';
import type { FuenteProblema } from './tipos';

const servidor = readFileSync(new URL('../../supabase/functions/analizar-consulta/index.ts', import.meta.url), 'utf8');

test('el servidor conoce los mismos escritos y del mismo lado', () => {
  const bloque = servidor.slice(servidor.indexOf('const REDACCIONES'), servidor.indexOf('const CLASES ='));
  const delServidor = [...bloque.matchAll(/^ {2}'?([a-z-]+)'?: \{\n {4}titulo: '([^']+)',\n {4}lados: \[([^\]]*)\]/gm)].map((m) => ({
    id: m[1],
    titulo: m[2],
    lados: m[3] ? m[3].split(',').map((x) => x.trim().replace(/'/g, '')) : [],
  }));
  assert.deepEqual(
    delServidor,
    REDACCIONES.map((r) => ({ id: r.id, titulo: r.titulo, lados: r.lados })),
  );
});

test('cada lado ve sus escritos y los comunes', () => {
  const part = redaccionesDelLado('particular').map((r) => r.id);
  const adm = redaccionesDelLado('administracion').map((r) => r.id);
  assert.ok(part.includes('recurso-revision') && part.includes('carta-documento') && part.includes('nota'));
  assert.ok(!part.includes('dictamen-juridico'));
  assert.ok(adm.includes('dictamen-juridico') && adm.includes('proyecto-resolucion') && adm.includes('nota'));
  assert.ok(!adm.includes('recurso-jerarquico'));
  assert.equal(buscarRedaccion('recurso-revision')?.boton, 'Redactar recurso de revisión');
});

test('pasos de la estrategia: nuevos con escrito y viejos como texto', () => {
  const viejo = { escrito: null, detalle: null, cuando: null, vence: false, decision: false, opciones: [], solo_con: null, reclamos: [] };
  assert.deepEqual(
    pasosDeEstrategia([
      { paso: 'Intimar a la contratista', escrito: 'carta-documento' },
      { paso: 'Pedir documentos al cliente', escrito: null },
      { paso: 'Algo con un escrito que no existe', escrito: 'inventado' },
      'Paso viejo sin escrito',
      '  ',
      42,
    ]),
    [
      { ...viejo, paso: 'Intimar a la contratista', escrito: 'carta-documento' },
      { ...viejo, paso: 'Pedir documentos al cliente' },
      { ...viejo, paso: 'Algo con un escrito que no existe' },
      { ...viejo, paso: 'Paso viejo sin escrito' },
    ],
  );
  assert.deepEqual(pasosDeEstrategia(null), []);
});

test('marca lo que falta completar', () => {
  assert.deepEqual(faltantesEnTexto('Expte. [completar: número] del [Completar: fecha de notificación].'), [
    '[completar: número]',
    '[Completar: fecha de notificación]',
  ]);
  assert.deepEqual(faltantesEnTexto(null), []);
});

test('no se citan fuentes descartadas', () => {
  const f = (id: string, decision: FuenteProblema['decision']) => ({ id, decision }) as FuenteProblema;
  assert.deepEqual(
    fuentesParaRedactar([f('a', null), f('b', 'descartada'), f('c', 'aceptada')]).map((x) => x.id),
    ['a', 'c'],
  );
});
