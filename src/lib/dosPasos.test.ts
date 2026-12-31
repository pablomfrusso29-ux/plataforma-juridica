import assert from 'node:assert/strict';
import { test } from 'node:test';

import { faltaDosPasos, nivelDeSesion, pedirIA, type Base } from '../../supabase/functions/_shared/acceso';
import { errorDeDosPasos, estadoDosPasos, leerCodigo, puedeEntrar } from './dosPasos';

const token = (datos: object) => `x.${Buffer.from(JSON.stringify(datos)).toString('base64url')}.y`;
const base = (data: unknown, error: { code?: string; message: string } | null = null) => {
  const pedidos: [string, unknown][] = [];
  const b: Base = {
    rpc: async (nombre, datos) => {
      pedidos.push([nombre, datos]);
      return { data, error };
    },
  };
  return { b, pedidos };
};
const FALTA_MIGRACION = { code: 'PGRST202', message: 'no existe' };

test('la pantalla sale del nivel de la sesión', () => {
  assert.equal(estadoDosPasos('aal2', 'aal2', true), 'completa');
  assert.equal(estadoDosPasos('aal1', 'aal2', false), 'verificar');
  assert.equal(estadoDosPasos('aal1', 'aal1', true), 'inscribir');
  assert.equal(estadoDosPasos('aal1', 'aal1', false), 'optativa');
  assert.deepEqual([puedeEntrar('completa'), puedeEntrar('optativa'), puedeEntrar('verificar'), puedeEntrar('inscribir'), puedeEntrar(null)], [true, true, false, false, false]);
});

test('el código son 6 números', () => {
  assert.equal(leerCodigo('123 456'), '123456');
  assert.equal(leerCodigo('12345'), null);
  assert.match(errorDeDosPasos('Invalid TOTP code entered'), /no es correcto/);
});

test('el servidor pide el código a quien vinculó la app', async () => {
  assert.equal(nivelDeSesion(token({ aal: 'aal2', nombre: 'ñandú' })), 'aal2');
  assert.equal(nivelDeSesion('cualquier cosa'), '');
  const verificado = { factors: [{ status: 'verified' }] };
  assert.equal(await faltaDosPasos(base(false).b, token({ aal: 'aal2' }), verificado), null);
  assert.match((await faltaDosPasos(base(false).b, token({ aal: 'aal1' }), verificado))!, /dos pasos/);
  assert.equal(await faltaDosPasos(base(false).b, token({ aal: 'aal1' }), { factors: [{ status: 'unverified' }] }), null);
  assert.match((await faltaDosPasos(base(true).b, token({ aal: 'aal1' }), {}))!, /dos pasos/);
  // Sin la migración sigue como antes; si la base falla, no deja pasar.
  assert.equal(await faltaDosPasos(base(null, FALTA_MIGRACION).b, token({ aal: 'aal1' }), {}), null);
  assert.match((await faltaDosPasos(base(null, { message: 'caída' }).b, token({ aal: 'aal1' }), {}))!, /No se pudo/);
});

test('los topes de IA los decide la base', async () => {
  const id = 'c1000000-0000-0000-0000-0000000000c1';
  const { b, pedidos } = base(null);
  assert.equal(await pedirIA(b, id, { accion: 'analizar', grupo: 'analisis', consultaId: id, problemaId: 'x' }), null);
  assert.deepEqual(pedidos, [['pedir_ia', { p_user_id: id, p_accion: 'analizar', p_grupo: 'analisis', p_consulta_id: id, p_problema_id: null }]]);
  assert.equal(await pedirIA(base('Llegaste al tope').b, id, { accion: 'a', grupo: null }), 'Llegaste al tope');
  assert.equal(await pedirIA(base(null, FALTA_MIGRACION).b, id, { accion: 'a', grupo: null }), null);
  assert.match((await pedirIA(base(null, { message: 'caída' }).b, id, { accion: 'a', grupo: null }))!, /No se pudo/);
});
