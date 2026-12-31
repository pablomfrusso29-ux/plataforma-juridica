import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { modeloDelEscrito } from '../../supabase/functions/_shared/modelo-de-escritos.ts';

test('Sonnet redacta solo los escritos que se compararon; los demás siguen con Opus', () => {
  for (const t of ['contestacion-demanda', 'carta-documento', 'nota']) assert.equal(modeloDelEscrito(t), 'claude-sonnet-5-6');
  for (const t of ['demanda', 'recurso-reconsideracion', 'recurso-jerarquico', 'otro']) assert.equal(modeloDelEscrito(t), 'claude-opus-5-5');
});

test('las dos funciones que redactan eligen el modelo según el escrito', () => {
  for (const f of ['analizar-consulta', 'redactar-escrito']) {
    const fn = readFileSync(`supabase/functions/${f}/index.ts`, 'utf8').split('async function redactar(')[1];
    assert.match(fn, /modelo = modeloDelEscrito\(e\.tipo\);/);
    assert.match(fn, /model: modelo,\n/);
  }
});
