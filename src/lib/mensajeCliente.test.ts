import assert from 'node:assert/strict';
import { test } from 'node:test';

import { armarMensaje, enlaceDeWhatsApp, faltaPrepararPreguntas, numeroDeWhatsApp, preguntasParaElCliente } from './mensajeCliente';

test('el teléfono sale como lo pide WhatsApp', () => {
  // Números inventados.
  for (const t of ['2901 555555', '02901 15 555555', '2901-15-555555', '+54 9 2901 55-5555', '+54 2901 555555', '5492901555555', '00 54 9 2901 555555']) {
    assert.equal(numeroDeWhatsApp(t), '5492901555555', t);
  }
  assert.equal(numeroDeWhatsApp('011 15 5555-5555'), '5491155555555');
  assert.equal(numeroDeWhatsApp('+56 9 5555 5555'), '56955555555');
  for (const t of ['555555', '', null, 'no tiene']) assert.equal(numeroDeWhatsApp(t), null);
});

test('sin teléfono, el contacto se elige en WhatsApp', () => {
  assert.equal(enlaceDeWhatsApp(null, '¿Sí o no?'), 'https://wa.me/?text=%C2%BFS%C3%AD%20o%20no%3F');
});

const p = { preguntas_cliente: [{ pregunta: '¿Qué dice el pliego?', texto: null }, { pregunta: '¿Fecha de la oferta?', texto: '¿Qué día presentaste la oferta?' }] };

test('primero las que puede contestar el cliente, con sus palabras', () => {
  assert.deepEqual(preguntasParaElCliente(p, ['¿Qué dice el pliego?', '¿Fecha de la oferta?']), [
    { pregunta: '¿Fecha de la oferta?', texto: '¿Qué día presentaste la oferta?', sugerida: true },
    { pregunta: '¿Qué dice el pliego?', texto: '¿Qué dice el pliego?', sugerida: false },
  ]);
  assert.equal(faltaPrepararPreguntas(p, ['¿Fecha de la oferta?']), false);
  assert.equal(faltaPrepararPreguntas(p, ['¿Una nueva?']), true);
  assert.equal(faltaPrepararPreguntas({}, []), false);
});

test('el mensaje numera las preguntas', () => {
  assert.equal(armarMensaje([]), '');
  assert.match(armarMensaje(['¿A?'], ['La factura']), /1\. ¿A\?\n\nY si los tenés.*\n- La factura$/s);
  assert.match(armarMensaje([], ['La factura']), /necesito que me mandes.*\n\n- La factura$/s);
  assert.match(armarMensaje(['¿A?', '¿B?']), /estas preguntas.*\n\n1\. ¿A\?\n2\. ¿B\?$/s);
});
