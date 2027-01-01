import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { bloqueDeEstrategia, reclamosDelEscrito } from '../../supabase/functions/_shared/estrategia-del-escrito';
import { avisoDeNormasDeBase, bloqueDeNormasDeBase, normasDeBase, topeDeArticulos } from '../../supabase/functions/_shared/normas-de-base';
import { bloqueDeRecibidos } from '../../supabase/functions/_shared/papeles';
import { conTestigos, PREGUNTA_TESTIGOS, separarPreguntas } from '../../supabase/functions/_shared/preguntas';
import { faltaPrepararPreguntas } from './mensajeCliente';
import { controlarEscrito } from './control-escrito';
import { propuestaPara } from './escritos/completar';

const CON_PETITORIO = 'Encabezado, objeto, petitorio.';
const estrategia = [
  { paso: 'Pedir el uso de la casa', detalle: 'Sumar que no se venda durante el plazo y la inscripción registral.', escrito: 'demanda', opciones: [], solo_con: null, reclamos: ['Uso de la vivienda'] },
  { paso: 'Pedir la cuota provisoria', detalle: 'Va directo al juez.', escrito: null, opciones: [], solo_con: null, reclamos: ['Alimentos'] },
  { paso: 'Intimar', detalle: 'Por carta documento.', escrito: 'carta-documento', opciones: [], solo_con: null },
  { paso: 'Elegir la forma de pago', detalle: 'Renta o pago único.', escrito: 'demanda', opciones: [{ titulo: 'Renta' }], solo_con: null },
  { paso: 'Calcular la renta', detalle: 'No puede durar más que la unión.', escrito: null, opciones: [], solo_con: 'Renta' },
];
const bloque = (reclamos: string[] | null, decisiones = {}, tipo = 'demanda', estructura = CON_PETITORIO) => bloqueDeEstrategia(estrategia, decisiones, tipo, estructura, reclamos);

test('el detalle de la estrategia llega a quien redacta', () => {
  const t = bloque(null);
  assert.match(t, /inscripción registral/);
  assert.match(t, /cuota provisoria: Va directo/);
  assert.match(t, /el objeto, el punto que la funda y el petitorio/);
  // Lo de otro escrito, lo que va con las decisiones y lo de una opción sin elegir no.
  assert.doesNotMatch(t, /Intimar|forma de pago|Calcular la renta/);
  assert.match(bloque(null, { 'Elegir la forma de pago': 'Renta' }), /Calcular la renta/);
});

test('solo los pasos de los reclamos que van en el escrito', () => {
  const elegidos = reclamosDelEscrito('Cuidá la vía.\nReclamos de este escrito: alimentos; Cuidado personal. No pidas acá, porque va por separado: Uso de la vivienda\nOtra');
  assert.deepEqual(elegidos, ['alimentos', 'Cuidado personal']);
  const t = bloque(elegidos);
  assert.ok(t.includes('cuota provisoria') && !t.includes('uso de la casa'));
  assert.deepEqual(reclamosDelEscrito('Reclamos de este escrito: Alimentos.'), ['Alimentos']);
  assert.equal(reclamosDelEscrito('Cuidá la vía.'), null);
});

test('sin pasos, en una contestación o sin petitorio no agrega nada', () => {
  assert.equal(bloqueDeEstrategia(null, null, 'demanda', CON_PETITORIO, null), '');
  assert.equal(bloque(null, {}, 'contestacion-demanda'), '');
  assert.equal(bloque(null, {}, 'dictamen-juridico', 'Destinatario, conclusión.'), '');
});

const caso = { tipo: 'demanda', materia: 'familia (alimentos)', hechos: 'Convivieron diez años y tienen un hijo.', ccyc: [] as number[] };
const numeros = (x: Partial<typeof caso> & { reclama: string }) => normasDeBase({ ...caso, ...x }).map((n) => n.articulo);
const incluye = (hay: number[], ...n: number[]) => assert.deepEqual(n.filter((x) => !hay.includes(x)), []);

test('cada reclamo trae sus normas de base', () => {
  const todo = numeros({ reclama: 'Cuota alimentaria para el hijo; compensación por la convivencia; permanencia en la casa a nombre del ex conviviente' });
  incluye(todo, 509, 510, 512, 524, 525, 526, 723, 544, 658, 716);
  assert.ok(!todo.includes(441) && !todo.includes(443));
  assert.equal(new Set(todo).size, todo.length);

  const soloAlimentos = numeros({ reclama: 'Cuota alimentaria para el hijo', hechos: 'Fueron convivientes y tienen un hijo.' });
  incluye(soloAlimentos, 544, 658);
  assert.ok(!soloAlimentos.includes(510) && !soloAlimentos.includes(526));

  const matrimonio = numeros({ reclama: 'Compensación económica y uso de la vivienda', hechos: 'Los cónyuges se separaron.' });
  incluye(matrimonio, 441, 442, 443, 444);
  assert.ok(!matrimonio.includes(510));
  incluye(numeros({ reclama: 'Régimen de comunicación del padre con su hijo' }), 652, 716);
  incluye(numeros({ reclama: 'Uso de la vivienda', ccyc: [526] }), 509, 510);
});

