import assert from 'node:assert/strict';
import { test } from 'node:test';

import { aBase64, AVISO_COMUN, AVISO_FECHA, avisosPara, interpretarLectura, mimeDeCedula, plazoQueFalta, type LecturaIA } from './lectura';
import { REGLAS } from '../plazos/reglas';
import { reglasParaLeer } from './provincias';

// Datos inventados para la prueba.
const base: LecturaIA = {
  es_notificacion: true,
  medio: 'cedula_papel',
  fecha_notificacion: '2026-12-15',
  fecha_emision: '2026-12-10',
  tribunal: 'Juzgado Civil y Comercial N.º 0',
  caratula: 'Parte Actora c/ Parte Demandada s/ daños',
  numero_expediente: '0000/2026',
  destinatario: 'Parte Demandada',
  que_se_notifica: 'Sentencia definitiva.',
  plazo_en_documento: '',
  regla_id: 'civ-apelacion-definitiva',
  por_que_regla: 'Se notifica la sentencia definitiva.',
  fragmentos: ['Notifico la sentencia', '  '],
  observaciones: '',
};

test('una lectura correcta pasa la fecha y la regla al calculador', () => {
  const l = interpretarLectura(base, '2026-12-21');
  assert.equal(l.fechaNotificacion, '2026-12-15');
  assert.equal(l.regla?.id, 'civ-apelacion-definitiva');
  assert.equal(l.fuero, 'civil');
  assert.deepEqual(l.fragmentos, ['Notifico la sentencia']);
  assert.equal(l.datos.length, 4);
});

test('regla inexistente o fecha inválida o futura no se usan', () => {
  const l = interpretarLectura({ ...base, regla_id: 'inventada', fecha_notificacion: '2026-02-30' }, '2026-12-21');
  assert.equal(l.regla, null);
  assert.equal(l.fechaNotificacion, null);
  const f = interpretarLectura({ ...base, fecha_notificacion: '2027-01-05' }, '2026-12-21');
  assert.equal(f.fechaNotificacion, null);
  assert.ok(f.avisos.some((a) => a.includes('posterior a hoy')));
});

test('en otra provincia no se muestran los avisos con normas de Tierra del Fuego', () => {
  const { avisos } = interpretarLectura({ ...base, medio: 'electronica' }, '2026-12-21');
  assert.deepEqual(avisosPara(avisos, true), avisos);
  const otra = avisosPara(avisos, false);
  assert.ok(otra.includes(AVISO_FECHA));
  assert.ok(!otra.includes(AVISO_COMUN));
});

test('base64 coincide con Buffer y los tipos aceptados', () => {
  for (const n of [0, 1, 2, 3, 4, 5, 257]) {
    const b = new Uint8Array(n).map((_, i) => (i * 37) % 256);
    assert.equal(aBase64(b.buffer), Buffer.from(b).toString('base64'));
  }
  assert.equal(mimeDeCedula('foto.JPG', null), 'image/jpeg');
  assert.equal(mimeDeCedula('x', 'application/pdf'), 'application/pdf');
  assert.equal(mimeDeCedula('foto.heic', 'image/heic'), null);
  assert.ok(reglasParaLeer().every((r) => /^[a-z0-9-]+$/.test(r.id)));
});

test('sin fecha de entrega se pide, sin usar la de la cédula ni la de la resolución', () => {
  const papel = interpretarLectura({ ...base, fecha_notificacion: '', observaciones: 'Falta el día.\u0007\uFFFD' }, '2026-12-21');
  assert.equal(papel.fechaNotificacion, null);
  assert.ok(papel.avisos.some((a) => a.includes('el día en que la recibiste')));
  assert.equal(papel.observaciones, 'Falta el día.');
  const kayen = interpretarLectura(
    { ...base, medio: 'electronica', fecha_notificacion: '', regla_id: 'ninguna', destinatario: 'ORGANISMO DE PRUEBA (domicilio electrónico 000)', que_se_notifica: 'Primer despacho. Deja sin efecto la notificación ID N-000.' },
    '2026-12-21',
  );
  assert.equal(kayen.destinatario, 'ORGANISMO DE PRUEBA');
  assert.ok(kayen.avisos.some((a) => a.includes('qué día quedó disponible')));
  assert.ok(kayen.avisos.some((a) => a.includes('sin efecto una notificación anterior')));
});

test('si la cédula no dice el plazo se pide la resolución', () => {
  const sin = interpretarLectura({ ...base, regla_id: 'ninguna', plazo_en_documento: '', que_se_notifica: 'Primer despacho.', fragmentos: [], plazos: [] }, '2026-12-21');
  const resolucion = { url: 'https://kayen.justierradelfuego.gov.ar/get_pdf/0', clase: 'resolucion' as const };
  assert.equal(plazoQueFalta(sin, 1), 'aparte');
  assert.equal(plazoQueFalta({ ...sin, archivos: [resolucion] }, 1), 'aparte');
  assert.equal(plazoQueFalta(sin, 2), 'ninguno');
  assert.equal(plazoQueFalta({ ...sin, plazoEnDocumento: 'cinco días' }, 1), null);
  // Propuesto por el tipo de notificación: la resolución enlazada puede fijar otros.
  const propuesto = { ...sin, regla: REGLAS[0] };
  assert.equal(plazoQueFalta(propuesto, 1), null);
  assert.equal(plazoQueFalta({ ...propuesto, archivos: [resolucion] }, 1), 'aparte');
  assert.equal(plazoQueFalta({ ...propuesto, archivos: [resolucion] }, 2), null);
});
