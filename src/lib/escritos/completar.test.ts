import assert from 'node:assert/strict';
import { test } from 'node:test';

import { comoLlamaAlCliente, completarDatos, conMarcas, datoQuePide, pendientesDelTexto } from './completar';

const datos = {
  cliente: 'Transporte Inventado S.R.L.',
  documento: '30-00000000-0',
  domicilio_real: 'Calle Ejemplo 1',
  domicilio_constituido: 'Calle Ejemplo 2',
  matricula: 'T. 0 F. 0',
  letrado: 'Abogada de Ejemplo',
  numero: 'E-0000-2026',
};

test('completa lo que ya está cargado', () => {
  const r = completarDatos(
    '[completar: nombre del cliente], CUIT [completar: CUIT], con domicilio constituido en [completar: domicilio], en el expediente [completar: número de expediente], con [completar: nombre del abogado], matrícula [completar: matrícula].',
    datos,
  );
  assert.equal(
    r.texto,
    'Transporte Inventado S.R.L., CUIT 30-00000000-0, con domicilio constituido en Calle Ejemplo 2, en el expediente E-0000-2026, con Abogada de Ejemplo, matrícula T. 0 F. 0.',
  );
  assert.deepEqual([r.completadas, r.sinCargar], [6, []]);
});

test('ante la duda deja la marca', () => {
  for (const x of [
    'nombre y cargo del representante',
    'domicilio',
    'domicilio de la contraparte',
    'nombre del demandado',
    'CUIT de la contraparte',
    'domicilio real del demandado',
    'nombre',
    'fecha',
    'número de la disposición',
    'órgano que dictó el acto',
    'lugar y fecha',
    'norma que fija el plazo',
  ]) {
    assert.equal(datoQuePide(x), null, x);
    assert.equal(completarDatos(`[completar: ${x}]`, datos).completadas, 0, x);
  }
});

test('no pone un DNI donde piden el CUIT', () => {
  const r = completarDatos('CUIT [completar: CUIT] y DNI [completar: DNI]', { documento: '20000000' });
  assert.equal(r.texto, 'CUIT [completar: CUIT] y DNI 20000000');
  assert.deepEqual(r.sinCargar, ['documento']);
});

test('dice qué falta cargar y qué queda por completar', () => {
  const r = completarDatos('[completar: matrícula] [completar: Matrícula profesional] [completar: monto]', {});
  assert.deepEqual(r.sinCargar, ['matricula']);
  assert.deepEqual(pendientesDelTexto(r.texto), ['matrícula', 'Matrícula profesional', 'monto']);
});

test('las plantillas usan la misma marca', () => {
  assert.equal(conMarcas('en [domicilio] y [completar: plazo]'), 'en [completar: domicilio] y [completar: plazo]');
});

test('distingue el juzgado del organismo que recibe el escrito', () => {
  assert.equal(datoQuePide('Juzgado u organismo'), 'organismo');
  assert.equal(datoQuePide('juzgado interviniente'), 'juzgado');
  assert.equal(datoQuePide('organismo'), null);
});

test('en la demanda el actor es el cliente, y en el telegrama laboral, el trabajador', () => {
  const marcas = '[completar: nombre completo del actor], DNI [completar: DNI del actor], [completar: domicilio real del actor]';
  const d = { ...datos, documento: '20000000' };
  const r = completarDatos(marcas, d, comoLlamaAlCliente({ tipo: 'demanda', titulo: 'Demanda' }));
  assert.equal(r.texto, 'Transporte Inventado S.R.L., DNI 20000000, Calle Ejemplo 1');
  const t = completarDatos('[completar: nombre y apellido del trabajador]', d, comoLlamaAlCliente({ tipo: 'carta-documento', titulo: 'Telegrama laboral: rechazo' }));
  assert.equal(t.completadas, 1);
  // Una empresa también le escribe a su trabajador: ahí no es el cliente.
  assert.equal(comoLlamaAlCliente({ tipo: 'carta-documento', titulo: 'Carta documento al trabajador' }), null);
  assert.equal(completarDatos('[completar: domicilio del demandado] [completar: nombre del trabajador]', d, comoLlamaAlCliente({ tipo: 'demanda', titulo: 'x' })).completadas, 0);
});

test('la matrícula no repite la palabra que ya está en el texto', () => {
  const con = { matricula: 'Matrícula N.º 000 (Colegio)' };
  assert.equal(completarDatos('Letrada C, matrícula [completar: matrícula].', con).texto, 'Letrada C, matrícula N.º 000, Colegio.');
  assert.equal(completarDatos('Letrada C, [completar: matrícula].', con).texto, 'Letrada C, Matrícula N.º 000 (Colegio).');
});
