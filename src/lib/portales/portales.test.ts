import assert from 'node:assert/strict';
import { test } from 'node:test';

import { claseDe, claveDe, limpiar, textoDeHtml } from '../../../supabase/functions/recibir-avisos/lector';

import { codigoDeGmail, expedientesNombrados, numerosDe } from './avisos';
import { leerEnlacePortal, portalDe } from './portales';

test('acepta enlaces del portal oficial de la jurisdicción', () => {
  assert.equal(leerEnlacePortal(' http://MEV.scba.gov.ar/ver.asp?id=1 ', 'pba').enlace, 'https://mev.scba.gov.ar/ver.asp?id=1');
  assert.deepEqual(leerEnlacePortal('', 'nacion'), { enlace: null, error: null });
  assert.ok(leerEnlacePortal('https://kayen.justierradelfuego.gov.ar/ejemplo/1', 'tdf').enlace);
});

test('rechaza otros sitios, imitaciones y la portada', () => {
  for (const t of [
    'https://otro.sitio/1', 'https://mev.scba.gov.ar.otro.sitio/1', 'https://otroscba.gov.ar/1', 'https://scba.gov.ar@otro.sitio/1',
    'javascript:alert(1)', 'https://mev.scba.gov.ar', 'https://mev.scba.gov.ar/', 'https://scw.pjn.gov.ar/1',
  ]) {
    const r = leerEnlacePortal(t, 'pba');
    assert.equal(r.enlace, null, t);
    assert.ok(r.error, t);
  }
});

test('otra jurisdicción no tiene portal', () => assert.equal(portalDe('otra'), null));

test('lee números con año y descarta fechas', () => {
  assert.deepEqual(numerosDe('CIV 012.345/2026/1 del 03/12/2026'), [{ numero: '12345', anio: '2026', resto: '/1' }]);
  assert.deepEqual(numerosDe('Causa 678-26'), [{ numero: '678', anio: '2026', resto: '' }]);
  assert.deepEqual(numerosDe('03-12-26 y 3/12/26'), []);
});

// Avisos inventados: falta cotejarlos con uno real de cada portal.
const exp = (id: string, numero: string | null, jurisdiccion = 'nacion') => ({ id, numero, jurisdiccion });
const nombra = (texto: string, lista: ReturnType<typeof exp>[], portal: 'nacion' | 'pba' = 'nacion') =>
  expedientesNombrados({ portal, asunto: '', texto }, lista).map((e) => e.id);

test('encuentra los expedientes que nombra el aviso', () => {
  const lista = [exp('a', 'CIV 12345/2026'), exp('b', '500/2025'), exp('c', '12345/2026', 'tdf'), exp('d', null)];
  assert.deepEqual(nombra('Novedades: CIV 012345/2026 y CNT 500/2025', lista), ['a', 'b']);
  assert.deepEqual(nombra('Sin números', lista), []);
});

test('no confunde el principal con un incidente ni un fuero con otro', () => {
  const lista = [exp('principal', 'CIV 12345/2026'), exp('incidente', 'CIV 12345/2026/1'), exp('laboral', 'CNT 12345/2026')];
  assert.deepEqual(nombra('CIV 12345/2026/1', lista), ['incidente']);
  assert.deepEqual(nombra('CNT 12345/2026', lista), ['laboral']);
});

test('solo reconoce remitentes oficiales', () => {
  assert.equal(claseDe('mev@scba.gov.ar'), 'pba');
  assert.equal(claseDe('Avisos@correo.PJN.gov.ar'), 'nacion');
  assert.equal(claseDe('forwarding-noreply@google.com'), 'verificacion');
  for (const r of ['', 'x@otroscba.gov.ar', 'x@scba.gov.ar.otro.sitio', 'mev@scba.gov.ar@otro.sitio', 'otro@google.com', '@scba.gov.ar']) {
    assert.equal(claseDe(r), null, r);
  }
});

test('lee la clave del buzón', () => {
  assert.equal(claveDe('ABCDEF0123456789abcd@avisos.ejemplo'), 'abcdef0123456789abcd');
  assert.equal(claveDe('hola@avisos.ejemplo'), null);
});

test('pasa el HTML a texto', () => {
  const html = '<head><style>p{}</style></head><p>Resoluci&oacute;n</p><script>x()</script><table><tr><td>N&ordm;</td><td>1&#47;2026</td></tr></table>';
  assert.equal(limpiar(textoDeHtml(html), 100), 'Resolución\nNº 1/2026');
});

test('muestra el código de Gmail', () => {
  assert.equal(codigoDeGmail({ asunto: '(#123456789) Confirmación de reenvío', texto: '' }), '123456789');
  assert.equal(codigoDeGmail({ asunto: 'x', texto: 'Código de confirmación: 987654321' }), '987654321');
});
