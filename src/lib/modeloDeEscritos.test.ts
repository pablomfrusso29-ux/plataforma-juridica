import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { MODELO_DE_ESCRITOS } from '../../supabase/functions/_shared/modelo-de-escritos.ts';

test('las dos funciones que redactan usan Sonnet para todos los escritos', () => {
  assert.equal(MODELO_DE_ESCRITOS, 'claude-sonnet-5-6');
  for (const f of ['analizar-consulta', 'redactar-escrito']) {
    const fn = readFileSync(`supabase/functions/${f}/index.ts`, 'utf8').split('async function redactar(')[1];
    assert.match(fn, /let modelo: string = MODELO_DE_ESCRITOS;/);
    assert.match(fn, /model: MODELO_DE_ESCRITOS,\n/);
  }
});
