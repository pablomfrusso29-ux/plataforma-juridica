import assert from 'node:assert/strict';
import { test } from 'node:test';

import { separarPreguntas } from './caso';
import { faltaPrepararPreguntas } from './mensajeCliente';
import { conPedidoSinIA } from './pedidoSinIA';
import { documentosDelProblema, documentosPendientes } from './recorrido';

const P = { titulo: 'Reclamo de alimentos', materia: 'Familia', hechos: null as string | null, pretension: null, documentos: null as string | null, preguntas: null as string | null, sin_ia: true, preguntas_cliente: [] as { pregunta: string; texto: string | null }[] };
const TITULOS = ['Reclamo de alimentos', 'Divorcio', 'Cuidado personal', 'Autorización de viaje', 'Divorcio, alimentos y cuidado personal'];

test('cada tema trae su lista, y se lee entera', () => {
  for (const titulo of TITULOS) {
    const p = conPedidoSinIA({ ...P, titulo });
    const d = documentosDelProblema(p.documentos);
    assert.ok(d.aPedir.length >= 6, titulo);
    assert.equal(d.nota, null, titulo);
    assert.equal(d.tiene, null, titulo);
    assert.equal(p.documentos, `Hay que pedirle: ${d.aPedir.join('; ')}.`);
    const preguntas = separarPreguntas(p.preguntas);
    assert.deepEqual(preguntas, p.preguntas!.split('\n'), titulo);
    assert.equal(new Set(preguntas).size, preguntas.length);
    assert.equal(faltaPrepararPreguntas(p, preguntas), false, 'el mensaje se arma sin IA');
  }
  assert.ok(documentosDelProblema(conPedidoSinIA(P).documentos).aPedir.includes('Contrato de alquiler y recibos, si la vivienda es alquilada'));
});

test('lo que el relato ya cuenta no se pregunta', () => {
  const hechos =
    'La niña vive con la madre. El padre vive en Calle Dos 200. No aporta nada. Trabaja en un comercio y gana $ 2.000.000. Gasta $ 220.000 en comida. La mediación terminó sin acuerdo. Nunca hubo un convenio.';
  assert.equal(conPedidoSinIA({ ...P, hechos }).preguntas, '¿Quiénes pueden declarar como testigos, con nombre y domicilio?');
});

test('no toca lo que ya está ni los otros temas', () => {
  const conIA = { ...P, sin_ia: false };
  assert.equal(conPedidoSinIA(conIA), conIA);
  assert.equal(conPedidoSinIA({ ...P, titulo: 'Despido', materia: 'Laboral' }).documentos, null);
  const p = conPedidoSinIA({ ...P, documentos: 'Hay que pedirle: x.' });
  assert.equal(p.documentos, 'Hay que pedirle: x.');
  assert.ok(p.preguntas);
  const doc = documentosDelProblema(conPedidoSinIA(P).documentos).aPedir[0];
  assert.ok(!documentosPendientes({ ...conPedidoSinIA(P), documentos_recibidos: [doc] }).includes(doc));
});
