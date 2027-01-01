import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lecturaControlada, paginasParaVer, taparDocumentos, textoParaLeer, ubicarPasaje } from '../../supabase/functions/_shared/fuente-propia';

import { CCYC, conLectura, expedienteEn, faltantesDe, faltaParaCitar, normasQueCoinciden, numeroDeArticulo, SIN_DATOS, yaEsta, type Faltante } from './faltaEste';
import type { FuenteProblema } from './tipos';

test('antes de mandarlo a la IA se tapan los documentos, no los montos ni los expedientes', () => {
  const t = taparDocumentos('Inventada, D.N.I. N° 12.345.678, CUIT 20-12345678-3, DNI 12345678, reclama $ 12.345.678 en el expediente 12345678/2024.');
  assert.equal(t, 'Inventada, D.N.I. N° [documento], CUIT [documento], DNI [documento], reclama $ 12.345.678 en el expediente 12345678/2024.');
});

test('el pasaje vale solo si está en el documento, y sale con su página y su texto real', () => {
  const hojas = ['Carátula inventada.', 'La cuota   provisoria no exige\nun examen exhaustivo de la prueba.'];
  assert.deepEqual(ubicarPasaje('«la cuota provisoria no exige un examen exhaustivo»', hojas), { pasaje: 'La cuota provisoria no exige un examen exhaustivo', pagina: 2 });
  assert.equal(ubicarPasaje('la cuota provisoria exige un examen exhaustivo', hojas), null);
  assert.equal(ubicarPasaje('la actora, DNI [documento], pidió alimentos', ['La actora, DNI [documento], pidió alimentos']), null);
});

test('de la lectura se descarta lo que no se puede comprobar', () => {
  const leido = { es_lo_esperado: true, titulo: ' A  c/ B ', organismo: 'Cámara', fecha: '2024-02-31', identificador: '', regla: 'Hizo lugar.', pasaje: 'algo que el documento no dice' };
  const l = lecturaControlada(leido, ['Otro texto del documento.']);
  assert.deepEqual([l.titulo, l.fecha, l.pasaje, l.pagina, l.escaneado], ['A c/ B', '', null, null, false]);
  assert.equal(lecturaControlada(leido, null).escaneado, true);
  assert.equal(lecturaControlada(null, null).titulo, '');
});

test('de un documento largo van el principio y el final', () => {
  assert.deepEqual(paginasParaVer(3), [1, 2, 3]);
  const ver = paginasParaVer(50);
  assert.deepEqual([ver.length, ver[3], ver[4], ver.at(-1)], [20, 4, 35, 50]);
  const t = textoParaLeer(['INICIO', 'x'.repeat(200_000), 'FINAL']);
  assert.ok(t.length < 125_000 && t.includes('INICIO') && t.includes('FINAL'));
});

test('lo que ya puso el abogado no se pisa con la lectura', () => {
  const l = lecturaControlada({ titulo: 'De la IA', organismo: 'Cámara', fecha: '2024-05-02' }, null);
  const d = conLectura({ ...SIN_DATOS, titulo: 'Del abogado' }, l);
  assert.deepEqual([d.titulo, d.organismo, d.fecha], ['Del abogado', 'Cámara', '02/05/2024']);
});

test('sin los datos de la cita no se suma', () => {
  assert.equal(faltaParaCitar('Fallos', SIN_DATOS), 'Falta la carátula, el tribunal y la fecha.');
  assert.equal(faltaParaCitar('Fallos', { ...SIN_DATOS, titulo: 'x', organismo: 'x', fecha: '31/02/2024' }), 'La fecha no es válida. Usá dd/mm/aaaa.');
  assert.equal(faltaParaCitar('Normativa', { ...SIN_DATOS, titulo: 'Ley' }), 'Falta el artículo.');
  assert.equal(faltaParaCitar('Normativa', { ...SIN_DATOS, titulo: 'Ley', identificador: '4' }), null);
});

test('cada faltante va con su reclamo; si el reclamo ya no está, en el general', () => {
  const f = (id: string, reclamo: string | null) => ({ id, reclamo }) as Faltante;
  const lista = [f('1', 'Alimentos'), f('2', null), f('3', 'Uno que cambió')];
  const ids = (r: string | null) => faltantesDe(lista, r, ['Alimentos', 'Vivienda']).map((x) => x.id);
  assert.deepEqual([ids('Alimentos'), ids('Vivienda'), ids(null)], [['1'], [], ['2', '3']]);
});

test('normas: la ley por nombre o número, con el artículo si se escribió', () => {
  const normas = [
    { id: 'a', titulo: 'Ley 24.240 de Defensa del Consumidor', ambito: 'Nacional' },
    { id: 'b', titulo: 'Ley que modifica la Ley 24.240 y otras de consumo', ambito: 'Nacional' },
  ];
  assert.deepEqual(normasQueCoinciden('24240', normas).normas.map((n) => n.id), ['a', 'b']);
  const cc = normasQueCoinciden('art. 544 ccyc', normas);
  assert.deepEqual([cc.normas, cc.articulo], [[CCYC], '544']);
  assert.deepEqual(normasQueCoinciden(' ', normas).normas, []);
  assert.deepEqual(['Art. 14 BIS', '544º', 'artículo 3'].map(numeroDeArticulo), ['14 bis', '544', '3']);
});

test('expediente y fuentes repetidas', () => {
  assert.equal(expedienteEn('expte. 1234/2021 alimentos'), '1234/2021');
  assert.equal(expedienteEn('alimentos provisorios'), null);
  const fs = [{ clave: 'fallo:tdf-1' }] as FuenteProblema[];
  assert.ok(yaEsta({ fuente_tipo: 'fallo', fuente_id: 'tdf-1' }, fs));
  assert.equal(yaEsta({ fuente_tipo: 'fallo', fuente_id: 'tdf-2' }, fs), null);
});
