import assert from 'node:assert/strict';
import { test } from 'node:test';

import { comoLlamaAlCliente, completarDatos, conMarcas, datoQuePide, pendientesDelTexto, ponerDato } from './completar';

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

test('una marca que pide varios datos se completa con lo ya cargado', () => {
  const d = { ...datos, cliente: 'Actora Inventada', documento: '20000000', matricula: '000 (Colegio)' };
  const demanda = comoLlamaAlCliente({ tipo: 'demanda', titulo: 'x' });
  assert.equal(completarDatos('[completar: nombre, DNI y domicilio real de la actora], con el patrocinio de [completar: nombre y matrícula del letrado patrocinante].', d, demanda).texto, 'Actora Inventada, DNI 20000000, con domicilio real en Calle Ejemplo 1, con el patrocinio de Abogada de Ejemplo, matrícula 000, Colegio.');
  for (const x of ['nombre y DNI del hijo', 'DNI de la actora y del niño', 'nombre y domicilio real del demandado', 'nombres, DNI y domicilios']) assert.equal(completarDatos(`[completar: ${x}]`, d, demanda).completadas, 0, x);
  const sin = completarDatos('[completar: DNI y domicilio real del cliente]', { documento: '20000000' });
  assert.deepEqual([sin.completadas, sin.sinCargar], [0, ['domicilio_real']]);
});

test('lo que escribe el abogado entra con la forma que va', () => {
  const poner = (antes: string, pide: string, valor: string, despues = '') => ponerDato(`${antes}[completar: ${pide}]${despues}`, pide, valor);
  assert.match(poner('compensación de ', 'monto de la compensación', '2500000', ', en un pago'), /^compensación de \$\s?2\.500\.000, en un pago$/);
  assert.match(poner('la suma de $', 'monto', '2500000'), /^la suma de \$2\.500\.000$/);
  assert.match(poner('', 'monto y base de cálculo', '1800000 por mes, sueldo de 2018'), /^\$\s?1\.800\.000 por mes, sueldo de 2018$/);
  assert.equal(poner('', 'fecha del monto pagado', '12026'), '12026');
  assert.equal(poner('mi hijo ', 'nombre y DNI del hijo', 'IVO Ejemplo Inventado y 40000000'), 'mi hijo Ivo Ejemplo Inventado, DNI 40000000');
  assert.equal(poner('', 'nombre y DNI', 'ACTORA INVENTADA, DNI 40000000'), 'ACTORA INVENTADA, DNI 40000000');
  assert.equal(poner('Roles, DNI ', 'DNI del demandado', '30000000'), 'Roles, DNI 30000000');
  assert.equal(poner('Roles, ', 'DNI del demandado', '30.000.000'), 'Roles, DNI 30.000.000');
  assert.equal(poner('', 'nombre del empleador', 'Taller Ejemplo SRL'), 'Taller Ejemplo SRL');
  assert.equal(poner('en ', 'domicilio real', 'Calle Ejemplo 1 de Ushuaia', ', de la ciudad de Ushuaia, constituyo'), 'en Calle Ejemplo 1, de la ciudad de Ushuaia, constituyo');
  assert.equal(poner('en ', 'domicilio real', 'Calle Ejemplo 1, Ushuaia', ', constituyo'), 'en Calle Ejemplo 1, Ushuaia, constituyo');
  assert.equal(poner('desde ', 'fecha de inicio', '02 de junio de 2013'), 'desde el 2 de junio de 2013');
  assert.equal(poner('Señor/a Juez/a de Familia de Ushuaia ', 'juzgado', 'Juez de Familia', ':'), 'Señor/a Juez/a de Familia de Ushuaia:');
  assert.equal(poner('Señor/a Juez/a de Familia ', 'número de juzgado', 'N.º 2', ':'), 'Señor/a Juez/a de Familia N.º 2:');
});

test('un dato se pone en todos los lugares donde está la misma marca', () => {
  const r = ponerDato('I. Pido [completar: monto de la cuota]. VI. Son $ [completar: monto de la cuota]. [completar: otro]', 'monto de la cuota', '900000');
  assert.match(r, /^I\. Pido \$\s?900\.000\. VI\. Son \$ 900\.000\. \[completar: otro\]$/);
});
