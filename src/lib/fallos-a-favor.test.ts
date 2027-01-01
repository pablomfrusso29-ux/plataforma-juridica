import assert from 'node:assert/strict';
import { test } from 'node:test';

import { avisoDeFallosSinUsar, bloqueDeFallos, fallosAFavor, fallosSinUsar } from '../../supabase/functions/_shared/fallos-a-favor';

// Fallos inventados.
const f = (id: string, titulo: string, por_que: string, extra = {}) => ({ id, fuente_id: id, clase: 'Fallos', posicion: 'a_favor', titulo, por_que, pasaje: 'pasaje', decision: null, ...extra });
const fuentes = [
  f('cba-1', 'A., B. C/ D., E. - SOLICITUD DE ALIMENTOS', 'Un juzgado de Córdoba atribuyó la casa del ex y rechazó el canon.'),
  f('juris-1', 'F. G. H. c/ I. J. s/ Compensación económica', 'La Cámara confirmó una compensación económica, en un divorcio, a quien trabajaba fuera de casa.'),
  f('juris-2', 'K. L. c/ M. N. s/ Alimentos', 'La Cámara confirmó la cuota.'),
  f('juris-3', 'O. P. c/ Q. R. s/ Daños', 'La Cámara explicó cómo se valora la prueba.'),
  f('juris-4', 'S. T. c/ U. V.', 'Fijó una compensación por el uso a cargo de quien ocupaba la vivienda.', { posicion: 'en_contra' }),
  f('juris-5', 'W. X. c/ Y. Z.', 'Rechazó un desalojo.', { decision: 'descartada' }),
];
const segunda = ['Compensación económica', 'Atribución de vivienda'];
const ids = (x: { id: string }[]) => x.map((y) => y.id);

test('cada fallo a favor va con su reclamo', () => {
  assert.deepEqual(ids(fallosAFavor(fuentes, segunda)), ['cba-1', 'juris-1', 'juris-3']);
  assert.deepEqual(ids(fallosAFavor(fuentes, ['Alimentos del hijo'])), ['juris-2', 'juris-3']);
  assert.equal(fallosAFavor(fuentes, null).length, 4);
  // Fuera de familia no hay temas: van todos.
  assert.equal(fallosAFavor(fuentes, ['Horas extras']).length, 4);
});

test('quien redacta los recibe con su marca, primero los de la provincia', () => {
  const t = bloqueDeFallos(fuentes, segunda, 'tdf', (x) => `[[${x.id}]]`);
  assert.ok(t.indexOf('[[juris-1]]') < t.indexOf('De otros tribunales') && t.indexOf('De otros tribunales') < t.indexOf('[[cba-1]]'));
  assert.doesNotMatch(t, /juris-2|juris-4|juris-5/);
  assert.equal(bloqueDeFallos([], segunda, 'tdf', () => ''), '');
});

test('avisa los que quedaron afuera sin explicación', () => {
  const sin = (citados: string[], texto = '', avisos: string[] = []) => ids(fallosSinUsar(fuentes, segunda, citados, texto, avisos));
  assert.deepEqual(sin(['juris-3']), ['cba-1', 'juris-1']);
  assert.deepEqual(sin(['juris-3'], 'Ver "A., B. c/ D., E.", p. 3.', ['Confirmá: no se citó «F. G. H. c/ I. J.» porque era un divorcio.']), []);
  const [aviso] = avisoDeFallosSinUsar(fallosSinUsar(fuentes, segunda, ['juris-3'], '', []));
  assert.match(aviso, /Quedaron afuera 2 fallos a favor.*«F\. G\. H\. c\/ I\. J\.»: La Cámara confirmó/);
  assert.deepEqual(avisoDeFallosSinUsar([]), []);
});
