import assert from 'node:assert/strict';
import { test } from 'node:test';

import { archivosDeLaCedula, leerEnlaceKayen } from './enlace';
import { interpretarMovimiento, otroExpediente, type MovimientoIA } from './movimiento';

const K = 'https://kayen.justierradelfuego.gov.ar';

test('acepta la dirección de un expediente en Kayen y el campo vacío', () => {
  assert.deepEqual(leerEnlaceKayen(`  ${K}/ejemplo/1 `), { enlace: `${K}/ejemplo/1`, error: null });
  assert.equal(leerEnlaceKayen('http://KAYEN.justierradelfuego.gov.ar/ejemplo/1').enlace, `${K}/ejemplo/1`);
  assert.deepEqual(leerEnlaceKayen(' '), { enlace: null, error: null });
});

test('rechaza otros sitios, imitaciones y pantallas generales', () => {
  for (const t of ['https://otro.sitio/1', `${K}.otro.sitio/1`, 'javascript:alert(1)', K, `${K}/`, `${K}/buscador`, `${K}/login?x=1`]) {
    const r = leerEnlaceKayen(t);
    assert.equal(r.enlace, null, t);
    assert.ok(r.error, t);
  }
});

// Datos inventados para la prueba.
const base: MovimientoIA = {
  tipo: 'providencia',
  fecha: '2026-12-15',
  titulo: 'Traslado de la demanda',
  descripcion: 'Ordena correr traslado.',
  caratula: 'Actora c/ Demandada s/ daños',
  numero_expediente: '0123/2026',
  fragmentos: ['Córrase traslado', ' '],
  observaciones: '',
};

test('propone el movimiento leído', () => {
  const m = interpretarMovimiento(base, '2026-12-23', '123/2026');
  assert.equal(m.tipo, 'providencia');
  assert.equal(m.fecha, '2026-12-15');
  assert.deepEqual(m.fragmentos, ['Córrase traslado']);
  assert.deepEqual(m.avisos, []);
});

test('descarta fechas inexistentes o futuras, salvo audiencias, y lo avisa', () => {
  assert.equal(interpretarMovimiento({ ...base, fecha: '2026-02-30' }, '2026-12-23', null).fecha, null);
  const futura = interpretarMovimiento({ ...base, fecha: '2027-02-10' }, '2026-12-23', null);
  assert.equal(futura.fecha, null);
  assert.equal(futura.avisos.length, 1);
  assert.equal(interpretarMovimiento({ ...base, tipo: 'audiencia', fecha: '2027-02-10' }, '2026-12-23', null).fecha, '2027-02-10');
});

test('un tipo desconocido queda como «otro»', () => {
  assert.equal(interpretarMovimiento({ ...base, tipo: 'inventado' }, '2026-12-23', null).tipo, 'otro');
});

test('avisa si el PDF es de otro expediente, y ante la duda no', () => {
  assert.ok(otroExpediente('456/2026', '123/2026'));
  assert.ok(!otroExpediente('Expte. Nº 00123', '123/2026'));
  assert.ok(!otroExpediente('12.345/26', '12345/2026'));
  assert.ok(!otroExpediente('', '123/2026'));
  assert.ok(!otroExpediente('123/2026', null));
});

test('encuentra los archivos que acompaña la cédula y descarta otros enlaces', () => {
  const uri = (u: string) => `<</Type /Action /S /URI /URI (${u})>>`;
  const pdf = ['%PDF-1.4', uri(`${K}/get_pdf/aaa`), uri(`${K}/escrito-archivo/bbb`), uri(`${K}/get_pdf/aaa`), uri(`${K}/login`), uri('https://ejemplo.com/get_pdf/ccc')].join('\n');
  assert.deepEqual(archivosDeLaCedula(new TextEncoder().encode(pdf).buffer as ArrayBuffer), [
    { url: `${K}/get_pdf/aaa`, clase: 'resolucion' },
    { url: `${K}/escrito-archivo/bbb`, clase: 'copia' },
  ]);
  assert.deepEqual(archivosDeLaCedula(new TextEncoder().encode(uri(`${K}/get_pdf/aaa`)).buffer as ArrayBuffer), []);
});
