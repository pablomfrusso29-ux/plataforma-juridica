import assert from 'node:assert/strict';
import { test } from 'node:test';

import { avisosDelControl, avisosDelReclamo, loQueFalta, mismoReclamo, type Cubierta } from '../../supabase/functions/_shared/control-de-reclamos';
import { articulosAplicados, avisoDeArticulosQueFaltan, coincideCaratula, expedientesCitados, fallosDeLaCorte } from '../../supabase/functions/_shared/seguir-citas';

const fuente = (clase: string, posicion: string, reclamos?: string[], local?: boolean): Cubierta => ({ clase, posicion, reclamos, local });

test('dice qué le falta a cada reclamo', () => {
  const cubiertas = [fuente('Normativa', 'a_favor', ['Alimentos', 'Vivienda']), fuente('Fallos', 'a_favor', ['Alimentos'], true), fuente('Fallos', 'en_contra', ['Alimentos'], true), fuente('Fallos', 'neutra', ['Vivienda'], true)];
  assert.deepEqual(loQueFalta(['Alimentos', 'Vivienda'], cubiertas), [
    { reclamo: 'Vivienda', falta: 'a_favor' },
    { reclamo: 'Vivienda', falta: 'en_contra' },
  ]);
  // La que ya había aceptado el abogado no dice para cuál es: no se afirma que falta.
  assert.deepEqual(loQueFalta(['Vivienda'], [fuente('Normativa', 'neutra'), fuente('Fallos', 'a_favor'), fuente('Fallos', 'en_contra')]), []);
});

test('avisa lo que falta y si los fallos son todos de afuera, y calla si está completo', () => {
  const completo = [fuente('Normativa', 'a_favor', ['Despido']), fuente('Fallos', 'a_favor', ['Despido'], false), fuente('Fallos', 'en_contra', ['Despido'], false)];
  const d = { reclamos: ['Despido', 'Horas extras'], cubiertas: [...completo, fuente('Normativa', 'a_favor', ['Horas extras'])], conPlazo: ['Despido'] };
  assert.deepEqual(avisosDelControl({ ...d, provincia: 'Tierra del Fuego' }), [
    'Despido: no encontré fallos de Tierra del Fuego que decidan ese punto. Los que ves son de la Nación o de otras provincias.',
    'Horas extras: no encontré un fallo a favor, un fallo en contra ni un plazo para reclamarlo en la Biblioteca. Confirmá si le corre alguno.',
  ]);
  assert.deepEqual(avisosDelControl({ reclamos: ['Despido'], cubiertas: completo.map((c) => ({ ...c, local: true })), conPlazo: ['Despido'], provincia: 'Mendoza' }), []);
});

test('cada aviso va al recuadro de su reclamo', () => {
  const renglones = ['Horas extras: no encontré un fallo a favor en la Biblioteca.', 'Sin fuente encontrada: convenio colectivo.', 'Fallos: la búsqueda no trajo ninguno.'];
  assert.deepEqual(avisosDelReclamo(renglones, 'Horas extras impagas'), ['No encontré un fallo a favor en la Biblioteca.']);
  assert.deepEqual(avisosDelReclamo(renglones, 'Despido'), []);
  assert.ok(mismoReclamo('Compensación económica', 'compensacion economica') && !mismoReclamo('', 'Despido'));
});

const dos = (texto: string) => ['a', 'b'].map((id) => ({ id, texto, local: false }));
const dichos = (texto: string) => articulosAplicados(dos(texto), 'tdf').map((a) => `${a.norma}:${a.numero}`);

test('reconoce los artículos que aplica un fallo con su norma', () => {
  assert.deepEqual(dichos('(arts. 523 y 525 del Código Civil y Comercial)'), ['ccyc:523', 'ccyc:525']);
  assert.deepEqual(dichos('art. 442, inc. a, CCCN'), ['ccyc:442']);
  assert.deepEqual(dichos('art. 2572 C.C.C.'), ['ccyc:2572']);
  assert.deepEqual(dichos('arts. 1° y 2° Ley 25.323, art. 80 L.C.T.'), ['ley-nac-20744:80', 'ley-nac-25323:1', 'ley-nac-25323:2'].sort((x, y) => Number(x.split(':')[1]) - Number(y.split(':')[1])));
});

test('no sigue los códigos procesales, el Código derogado ni lo que no se sabe de qué ley es', () => {
  for (const t of ['art. 279, CPCC', 'art. 36 ap. V C.P.C.C.yT.', 'arts. 622 y 623 del Código Civil', 'arts. 18 y 75 inc. 22 CN', 'art. 81 de la Ley 10.305', 'art. 16 de dicha norma. 5°) El IVA según el CCyC', 'arts. 1, 2 y 3 del CCyC']) assert.deepEqual(dichos(t), [], t);
  // Una ley provincial, solo si el fallo es de un tribunal del caso.
  assert.equal(articulosAplicados(dos('art. 9 de la ley provincial 1022').map((f) => ({ ...f, local: true })), 'tdf')[0].norma, 'ley-tdf-1022');
});

test('un artículo nombrado una sola vez por un solo fallo no alcanza', () => {
  assert.deepEqual(articulosAplicados([{ id: 'a', texto: 'art. 525 CCyC', local: true }], 'tdf'), []);
  assert.equal(articulosAplicados([{ id: 'a', texto: 'art. 525 CCyC. art. 525 CCyC. art. 525 CCyC', local: true }], 'tdf').length, 1);
});

test('avisa los artículos que no están en la Biblioteca', () => {
  const a = (norma: string, numero: string) => ({ norma, numero, fallos: 2, veces: 3 });
  assert.deepEqual(avisoDeArticulosQueFaltan([a('ley-nac-25323', '2'), a('ley-nac-25323', '1')]), ['Los fallos elegidos aplican normas que no están en la Biblioteca: ley 25.323 (arts. 1, 2). Fijate si siguen vigentes antes de usarlas.']);
});

test('reconoce el fallo citado por su expediente, y en Tierra del Fuego también por la carátula', () => {
  assert.ok(expedientesCitados('causas C. 121.040 y L 118.911', 'Buenos Aires').some((c) => c.variantes.includes('L. 118911')));
  const [c] = expedientesCitados('esta Sala en “EJEMPLAR, Parte C/ EMPRESA S/ DESPIDO”, expte. 9903/2022', null);
  assert.deepEqual(c.variantes, ['9903/22', '9903/2022']);
  assert.ok(coincideCaratula('EJEMPLAR, PARTE c/ EMPRESA SA s/ Despido', c.contexto));
  assert.ok(!coincideCaratula('DISTINTA, PARTE c/ PROVINCIA s/ Despido', 'autos X c/ Provincia s/ despido'));
  assert.ok(coincideCaratula('A., B. C. c/ D., E. s/ Alimentos', '(cfr. A., B. C. C/ D., E.)'));
});

test('los de la Corte por tomo y página, si los citan dos fallos y no son de fórmula', () => {
  assert.deepEqual(fallosDeLaCorte(['CSJN, "Fallos": 330:1989; 300:10; 258:304', 'Fallos: 330:1989; 258:304']), ['330:1989']);
});
