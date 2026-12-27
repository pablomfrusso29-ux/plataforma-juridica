import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

import {
  argumentosParaInforme,
  argumentosAfuera,
  formasDeCita,
  contraargumentosPorTraer,
  cuentaDeCotejo,
  estadoDelArgumento,
  fuentesDeArgumento,
  fuentesDelPedido,
  leerEscrito,
  moverArgumento,
  nombreDeArgumento,
  papelSugerido,
  pedidoDeArgumentos,
  seleccionInicial,
  sePuedeProponer,
} from './argumentos';
import { nombreConFecha } from './citas';
import { agruparPorClase, avisoPlazoCorto, plazoCortoPorConfirmar, semaforo } from './tablero';
import type { Argumento, FuenteProblema, Problema } from './tipos';

const fuente = (id: string, extra: Partial<FuenteProblema> = {}) =>
  ({ id, clase: 'Fallos', titulo: id, url: 'https://ejemplo.gob.ar/x', fuente_id: null, fecha: null, orden: 0, decision: null, cotejada_el: null, posicion: 'a_favor', ...extra }) as FuenteProblema;
const argumento = (extra: Partial<Argumento> = {}): Argumento => ({
  id: 'a',
  problema_id: 'p',
  orden: 1,
  sugeridos: [],
  titulo: 'Es nula',
  fundamento: '',
  objecion: 'Hubo abandono',
  respuesta: 'Faltó la intimación',
  argumento_fuentes: [{ fuente_id: 'f1', papel: 'fundamento' }],
  ...extra,
});

test('cada argumento dice lo primero que le falta', () => {
  const f1 = fuente('f1');
  const estado = (a: Partial<Argumento>, fs = [f1]) => estadoDelArgumento(argumento(a), fs).texto;
  assert.equal(estado({ titulo: ' ' }), 'Falta escribir el argumento');
  assert.equal(estado({ argumento_fuentes: [] }), 'Falta una fuente que lo sostenga');
  assert.equal(estado({ objecion: '' }), 'Falta prever la objeción');
  assert.equal(estado({ respuesta: '' }), 'Falta la respuesta');
  assert.equal(estado({}), '1 cita sin cotejar');
  assert.deepEqual(estadoDelArgumento(argumento(), [fuente('f1', { cotejada_el: '2026-12-24' })]), { texto: 'Listo', listo: true });
});

test('una fuente descartada o que ya no está no sostiene el argumento', () => {
  assert.equal(estadoDelArgumento(argumento(), [fuente('f1', { decision: 'descartada' })]).texto, 'Falta una fuente que lo sostenga');
  assert.deepEqual(fuentesDeArgumento(argumento(), [], 'fundamento'), []);
});

test('la fuente en contra entra como objeción', () => {
  assert.equal(papelSugerido({ posicion: 'en_contra' }), 'objecion');
  assert.equal(papelSugerido({ posicion: 'neutra' }), 'fundamento');
});

test('el cotejo cuenta lo que se ve y no las descartadas', () => {
  const fs = [fuente('1', { cotejada_el: 'x' }), fuente('2'), fuente('3', { decision: 'descartada', cotejada_el: 'x' })];
  assert.deepEqual(cuentaDeCotejo(fs), { total: 2, cotejadas: 1 });
});

test('al recortar la lista no se pierden las trabajadas', () => {
  const fs = Array.from({ length: 8 }, (_, i) => fuente(String(i), { orden: i }));
  fs[7].cotejada_el = 'x';
  fs[6].en_argumento = true;
  assert.deepEqual(agruparPorClase(fs).Fallos.visibles.map((f) => f.id), ['0', '1', '2', '6', '7']);
});

test('los contraargumentos se traen una sola vez', () => {
  const p = { contraargumentos: [{ argumento: 'Hubo abandono', respuesta: 'r' }, { argumento: 'Se subsanó', respuesta: 's' }] };
  assert.deepEqual(contraargumentosPorTraer(p, [{ objecion: 'Hubo abandono' }]), [{ objecion: 'Se subsanó', respuesta: 's' }]);
});