test('suma la competencia, las medidas provisionales y la caducidad', () => {
  const todo = { reclama: 'Cuota alimentaria para el hijo; compensación por la convivencia; permanencia en la casa a nombre del ex conviviente' };
  incluye(numeros(todo), 716, 718, 719, 721, 722, 723, 2567);
  // Qué no se puede pedir es para el análisis, no para la demanda.
  assert.ok(!numeros(todo).includes(528));
  incluye(numeros({ ...todo, tipo: 'analisis' }), 528, 721, 722, 723);
  const matrimonio = numeros({ reclama: 'Divorcio y uso de la vivienda', hechos: 'Los cónyuges se separaron.' });
  incluye(matrimonio, 717);
  assert.ok(!matrimonio.includes(718) && !matrimonio.includes(2567));
  incluye(numeros({ reclama: 'Alimentos', hechos: 'Los cónyuges se separaron.' }), 719);
});

test('el análisis lee las normas de base fuera del tope, y más artículos si hay varios reclamos', () => {
  assert.equal(topeDeArticulos('Uso de la casa'), 12);
  assert.equal(topeDeArticulos('Alimentos; compensación; vivienda'), 24);
  assert.equal(topeDeArticulos('a; b; c; d; e'), 24);
  const f = readFileSync('supabase/functions/analizar-consulta/index.ts', 'utf8');
  for (const x of ["tipo: 'analisis'", '...paraQue.keys()', '<normas_de_base>', "!!c.de_base && clase === 'Normativa'"]) assert.ok(f.includes(x), x);
});

test('fuera de las demandas de familia no suma normas', () => {
  assert.deepEqual(numeros({ reclama: 'Compensación por alimentos', materia: 'laboral' }), []);
  assert.deepEqual(numeros({ reclama: 'Alimentos', tipo: 'contestacion-demanda' }), []);
});

test('la norma de base se le señala a quien redacta, y avisa si no la citó', () => {
  const normas = normasDeBase({ ...caso, reclama: 'Cuota alimentaria y compensación a la conviviente' });
  const t = bloqueDeNormasDeBase(normas, (n) => (n === 510 ? '[[F3]]' : null));
  assert.match(t, /- \[\[F3\]\] Son los requisitos/);
  assert.equal(bloqueDeNormasDeBase(normas, () => null), '');
  const [aviso, ...otros] = avisoDeNormasDeBase(normas, [509, 544, 716]);
  assert.match(aviso, /art\. 510/);
  assert.ok(!aviso.includes('509') && otros.length === 0);
  assert.deepEqual(avisoDeNormasDeBase(normas, [509, 510, 544, 719]), []);
  // La competencia alcanza con una de las que corresponden.
  assert.match(avisoDeNormasDeBase(normas, [509, 510, 544])[0], /es competente el juez.*art\. 716 y art\. 719/);
});

test('el servidor usa la estrategia, las normas de base y el domicilio ya cargado', () => {
  const f = readFileSync('supabase/functions/redactar-escrito/index.ts', 'utf8');
  for (const x of ['bloqueDeEstrategia(p.estrategia', 'bloqueDeNormasDeBase(deBase', 'articulosDeBase(admin, deBase', 'avisoDeNormasDeBase(deBase', 'poné [completar: domicilio real del cliente] también ahí']) assert.ok(f.includes(x), x);
});

test('el domicilio de la casa se ofrece con el de la ficha, y el de otros no', () => {
  const datos = { domicilio_real: 'Calle Inventada 123, Ushuaia' };
  assert.equal(propuestaPara('domicilio de la vivienda familiar', datos), datos.domicilio_real);
  for (const x of ['domicilio del demandado', 'domicilio', 'domicilio de la escuela', 'datos registrales del inmueble']) assert.equal(propuestaPara(x, datos), '', x);
  assert.equal(propuestaPara('domicilio de la vivienda familiar', {}), '');
});

const demanda = (objeto: string, testigos: number, ley = 'Ley 147, art. 586') =>
  `I. OBJETO\nVengo a pedir ${objeto} (${ley}).\n\nVIII. PRUEBA\n1. Documental: la partida.\n\n2. Testimonial: ${Array.from({ length: testigos }, (_, i) => `[completar: nombre del testigo ${i + 1}], DNI [completar: DNI del testigo ${i + 1}]`).join('; ')}.\n\n3. Informativa: al registro.`;
const avisos = (t: string, tipo = 'demanda') => controlarEscrito(t, { problema: { materia: 'familia' }, tipo, hoy: '2027-01-01' }).filter((x) => x.includes('587.1'));

