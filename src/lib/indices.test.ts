import assert from 'node:assert/strict';
import test from 'node:test';

import { leerSeries } from '../../supabase/functions/_shared/indices';

// Valores inventados, con el formato del archivo del Banco Central.
const dia = (codigo: string, valores: [string, string][]) => valores.map(([f, v]) => `${codigo};${f};${v}`).join('\r\n');
const DOS: [string, string][] = [['30/12/2026', '100'], ['31/12/2026', '100.5']];
const archivo = (cer = DOS) => [dia('3540', cer), dia('9823', DOS), dia('3539', DOS), '7;01/01/2026;9'].join('\n');

test('lee solo las tres series, con la fecha y el valor', () => {
  const f = leerSeries(archivo(), '2026-12-31');
  assert.equal(f.length, 6);
  assert.deepEqual(f[1], { serie: 'cer', fecha: '2026-12-31', valor: 100.5 });
});

test('corta si falta un día, si hay un salto raro o si el archivo quedó viejo', () => {
  assert.throws(() => leerSeries(archivo([['28/12/2026', '100'], ['31/12/2026', '100.5']]), '2026-12-31'), /falta un día/);
  assert.throws(() => leerSeries(archivo([['30/12/2026', '100'], ['31/12/2026', '1005']]), '2026-12-31'), /salto raro/);
  assert.throws(() => leerSeries(archivo(), '2027-02-01'), /quedó vieja/);
  assert.throws(() => leerSeries('<html>', '2026-12-31'), /no está/);
});
