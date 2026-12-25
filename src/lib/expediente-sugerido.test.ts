import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sugerirExpediente, tipoSugerido } from './expediente-sugerido';

const caso = { titulo: 'Rechazo de la renovación', materia: 'Administrativo', contraparte: 'Organismo provincial' };

test('en un trámite, el organismo es la contraparte', () => {
  assert.equal(tipoSugerido({ camino: 'tramite_administrativo' }), 'administrativo');
  assert.deepEqual(sugerirExpediente('administrativo', caso, 'Empresa Inventada', null), {
    tipo: 'administrativo',
    caratula: 'Empresa Inventada s/ rechazo de la renovación',
    organismo: 'Organismo provincial',
    fuero: 'Administrativo',
  });
});

test('en un juicio, el orden de las partes depende de quién demanda', () => {
  const inicia = sugerirExpediente('judicial', caso, 'Empresa Inventada', { camino: 'accion_judicial' });
  assert.deepEqual([inicia.caratula, inicia.rol_cliente], ['Empresa Inventada c/ Organismo provincial s/ administrativo', 'actora']);
  const contesta = sugerirExpediente('judicial', caso, 'Empresa Inventada', { camino: 'contestacion_demanda' });
  assert.deepEqual([contesta.caratula, contesta.rol_cliente], ['Organismo provincial c/ Empresa Inventada s/ administrativo', 'demandada']);
  assert.equal(sugerirExpediente('judicial', { ...caso, contraparte: null }, 'Empresa Inventada', null).caratula, '');
});