test('el plazo de 90 días advierte el de 10 hasta ver la cédula', () => {
  const p = (regla_id: string, notificacion: string | null) => ({ plazo_sugerido: { regla_id, notificacion, motivo: null } }) as Pick<Problema, 'plazo_sugerido'>;
  const corto = plazoCortoPorConfirmar(p('adm-recurso-sin-indicacion', '2026-12-04'));
  assert.equal(corto?.vencimiento, '2026-12-21');
  assert.match(avisoPlazoCorto(corto!, '2026-12-24'), /10 días y venció el 21\/12\/2026 \(Ley 141 .TDF.*, art\. 127/);
  assert.match(avisoPlazoCorto(corto!, '2026-12-15'), /vence el/);
  assert.equal(plazoCortoPorConfirmar(p('adm-reconsideracion', '2026-12-04')), null);
  assert.equal(plazoCortoPorConfirmar(p('adm-recurso-sin-indicacion', null)), null);
});

test('un plazo corto por confirmar nunca queda en verde', () => {
  const p = { id: 'p', estado: 'propuesto', urgencia: 'baja', plazo_sugerido: { regla_id: 'adm-recurso-sin-indicacion', notificacion: '2026-12-04', motivo: null } } as unknown as Problema;
  assert.equal(semaforo([p], '2026-12-10'), 'amarillo');
});

// --- Redactar con los argumentos ---

/** Funciones de la redacción con argumentos del servidor, para probarlas acá. */
const servidor = (() => {
  const fn = readFileSync(new URL('../../supabase/functions/analizar-consulta/index.ts', import.meta.url), 'utf8');
  const nombres = ['leerPedidoDeArgumentos', 'fuentesDelEscrito', 'bloqueDeArgumentos', 'separarOrigen', 'controlarArgumentos', 'formasDeCita', 'resolverCitas', 'sinNumeros', 'leerFechas', 'avisoDePlazo', 'nombraAlgoAjeno', 'escritoParcial'];
  const codigo = nombres.map((x) => {
    const desde = fn.search(new RegExp(`^function ${x}[<(]`, 'm'));
    assert.ok(desde > 0, x);
    return fn.slice(desde, fn.indexOf('\n}\n', desde) + 2);
  });
  const constantes = ['const esUuid = ', 'const MAXIMO_ARGUMENTOS = ', 'const SIGUE_LA_ORACION = ', 'const diaMesAnio = '].map((x) => fn.slice(fn.indexOf(x), fn.indexOf('\n', fn.indexOf(x))));
  const js = ts.transpile([...constantes, ...codigo].join('\n'), { target: ts.ScriptTarget.ES2022 });
  return new Function(`${js}; return { ${nombres.join(', ')} };`)();
})();

const plazo = argumento({ id: 'plazo', titulo: 'Está en término', argumento_fuentes: [{ fuente_id: 'f1', papel: 'fundamento' }, { fuente_id: 'f2', papel: 'objecion' }] });
const monto = argumento({ id: 'monto', titulo: 'El monto no está fundado', argumento_fuentes: [{ fuente_id: 'f3', papel: 'fundamento' }] });
const suelto = argumento({ id: 'suelto', titulo: '', argumento_fuentes: [] });
const todas = ['f1', 'f2', 'f3', 'f4'].map((id) => fuente(id));

test('de entrada van los argumentos con título y fuente, en su orden', () => {
  const s = seleccionInicial([plazo, suelto, monto], todas);
  assert.deepEqual(s.elegidos, ['plazo', 'monto']);
  assert.deepEqual(pedidoDeArgumentos(s, [plazo, suelto, monto]), {
    otras_fuentes: true,
    lista: [{ id: 'plazo', contesta: true }, { id: 'monto', contesta: true }],
  });
  assert.equal(pedidoDeArgumentos({ ...s, elegidos: [] }, [plazo, suelto, monto]), null);
  // Sin respuesta no hay con qué contestar la objeción.
  const sinRespuesta = { ...plazo, respuesta: ' ' };
  assert.deepEqual(pedidoDeArgumentos(seleccionInicial([sinRespuesta], todas), [sinRespuesta])?.lista, [{ id: 'plazo', contesta: false }]);
});

test('mover un argumento saltea los que no van', () => {
  const s = seleccionInicial([plazo, suelto, monto], todas);
  assert.deepEqual(moverArgumento(s, 'monto', -1).orden, ['monto', 'suelto', 'plazo']);
  assert.deepEqual(moverArgumento(s, 'plazo', -1), s);
  assert.deepEqual(moverArgumento(s, 'suelto', 1), s);
});

test('volver a redactar trae lo elegido, sin los argumentos que ya no están', () => {
  const anterior = { otras_fuentes: false, lista: [{ id: 'monto', contesta: false }, { id: 'borrado', contesta: true }, { id: 'plazo', contesta: true }] };
  const s = seleccionInicial([plazo, suelto, monto], todas, anterior);
  assert.deepEqual(s.orden, ['monto', 'plazo', 'suelto']);
  assert.deepEqual(pedidoDeArgumentos(s, [plazo, suelto, monto]), {
    otras_fuentes: false,
    lista: [{ id: 'monto', contesta: false }, { id: 'plazo', contesta: true }],
  });
});

test('la app muestra las mismas fuentes que usa el servidor', () => {
  const args = [plazo, monto, argumento({ id: 'x', argumento_fuentes: [{ fuente_id: 'f2', papel: 'fundamento' }] })];
  const casos: [string, boolean][][] = [[['plazo', true]], [['plazo', false]], [['plazo', false], ['x', true]], [['monto', true], ['plazo', false]]];
  for (const caso of casos) {
    for (const otras_fuentes of [true, false]) {
      const lista = caso.map(([id, contesta]) => ({ id, contesta }));
      const app = fuentesDelPedido(todas, args, { otras_fuentes, lista }).map((f) => f.id);
      const elegidos = lista.map((x) => ({ ...args.find((a) => a.id === x.id)!, contesta: x.contesta }));
      assert.deepEqual(app, servidor.fuentesDelEscrito(todas, elegidos, otras_fuentes).map((f: { id: string }) => f.id));
    }
  }
  const ids = (contesta: boolean, otras_fuentes: boolean) => fuentesDelPedido(todas, args, { otras_fuentes, lista: [{ id: 'plazo', contesta }] }).map((f) => f.id);
  assert.deepEqual(ids(true, false), ['f1', 'f2']);
  assert.deepEqual(ids(false, false), ['f1']);
  // La fuente de una objeción que no se contesta no entra tampoco como «otra».
  assert.deepEqual(ids(false, true), ['f1', 'f3', 'f4']);
  assert.equal(fuentesDelPedido(todas, args, null).length, 4);
});

test('el servidor rechaza pedidos de argumentos mal armados', () => {
  const id = '00000000-0000-0000-0000-000000000001';
  const leer = servidor.leerPedidoDeArgumentos;
  assert.deepEqual(leer({ lista: [{ id, contesta: true }] }), { otras_fuentes: true, lista: [{ id, contesta: true, titulo: '', parrafos: [] }] });
  for (const malo of [{}, 'x', { lista: [] }, { lista: [null] }, { lista: [{ id: 'x' }] }, { lista: [{ id }, { id }] }, { lista: Array(16).fill({ id }) }]) {
    assert.equal(leer(malo), null);
  }
});

test('la IA recibe cada argumento con sus fuentes, y aparte lo que no hay que anticipar', () => {
  const bloque: string = servidor.bloqueDeArgumentos([{ ...plazo, contesta: true }, { ...monto, objecion: 'Es discrecional', contesta: false }], todas);
  assert.match(bloque, /\[A1\] Está en término\nLo sostienen: F1\nObjeción para contestar: Hubo abandono \(se apoya en F2\)\nRespuesta del abogado: Faltó la intimación/);
  assert.match(bloque, /\[A2\] El monto no está fundado\nLo sostienen: F3\n<\/argumentos>/);
  assert.match(bloque, /<no_anticipar>\n- Es discrecional\n<\/no_anticipar>/);
  assert.match(servidor.bloqueDeArgumentos([{ ...suelto, contesta: false }], todas, false), /\(sin título: proponé uno\)\nLo sostienen: ninguna fuente/);
});

test('del texto de la IA salen las marcas, y queda de qué argumento es cada párrafo', () => {
  const fs = [fuente('f1', { cita: 'Ley de ejemplo, art. 1', pagina: null }), fuente('f3', { cita: 'Fallo de ejemplo (con aclaración)', pagina: 9 })];
  const crudo = [
    'III. FUNDAMENTOS',
    '',
    '[[A1]] 1. Está en término',
    '[[A1]] El plazo informado fue de diez días [[F1]]. Expediente [completar: número de expediente].',
    '[[O1]] No cambia que la ley diga otra cosa.',
    '',
    '2. [[A2]] El monto no está fundado',
    '[[A2]]',
    '[[A9]] Falta de motivación [[F2]].',
    'IV. PETITORIO',
  ].join('\n');
  const { texto: conOrigen, usadas } = servidor.resolverCitas(crudo, fs);
  const { texto, parrafos } = servidor.separarOrigen(conOrigen, 2);
  assert.doesNotMatch(texto, /\[\[/);
  assert.deepEqual(parrafos.map((x: unknown[]) => x.length), [3, 1]);
  const argumentos = { otras_fuentes: true, lista: [{ id: 'plazo', titulo: 'Está en término', contesta: true, parrafos: parrafos[0] }, { id: 'monto', titulo: '', contesta: false, parrafos: parrafos[1] }] };

  // Con el dato completado después, el párrafo sigue siendo del mismo argumento.
  const leido = leerEscrito(texto.replace('[completar: número de expediente]', '123/2026'), fs, argumentos);
  assert.deepEqual(leido.map((x) => x.origen && `${x.origen.argumento}${x.origen.papel[0]}${x.empieza ? '*' : ''}`), [null, '0a*', '0a', '0o*', '1a*', null, null]);
  assert.deepEqual(leido.map((x) => x.titulo), [true, true, false, false, true, false, true]);
  assert.deepEqual(leido.flatMap((x) => x.trozos).flatMap((t) => t.fuente?.id ?? []), ['f1', 'f3']);
  assert.equal(leerEscrito(texto, fs, argumentos)[2].trozos.find((t) => t.falta)?.texto, '[completar: número de expediente]');
  // Lo que el abogado reescribe deja de figurar como de un argumento; el texto nunca se pierde.
  assert.equal(leerEscrito('Otro texto.', fs, argumentos)[0].origen, null);
  assert.equal(leido.map((x) => x.trozos.map((t) => t.texto).join('')).join('\n'), texto.replace('[completar: número de expediente]', '123/2026').replace(/\n+/g, '\n'));
  // La cita se arma igual acá y en el servidor.
  for (const f of [...fs, ...FUENTES_DE_CITAS]) {
    const { entera, corta } = servidor.formasDeCita(f);
    assert.deepEqual(formasDeCita(f), { entera, corta });
  }

  const elegidos = [{ ...plazo, contesta: true }, { ...monto, contesta: true }];
  assert.deepEqual(servidor.controlarArgumentos(elegidos, parrafos, fs, usadas), ['Revisá los argumentos: no se reconoce la respuesta a la objeción de «El monto no está fundado».']);
  assert.deepEqual(servidor.controlarArgumentos([elegidos[0]], [parrafos[0]], fs, []), ['Revisá los argumentos: el proyecto no cita Ley de ejemplo, art. 1, que sostiene «Está en término».']);
  assert.match(servidor.controlarArgumentos([elegidos[0]], [[]], fs, usadas)[0], /no se reconoce «Está en término»/);
});

test('el informe lleva todos los argumentos, también los incompletos', () => {
  const l = argumentosParaInforme([{ ...plazo, fundamento: 'Lo informó el acto.' }, suelto], todas);
  assert.deepEqual(l, [
    '1. Está en término',
    '- Fundamento: Lo informó el acto.',
    '- Lo sostienen: f1.',
    '- Objeción: Hubo abandono Fuentes: f2.',
    '- Respuesta: Faltó la intimación',
    '- Estado: 2 citas sin cotejar.',
    '2. Argumento sin título',
    '- Lo sostienen: ninguna fuente todavía.',
    '- Objeción: Hubo abandono',
    '- Respuesta: Faltó la intimación',
    '- Estado: Falta escribir el argumento.',
  ]);
});

test('lo sugerido sin revisar no deja el argumento listo', () => {
  const cotejada = [fuente('f1', { cotejada_el: '2026-12-24' })];
  assert.equal(estadoDelArgumento(argumento({ sugeridos: ['fundamento'] }), cotejada).texto, 'Falta revisar lo sugerido');
  assert.ok(estadoDelArgumento(argumento(), cotejada).listo);
});

test('se proponen textos solo donde falta y hay de dónde sacarlos', () => {
  assert.equal(sePuedeProponer(argumento(), todas), true); // sin fundamento
  assert.equal(sePuedeProponer(argumento({ fundamento: 'Porque sí' }), todas), false);
  assert.equal(sePuedeProponer(argumento({ titulo: '', objecion: '', respuesta: '', argumento_fuentes: [] }), todas), false);
  assert.equal(sePuedeProponer(argumento({ titulo: '', objecion: '', respuesta: '' }), todas), true); // tiene una fuente
});

test('se descarta lo que nombra una norma o un fallo ajeno al argumento', () => {
  const ajeno = (t: string) =>
    servidor.nombraAlgoAjeno(
      t,
      'Objeción: el monto es discrecional (Ley 962, art. 40). Respuesta: el art. 45 obliga a ponderar criterios. Fuente: Superior Tribunal, «Actora c/ Municipalidad», expte. 10/2022. Ley provincial N.º 1.015, arts. 99 y 110 inc. d.',
      'Hechos: multa de 8.000.000 de pesos «en atención a la gravedad de la falta». Dieron 10 días. El 20 de mayo hubo audiencia.',
    );
  for (const bien of [
    'La multa no explica cómo se fijó el monto',
    'El artículo 45 de la Ley N.º 962 obliga a ponderar criterios, y «gravedad de la falta» no los aplica.',
    'La Ley 1015, arts. 99 y 110, exige motivar la multa de 8000000 de pesos.',
    'Según «Actora c/ Municipalidad», hay que motivar. Se informaron 10 días.',
    'El Superior Tribunal exige motivar.',
  ]) assert.equal(ajeno(bien), false, bien);
  for (const mal of [
    'La Ley 24.240 protege al consumidor.',
    'Lo exige el art. 46.',
    // El 20 y el 10 están en los hechos, pero no como artículos de este argumento.
    'Lo exige el art. 20.',
    'Lo exigen los arts. 45 y 20.',
    'Así lo dijo «Otra c/ Provincia».',
    'Así lo resolvió Otra c/ Provincia.',
    'La Constitución provincial lo garantiza.',
    'La multa fue de 9.000.000 de pesos.',
    'La Corte Suprema lo sostuvo.',
  ]) assert.equal(ajeno(mal), true, mal);
});

test('los argumentos sin título y los fallos del mismo expediente se distinguen', () => {
  assert.equal(nombreDeArgumento(argumento(), 1), 'Es nula');
  assert.equal(nombreDeArgumento(argumento({ titulo: ' ' }), 2), 'Argumento 2 (sin título). Contesta: «Hubo abandono»');
  assert.equal(nombreDeArgumento(argumento({ titulo: '', objecion: '' }), 3), 'Argumento 3 (sin título)');
  const fallo = (fecha: string | null) => nombreConFecha(fuente('f', { titulo: 'Actora c/ Provincia', fecha }));
  assert.equal(fallo('2021-12-14'), 'Actora c/ Provincia (14/12/2021)');
  assert.equal(fallo(null), 'Actora c/ Provincia');
  assert.equal(nombreConFecha(fuente('n', { clase: 'Normativa', titulo: 'Norma', fecha: '2021-12-14' })), 'Norma');
});

test('si la redacción se corta, se guardan los párrafos completos', () => {
  const entero = JSON.stringify({ titulo: 'Apelación', texto: 'Uno con "comillas".\n\n[[A1]] Dos.\nSigue.\n\nTres', faltantes: ['Domicilio'] });
  const hasta = (marca: string) => servidor.escritoParcial(entero.slice(0, entero.indexOf(marca) + marca.length));
  assert.deepEqual(hasta('Tr'), { titulo: 'Apelación', texto: 'Uno con "comillas".\n\n[[A1]] Dos.\nSigue.' });
  // Cortada en medio de un escape: no se rompe.
  assert.deepEqual(hasta('con \\'), { titulo: 'Apelación', texto: '' });
  assert.deepEqual(hasta('"Apel'), { titulo: '', texto: '' });
  assert.match(hasta('Domi').texto, /Tres$/);
  assert.deepEqual(servidor.escritoParcial(''), { titulo: '', texto: '' });
});

const FUENTES_DE_CITAS = [
  fuente('l1', { cita: 'Tierra del Fuego, Ley provincial N.º 0 — Ley de Ejemplo, art. 3', pagina: null }),
  fuente('l2', { cita: 'Tierra del Fuego, Ley provincial N.º 0 — Ley de Ejemplo, art. 38', pagina: 11 }),
  fuente('l3', { cita: 'Nacional, Decreto 1/00 — Reglamento de Ejemplo, art. 5 — Garantías', pagina: null }),
  fuente('c1', { cita: 'Tribunal de Ejemplo de Tierra del Fuego, «Actora c/ Provincia», expte. 1/20, 14/12/2021', pagina: 8 }),
  fuente('d1', { cita: 'Procuración del Tesoro de la Nación, Dictámenes 1:2 — Organismo de Ejemplo', pagina: null }),
];

test('la cita va entera la primera vez, corta después, y no rompe la oración', () => {
  const poner = (t: string, antes?: string[]) => servidor.resolverCitas(t, FUENTES_DE_CITAS, antes).texto;
  assert.equal(
    poner('Como exige [[=F2]], hay que fundar. El plazo corre [[F1]]. Según [[F2]], es breve.'),
    'Como exige la Ley provincial N.º 0 — Ley de Ejemplo, art. 38, hay que fundar. El plazo corre (Ley 0, art. 3). Según la Ley 0, art. 38, es breve.',
  );
  // Aunque la IA olvide el «=», después de «en» o «de» va sin paréntesis; y en una lista, todas igual.
  assert.equal(poner('Fundo el recurso en [[F1]], [[F2]] y [[F3]].', ['l1', 'l3']), 'Fundo el recurso en la Ley 0, art. 3, la Ley 0, art. 38 y el Decreto 1/00, art. 5.');
  assert.equal(poner('El art. 5 de [[=F3]] rige. ([[F1]])', ['l1', 'l3']), 'El art. 5 del Decreto 1/00, art. 5 rige. (Ley 0, art. 3)');
  assert.equal(poner('Así lo resolvió [[F4]]. Otra vez [[F4]].'), 'Así lo resolvió (Tribunal de Ejemplo de Tierra del Fuego, «Actora c/ Provincia», expte. 1/20, 14/12/2021, p. 8). Otra vez («Actora», 14/12/2021, p. 8).');
  assert.equal(poner('Hay dictamen [[F5]] y nada más [[F9]].', ['d1']), 'Hay dictamen (Dictámenes 1:2) y nada más [completar: cita].');
  assert.equal(servidor.sinNumeros('Falta el depósito (F2).', FUENTES_DE_CITAS), 'Falta el depósito (Ley 0, art. 38).');
});

test('la app reconoce las citas cortas y las de los escritos anteriores', () => {
  const ids = (t: string) => leerEscrito(t, FUENTES_DE_CITAS)[0].trozos.flatMap((x) => x.fuente?.id ?? []);
  assert.deepEqual(ids('Como exige la Ley 0, art. 38, y también (Ley 0, art. 3).'), ['l2', 'l1']);
  assert.deepEqual(ids('Antes iba (Tierra del Fuego, Ley provincial N.º 0 — Ley de Ejemplo, art. 38, p. 11).'), ['l2']);
  assert.deepEqual(ids('Es de («Actora», 14/12/2021, p. 8).'), ['c1']);
  assert.deepEqual(ids('La Ley 0, art. 380, no está.'), []);
});

test('avisa los argumentos que quedan afuera, el plazo vencido y por qué no se citó una fuente', () => {
  const s = seleccionInicial([plazo, monto, suelto], [fuente('f1')]);
  assert.deepEqual(argumentosAfuera(s, [plazo, monto, suelto]).map((a) => a.id), ['monto', 'suelto']);
  assert.deepEqual(argumentosAfuera(s, [plazo, argumento({ id: 'v', titulo: '', fundamento: '', respuesta: '' })]), []);

  const fechas = servidor.leerFechas([{ fecha: '2026-12-17', origen: '5 días.' }, { fecha: '2026-12-24', origen: '10 días, según la notificación.' }, { fecha: 'x', origen: 'x' }, null]);
  assert.equal(fechas.length, 2);
  assert.match(servidor.avisoDePlazo(fechas, '2026-12-27'), /^Confirmá: el plazo, porque el último calculado venció el 24\/12\/2026 \(10 días/);
  assert.equal(servidor.avisoDePlazo(fechas, '2026-12-24'), null);
  assert.equal(servidor.avisoDePlazo([], '2026-12-24'), null);

  const parrafos = [[{ papel: 'argumento' }]];
  assert.deepEqual(servidor.controlarArgumentos([{ ...plazo, contesta: false }], parrafos, [fuente('f1', { cita: FUENTES_DE_CITAS[3].cita })], [], new Map([['f1', 'Trata de otro tema.']])), [
    'Quedó afuera: «Actora», 14/12/2021, que cargaste en «Está en término». Trata de otro tema.',
  ]);
});
