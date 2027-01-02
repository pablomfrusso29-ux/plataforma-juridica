import assert from 'node:assert/strict';
import { test } from 'node:test';

import { avisoDeFallosSinUsar, avisoDeHijoMayor, bloqueDeFallos, fallosAFavor, fallosSinUsar, loResuelto, paginaDeLaCita } from '../../supabase/functions/_shared/fallos-a-favor';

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

test('lo que resolvió sale de las últimas páginas, no de la sentencia apelada', () => {
  const fin = { pagina: 9, texto: 'Por ello, la Sala RESUELVE:\n1) Rechazar el recurso de la parte demandada y confirmar la sentencia apelada.' };
  assert.deepEqual(loResuelto([{ pagina: 2, texto: 'El juez había dicho: RESUELVO: I) Rechazar la demanda en todas sus partes, con costas.' }, fin], 10), { pagina: 9, texto: 'RESUELVE: 1) Rechazar el recurso de la parte demandada y confirmar la sentencia apelada.' });
  assert.equal(loResuelto([{ ...fin, pagina: 2 }], 10), null);
  assert.equal(loResuelto([], 0), null);
});

test('la cita lleva la página donde está lo que se afirma', () => {
  const x = { pagina: 5, resuelto: { pagina: 9, texto: '' } };
  assert.equal(paginaDeLaCita(x, 9, ''), 'p. 9');
  assert.equal(paginaDeLaCita(x, 0, ''), '');
  // Una página que nadie leyó no sale.
  assert.equal(paginaDeLaCita(x, 7, ''), '');
  assert.equal(paginaDeLaCita(x, null, 'La Cámara confirmó la compensación en "A. c/ B." '), 'pp. 5 y 9');
  assert.equal(paginaDeLaCita(x, null, 'Sostuvo que "se fijó una cuota para el hijo" '), 'p. 5');
  assert.equal(paginaDeLaCita(x, null, 'La Cámara confirmó la cuota. El desequilibrio se prueba '), 'p. 5');
  assert.equal(paginaDeLaCita({ pagina: 5 }, null, 'La Cámara confirmó '), 'p. 5');
});

test('si el fallo es de hijos mayores y el caso es de un niño, lo dice', () => {
  const f = { clase: 'Fallos', posicion: 'a_favor', titulo: 'A. B. c/ C. D. s/ Vivienda', cita: 'Juzgado de prueba, «A. B. c/ C. D.», 1/2/2023', por_que: 'Rechazó el canon.', resuelto: { pagina: 9, texto: 'Atribuir la vivienda hasta los 25 años (art. 663)' } };
  const texto = (extra: string) => `Vivo con un niño de 7 años.\nUn juzgado rechazó el canon (Juzgado de prueba, "A. B. c/ C. D.", 1/2/2023, p. 9).${extra}`;
  assert.match(avisoDeHijoMayor([f], texto(''))[0], /art\. 663/);
  assert.deepEqual(avisoDeHijoMayor([f], texto(' Allí las hijas eran mayores de edad.')), []);
  assert.deepEqual(avisoDeHijoMayor([{ ...f, resuelto: { pagina: 9, texto: 'Tras 25 años de matrimonio' } }], texto('')), []);
});