test('avisa el tope de testigos de los alimentos', () => {
  const junto = 'una cuota alimentaria y la compensación económica';
  assert.match(avisos(demanda(junto, 3))[0], /para cuál va cada testigo/);
  assert.match(avisos(demanda('una cuota alimentaria', 5))[0], /ofrece 5\. Elegí los tres/);
  assert.equal(avisos(demanda('una cuota alimentaria', 3)).length, 0);
  assert.equal(avisos(demanda('una cuota alimentaria', 3).replace('I. OBJETO', 'PROMUEVE DEMANDA\n\nI. OBJETO').replace('VIII. PRUEBA', 'V. DERECHO\nEl cuidado personal es un aporte.\n\nVIII. PRUEBA')).length, 0);
  assert.equal(avisos(demanda('la compensación económica', 5)).length, 0);
  // Otra provincia, otro código.
  assert.equal(avisos(demanda(junto, 5, 'Código Procesal de Córdoba')).length, 0);
  assert.equal(avisos(demanda(junto, 5), 'contestacion-demanda').length, 0);
});

const problema = { camino: 'conciliacion', estado: 'aceptado', preguntas: '¿Cuándo se separaron?' as string | null, preguntas_cliente: [{ pregunta: '¿Cuándo se separaron?', texto: '¿Cuándo?' as string | null }] };

test('los testigos se preguntan antes del escrito, una vez por consulta', () => {
  const [viejo, a, b] = conTestigos([{ ...problema, estado: 'descartado' }, { ...problema }, { ...problema }]);
  assert.equal(viejo.preguntas, problema.preguntas);
  assert.equal(b.preguntas, problema.preguntas);
  assert.deepEqual(separarPreguntas(a.preguntas), ['¿Cuándo se separaron?', PREGUNTA_TESTIGOS]);
  assert.equal(faltaPrepararPreguntas(a, separarPreguntas(a.preguntas)), false, 'el mensaje al cliente no vuelve a pasar por la IA');
  // Ya preguntado, o sin juicio a la vista.
  assert.deepEqual(conTestigos([a, problema]), [a, problema]);
  assert.deepEqual(conTestigos([{ ...problema, camino: 'tramite_administrativo' }]), [{ ...problema, camino: 'tramite_administrativo' }]);
  assert.equal(conTestigos([{ ...problema, preguntas: null }])[0].preguntas, PREGUNTA_TESTIGOS);
});

test('la de testigos no esconde las demás preguntas', () => {
  const con = (clave: boolean) => conTestigos([{ ...problema, clases_preguntas: [{ pregunta: '¿Cuándo se separaron?', quien: 'cliente' as const, clave }] }])[0].clases_preguntas!;
  assert.equal(con(false)[1].clave, false);
  assert.equal(con(true)[1].clave, true);
});

test('los papeles recibidos llegan a quien redacta', () => {
  assert.match(bloqueDeRecibidos(['Partida de nacimiento del hijo', 'Partida de nacimiento del hijo']), /^<papeles_recibidos>\n- Partida de nacimiento del hijo\nEl abogado/);
  assert.equal(bloqueDeRecibidos([]), '');
  assert.equal(bloqueDeRecibidos(null), '');
  const f = readFileSync('supabase/functions/redactar-escrito/index.ts', 'utf8');
  assert.ok(f.includes('bloqueDeRecibidos(p.documentos_recibidos') && f.includes('decisiones, documentos_recibidos, consulta_id'));
  assert.ok(readFileSync('supabase/functions/analizar-consulta/index.ts', 'utf8').includes('conTestigos(salida.problemas.map('));
});

test('daños, cobro, sucesión y amparo también traen sus normas de base', () => {
  const de = (materia: string, reclama: string, hechos: string) => numeros({ materia, reclama, hechos });
  const choque = de('civil', 'Daños por choque de moto con un auto', 'El auto pasó en rojo. Se quebró la muñeca y lo operaron.');
  incluye(choque, 1716, 1740, 1741, 1746, 1757, 1758, 1769, 1729, 2561);
  assert.ok(!de('civil', 'Daños por una filtración', 'Se arruinó el piso.').some((n) => [1757, 1769, 1746].includes(n)));
  incluye(de('comercial', 'Cobro de facturas impagas', 'Pagó una parte.'), 768, 886, 900, 1145, 2560);
  const sucesion = de('civil (sucesiones)', 'Sucesión del padre', 'La madre vive. Una hermana falleció; su hija de 13 años vive con su padre. Es su sobrina, de 13 años.');
  incluye(sucesion, 2336, 2340, 2427, 2429, 2433, 2383, 2371, 103);
  incluye(de('administrativo', 'Que la obra social siga cubriendo', 'Un niño de 8 años con autismo.'), 26, 103);
  assert.deepEqual(numeros({ tipo: 'carta-documento', materia: 'comercial', reclama: 'Cobro de facturas' }), []);
});
