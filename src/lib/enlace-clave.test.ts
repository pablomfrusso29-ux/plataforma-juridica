import assert from 'node:assert/strict';
import { test } from 'node:test';

import { leerEnlaceDeClave } from './enlace-clave';

test('lee el enlace para cambiar la contraseña', () => {
  assert.deepEqual(leerEnlaceDeClave('#access_token=a&refresh_token=b&type=recovery'), { acceso: 'a', renovacion: 'b' });
  assert.ok('error' in leerEnlaceDeClave('#error=access_denied&error_code=otp_expired')!);
  assert.equal(leerEnlaceDeClave(''), null);
  // Un enlace de otra cosa no sirve para cambiar la clave.
  assert.equal(leerEnlaceDeClave('#access_token=a&refresh_token=b&type=signup'), null);
});
