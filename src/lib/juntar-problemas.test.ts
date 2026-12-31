import assert from 'node:assert/strict';
import test from 'node:test';

import { separarPreguntas } from './caso';
import { juntar, mismaParte, vanJuntos } from './juntar-problemas';
import { documentosDelProblema } from './recorrido';
import type { Problema } from './tipos';

const despido = {
  titulo: 'Despido por pérdida de confianza',
  materia: 'laboral',
  contraparte: 'El empleador: el dueño del comercio de electrodomésticos, que notificó el despido. La encargada actuó como intermediaria.',
  hechos: 'Lo despidieron el 27/11.',
  pretension: 'Cobrar la indemnización.',
  plazos: null,
  por_que_camino: null,
  preguntas: '1) Si firmó algo. 2) Si pidió el certificado.',
  documentos: 'Tiene: la carta documento. A pedir: recibos de sueldo; telegrama del 2/12.',
  preguntas_averiguadas: [],
  documentos_recibidos: ['Telegrama del 2/12'],
  urgencia: 'media',
} as unknown as Problema;
const registro = {
  ...despido,
  titulo: 'Registración irregular del trabajo',
  contraparte: 'El empleador: el dueño del comercio, que define la registración y los pagos.',
  hechos: 'Lo anotaron tarde y a media jornada.',
  pretension: 'Que se registre como fue.',
  preguntas: 'Si había control horario.\nSi firmó algo.',
  documentos: 'A pedir: recibos de sueldo; historial de aportes.',
  documentos_recibidos: null,
  urgencia: 'alta',
} as unknown as Problema;

test('el despido y la registración contra el mismo empleador van juntos', () => {
  assert.equal(vanJuntos([despido, registro]), true);
});

test('otra parte, otra materia o una parte sin nombrar no se juntan', () => {
  assert.equal(mismaParte(despido, { ...registro, contraparte: 'La aseguradora de riesgos del trabajo' }), false);
  assert.equal(mismaParte(despido, { ...registro, materia: 'civil' }), false);
  assert.equal(mismaParte(despido, { ...registro, contraparte: null }), false);
  assert.equal(vanJuntos([despido]), false);
});

test('al juntar no se pierde ni se repite nada', () => {
  const j = juntar([despido, registro]);
  assert.equal(j.titulo, 'Despido por pérdida de confianza; registración irregular del trabajo');
  assert.match(j.hechos!, /27\/11[\s\S]*media jornada/);
  assert.deepEqual(separarPreguntas(j.preguntas), ['Si firmó algo.', 'Si pidió el certificado.', 'Si había control horario.']);
  assert.deepEqual(documentosDelProblema(j.documentos).aPedir, ['Recibos de sueldo', 'Telegrama del 2/12', 'Historial de aportes']);
  assert.deepEqual(j.documentos_recibidos, ['Telegrama del 2/12']);
  assert.equal(j.urgencia, 'alta');
  // Si se cortó a mitad de camino y se repite, queda igual.
  assert.deepEqual(juntar([{ ...despido, ...j }, registro]), j);
});

test('al juntar no se pierde quién contesta cada pregunta', () => {
  const a = { pregunta: 'Si firmó algo.', quien: 'cliente' as const, clave: true };
  const b = { pregunta: 'Si había control horario.', quien: 'papel' as const, clave: false };
  assert.deepEqual(juntar([{ ...despido, clases_preguntas: [a] }, { ...registro, clases_preguntas: [b] }]).clases_preguntas, [a, b]);
  assert.equal('clases_preguntas' in juntar([despido, registro]), false);
});
