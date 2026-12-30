import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { avisoDeIncompleto, esAvisoDeIncompleto, hastaDondeSirve, llegoAlFinal, partesQueFaltan } from '../../supabase/functions/_shared/completo';
import { REDACCIONES } from './redaccion';

const ENCABEZADO = 'CONTESTA DEMANDA. OFRECE PRUEBA. FORMULA RESERVA DEL CASO FEDERAL\n\nSeñor Juez:\n\n';
const CORTADO = `${ENCABEZADO}VII. LA PRUEBA OFRECIDA POR LA ACTORA\n\nMe opongo a la informativa.\n\nVIII. PACTO DE CUOTA LITIS\n\nEs ajeno a mi parte.\n\nIX. DERECHO\n\nFundo esta contestación en la ley (LCT, art. 209)?`;
const ENTERO = `${ENCABEZADO}VII. LA PRUEBA OFRECIDA POR EL ACTOR\n\nMe opongo.\n\nVIII. PRUEBA DE MI PARTE\n\nOfrezco la documental.\n\nXI. PETITORIO\n\n1. Tenga por contestada la demanda.\n\nProveer de conformidad,\nSERÁ JUSTICIA.\n\n[completar: firma del letrado]`;

test('una contestación cortada en el derecho no está lista, aunque el encabezado anuncie la prueba', () => {
  assert.deepEqual(partesQueFaltan(CORTADO, 'contestacion-demanda'), ['la prueba que se ofrece', 'el petitorio con el cierre']);
  assert.equal(llegoAlFinal(CORTADO, 'contestacion-demanda'), false);
  const aviso = avisoDeIncompleto(partesQueFaltan(CORTADO, 'contestacion-demanda'))!;
  assert.match(aviso, /falta la prueba que se ofrece y el petitorio con el cierre\. No lo presentes así/);
  assert.ok(esAvisoDeIncompleto(aviso));
});

test('una entera pasa, con los títulos que usa la app', () => {
  assert.deepEqual(partesQueFaltan(ENTERO, 'contestacion-demanda'), []);
  assert.equal(avisoDeIncompleto([]), null);
  for (const titulo of ['VIII. PRUEBA', 'VI. Prueba', 'OFRECE PRUEBA', '8) Medios de prueba']) assert.deepEqual(partesQueFaltan(ENTERO.replace('VIII. PRUEBA DE MI PARTE', titulo), 'demanda'), [], titulo);
  assert.deepEqual(partesQueFaltan('Recibí el original.\nAclaración: Juana García', 'nota'), []);
  assert.deepEqual(partesQueFaltan('Lo intimo a que en el plazo de', 'carta-documento'), ['el final: el texto termina a mitad de una frase']);
});

test('para retomar se saca el párrafo que no cierra y el título que quedó suelto', () => {
  assert.ok(hastaDondeSirve(CORTADO).endsWith('Es ajeno a mi parte.'));
  assert.equal(hastaDondeSirve(ENTERO), ENTERO);
});

test('el control cubre todos los escritos que terminan en un petitorio', () => {
  const servidor = readFileSync('supabase/functions/redactar-escrito/index.ts', 'utf8');
  for (const r of REDACCIONES) {
    const estructura = new RegExp(`\\n  '?${r.id}'?: \\{[\\s\\S]*?estructura: '([^']*)'`).exec(servidor)?.[1] ?? '';
    assert.ok(estructura, r.id);
    assert.equal(partesQueFaltan('Texto sin cierre.', r.id).some((x) => x.includes('petitorio')), estructura.includes('petitorio'), r.id);
  }
});

test('el servidor no da por listo un escrito incompleto sin avisar, y lo sigue una sola vez', () => {
  const servidor = readFileSync('supabase/functions/redactar-escrito/index.ts', 'utf8');
  assert.match(servidor, /!llegoAlFinal\(definitivo, e\.tipo\) && !yaCompletado/);
  assert.match(servidor, /faltantes: \[\.\.\.\[avisoDeIncompleto\(incompleto\)/);
});
