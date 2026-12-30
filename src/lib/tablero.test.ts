import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import ts from 'typescript';

import { ESCRITOS } from './escritos/catalogo';
import { REGLAS } from './plazos';
import {
  agruparPorClase,
  armarEscrito,
  armarInforme,
  avanceDelTablero,
  huecosDelTablero,
  citaParaCopiar,
  enItems,
  errorDelTablero,
  estadoSeccion,
  SEGUNDOS_POR_PASO,
  tableroEnCurso,
  informeAHtml,
  LEYENDA_IA,
  MAXIMO_POR_CLASE,
  plazoDelProblema,
  proximoVencimiento,
  resumenCorto,
  rutaFicha,
  semaforo,
  SIN_FUENTE,
} from './tablero';
import type { FuenteProblema, Problema } from './tipos';

// Partes inventadas, por su rol.
function problema(extra: Partial<Problema> = {}): Problema {
  return {
    id: 'p1',
    consulta_id: 'c1',
    orden: 1,
    titulo: 'Daños por filtraciones desde la terraza',
    hechos: 'El propietario de la unidad de abajo reclama por filtraciones desde la terraza común.',
    pretension: 'Que el consorcio repare la terraza y pague los daños.',
    camino: 'intimacion',
    por_que_camino: 'Conviene intimar antes de demandar.',
    urgencia: 'media',
    plazos: null,
    documentos: 'Fotos de los daños\nPóliza del consorcio',
    preguntas: '¿Reclamó por escrito? ¿La terraza es de uso exclusivo?',
    materia: 'Civil',
    contraparte: 'el consorcio',
    estado: 'propuesto',
    caso_id: null,
    fuentes: [],
    fuentes_huecos: null,
    fuentes_estado: null,
    fuentes_error: null,
    fuentes_iniciado_at: null,
    fuentes_at: null,
    tablero_estado: 'listo',
    tablero_error: null,
    tablero_iniciado_at: null,
    tablero_at: null,
    contraargumentos: [{ argumento: 'La terraza es de uso exclusivo.', respuesta: 'El reglamento la define como común.' }],
    estrategia: ['Pedir el reglamento', 'Enviar carta documento'],
    riesgos: ['Que el daño venga de una cañería propia'],
    plazo_sugerido: null,
    escrito_sugerido: null,
    tablero_huecos: 'Sin fuente encontrada: jurisprudencia del STJ sobre filtraciones.',
    ...extra,
  };
}

let n = 0;
function fuente(extra: Partial<FuenteProblema> = {}): FuenteProblema {
  n++;
  return {
    id: `f${n}`,
    problema_id: 'p1',
    clase: 'Normativa',
    origen: 'ccyc',
    fuente_tipo: 'ccyc',
    fuente_id: String(2000 + n),
    norma_id: null,
    clave: `k${n}`,
    pasaje: null,
    pagina: null,
    titulo: `CCyC, art. ${2000 + n}`,
    cita: `Código Civil y Comercial de la Nación, art. ${2000 + n}`,
    organo: null,
    fecha: null,
    url: 'https://servicios.infoleg.gob.ar/x',
    enlace_publico: true,
    regla: null,
    texto: 'Texto del artículo.',
    ccyc_articulo: null,
    jerarquia: null,
    por_que: 'Define las partes comunes.',
    posicion: 'a_favor',
    fuerza: 'vinculante',
    orden: n,
    decision: null,
    ...extra,
  };
}

test('agrupa por clase, ordena fallos por fecha y oculta descartadas', () => {
  const fs = [
    fuente({ clase: 'Fallos', origen: 'web', fuente_id: null, fuente_tipo: null, fecha: '2019-05-01' }),
    fuente({ clase: 'Fallos', origen: 'web', fuente_id: null, fuente_tipo: null, fecha: '2024-02-10' }),
    fuente({ clase: 'Fallos', origen: 'web', fuente_id: null, fuente_tipo: null, fecha: null }),
    fuente({ clase: 'Normativa', decision: 'descartada' }),
    fuente({ clase: 'Normativa', jerarquia: 3 }),
    fuente({ clase: 'Normativa', jerarquia: 1 }),
  ];
  const g = agruparPorClase(fs);
  assert.deepEqual(
    g.Fallos.visibles.map((f) => f.fecha),
    ['2024-02-10', '2019-05-01', null],
  );
  assert.deepEqual(
    g.Normativa.visibles.map((f) => f.jerarquia),
    [1, 3],
  );
  assert.equal(g.Normativa.descartadas.length, 1);
  assert.equal(g.Doctrina.visibles.length, 0);
});

test('nunca muestra una fuente sin enlace ni registro', () => {
  const g = agruparPorClase([fuente({ url: null, fuente_id: null })]);
  assert.equal(g.Normativa.visibles.length, 0);
});

test('la Normativa muestra hasta 20: las 12 que elige el servidor y las 8 que suma la estrategia', () => {
  const g = agruparPorClase(Array.from({ length: 22 }, (_, i) => fuente({ titulo: `Art. ${i}` })));
  assert.equal(g.Normativa.visibles.length, 20);
  const servidor = readFileSync('supabase/functions/analizar-consulta/index.ts', 'utf8');
  const lista = /const MAXIMO_POR_CLASE[^=]*= \{ ([^}]*) \}/.exec(servidor)?.[1];
  const citadas = Number(/const MAXIMO_CITADAS = (\d+)/.exec(servidor)?.[1]);
  const elegidas = { ...MAXIMO_POR_CLASE, Normativa: MAXIMO_POR_CLASE.Normativa - citadas };
  assert.equal(lista, Object.entries(elegidas).map(([c, n]) => `${c}: ${n}`).join(', '));
});

test('recorta a 5 por clase pero no pierde las aceptadas', () => {
  const fs = Array.from({ length: 7 }, (_, i) =>
    fuente({ clase: 'Doctrina', titulo: `Obra ${i}`, decision: i === 6 ? 'aceptada' : null }),
  );
  const g = agruparPorClase(fs);
  assert.equal(g.Doctrina.visibles.length, 5);
  assert.equal(g.Doctrina.visibles[0].titulo, 'Obra 6');
});

test('estado de cada sección según la etapa del armado', () => {
  const ahora = Date.parse('2026-12-20T12:00:00Z');
  const enWeb = { tablero_estado: 'web' as const, tablero_error: null, tablero_iniciado_at: '2026-12-20T11:58:00Z' };
  assert.deepEqual(estadoSeccion(enWeb, 'hechos', ahora), { tipo: 'lista' });
  assert.deepEqual(estadoSeccion(enWeb, 'voces', ahora), { tipo: 'lista' });
  assert.deepEqual(estadoSeccion(enWeb, 'Fallos', ahora), { tipo: 'cargando', mensaje: 'Buscando fallos en la base propia…' });
  const enVoces = { ...enWeb, tablero_estado: 'voces' as const };
  assert.equal(estadoSeccion(enVoces, 'voces', ahora).tipo, 'cargando');
  const trabado = { ...enWeb, tablero_iniciado_at: '2026-12-20T11:00:00Z' };
  assert.equal(estadoSeccion(trabado, 'Fallos', ahora).tipo, 'error');
  assert.equal(estadoSeccion({ ...enWeb, tablero_estado: null }, 'Fallos', ahora).tipo, 'pendiente');
});

test('las fuentes de la Biblioteca se ven mientras sigue la búsqueda web', () => {
  const ahora = Date.parse('2026-12-20T12:00:00Z');
  const enWeb = { tablero_estado: 'web' as const, tablero_error: null, tablero_iniciado_at: '2026-12-20T11:59:30Z' };
  assert.equal(estadoSeccion(enWeb, 'Normativa', ahora, true).tipo, 'lista');
  assert.equal(estadoSeccion(enWeb, 'Fallos', ahora, false).tipo, 'cargando');
  // Al rearmar, lo anterior no se da por bueno hasta que se vuelve a elegir.
  assert.equal(estadoSeccion({ ...enWeb, tablero_estado: 'voces' }, 'Normativa', ahora, true).tipo, 'cargando');
});

test('el avance dice en qué paso va, cuánto falta y avisa si se demora', () => {
  const ahora = Date.parse('2026-12-20T12:00:00Z');
  const hace = (seg: number) => new Date(ahora - seg * 1000).toISOString();
  const voces = avanceDelTablero({ tablero_estado: 'voces', tablero_iniciado_at: hace(0) }, ahora);
  assert.equal(voces?.paso, 1);
  assert.equal(voces?.fraccion, 0);
  assert.match(voces?.falta ?? '', /minuto y medio/);
  const estrategia = avanceDelTablero({ tablero_estado: 'estrategia', tablero_iniciado_at: hace(5) }, ahora);
  assert.equal(estrategia?.paso, 4);
  assert.match(estrategia?.falta ?? '', /menos de un minuto/);
  const demorado = avanceDelTablero({ tablero_estado: 'estrategia', tablero_iniciado_at: hace(100) }, ahora);
  assert.match(demorado?.falta ?? '', /sigue en marcha/);
  assert.ok((demorado?.fraccion ?? 1) < 1);
  assert.equal(avanceDelTablero({ tablero_estado: 'listo', tablero_iniciado_at: hace(5) }, ahora), null);
  assert.equal(avanceDelTablero({ tablero_estado: 'web', tablero_iniciado_at: hace(450) }, ahora), null);
});

test('un armado cortado muestra el error y conserva lo que ya se encontró', () => {
  const ahora = Date.parse('2026-12-20T12:00:00Z');
  const enCurso = { tablero_estado: 'web' as const, tablero_error: null, tablero_iniciado_at: '2026-12-20T11:58:00Z' };
  assert.equal(errorDelTablero(enCurso, ahora), null);
  assert.equal(tableroEnCurso(enCurso, ahora), true);
  // Supabase corta a los 400 segundos sin avisar: pasados los 420, se da por cortado.
  const cortado = { ...enCurso, tablero_iniciado_at: '2026-12-20T11:52:50Z' };
  assert.match(errorDelTablero(cortado, ahora) ?? '', /se cortó/);
  assert.equal(tableroEnCurso(cortado, ahora), false);
  assert.equal(estadoSeccion(cortado, 'Fallos', ahora).tipo, 'error');
  assert.equal(estadoSeccion(cortado, 'Fallos', ahora, true).tipo, 'lista');
  const conError = { ...enCurso, tablero_estado: 'error' as const, tablero_error: 'Sin saldo.' };
  assert.equal(errorDelTablero(conError, ahora), 'Sin saldo.');
  // Con las fuentes guardadas, se ven mientras se arma la estrategia.
  const enEstrategia = { ...enCurso, tablero_estado: 'estrategia' as const };
  assert.equal(estadoSeccion(enEstrategia, 'Normativa', ahora).tipo, 'lista');
  assert.equal(estadoSeccion(enEstrategia, 'estrategia', ahora).tipo, 'cargando');
});

test('el servidor y la app dan por cortado un paso con el mismo límite', () => {
  const servidor = readFileSync('supabase/functions/analizar-consulta/index.ts', 'utf8');
  assert.equal(Number(/const SEGUNDOS_POR_PASO = (\d+);/.exec(servidor)?.[1]), SEGUNDOS_POR_PASO);
});

test('calcula el plazo con el motor y muestra la norma', () => {
  const p = problema({ plazo_sugerido: { regla_id: 'civ-traslado', notificacion: '2026-03-02', motivo: 'Hay un traslado.' } });
  const pl = plazoDelProblema(p);
  assert.ok(pl?.resultado);
  assert.equal(pl.regla.id, 'civ-traslado');
  assert.match(pl.regla.fuente.norma, /Ley 147/);
  // Sin fecha de notificación: regla sí, vencimiento no.
  const sinFecha = plazoDelProblema(problema({ plazo_sugerido: { regla_id: 'civ-traslado', notificacion: null, motivo: null } }));
  assert.equal(sinFecha?.resultado, null);
  // Regla desconocida: nada.
  assert.equal(plazoDelProblema(problema({ plazo_sugerido: { regla_id: 'inventada', notificacion: null, motivo: null } })), null);
});

test('próximo vencimiento y semáforo', () => {
  const p1 = problema({ id: 'a', plazo_sugerido: { regla_id: 'civ-traslado', notificacion: '2026-03-02', motivo: null } });
  const p2 = problema({ id: 'b', plazo_sugerido: { regla_id: 'ca-demanda', notificacion: '2026-03-02', motivo: null } });
  const v = proximoVencimiento([p2, p1], '2026-03-01');
  assert.equal(v?.problemaId, 'a');
  assert.equal(semaforo([p1], '2026-03-01'), 'amarillo'); // vence en 8 días
  assert.equal(semaforo([p1], '2026-03-05'), 'rojo'); // vence en 4 días
  assert.equal(semaforo([problema({ urgencia: 'baja' })], '2026-03-01'), 'verde');
  assert.equal(semaforo([problema({ urgencia: 'alta', estado: 'descartado' }), problema({ urgencia: 'baja' })], '2026-03-01'), 'verde');
});

test('cita para copiar con enlace o con «Sin enlace público»', () => {
  assert.equal(
    citaParaCopiar({ cita: 'STJ, «Actora c/ Demandada s/ daños»', fecha: '2023-04-05', url: 'https://ejemplo.gob.ar/f', enlace_publico: true }),
    'STJ, «Actora c/ Demandada s/ daños», 05/04/2023. Disponible en: https://ejemplo.gob.ar/f',
  );
  assert.equal(
    citaParaCopiar({ cita: 'Dictamen PTN 100:200.', fecha: null, url: null, enlace_publico: false }),
    'Dictamen PTN 100:200. Sin enlace público.',
  );
});

test('ruta de la ficha según el origen', () => {
  assert.equal(rutaFicha({ origen: 'ccyc', fuente_tipo: 'ccyc', fuente_id: '2040' }), '/biblioteca/ccyc/2040');
  assert.equal(
    rutaFicha({ origen: 'biblioteca', fuente_tipo: 'articulo', fuente_id: 'ley-141-a59', norma_id: 'ley-141' }),
    '/biblioteca/norma/ley-141',
  );
  assert.equal(rutaFicha({ origen: 'biblioteca', fuente_tipo: 'referencia', fuente_id: '42' }), '/biblioteca/referencia/42');
  assert.equal(rutaFicha({ origen: 'biblioteca', fuente_tipo: 'norma', fuente_id: 'ley-141' }), '/biblioteca/norma/ley-141');
  assert.equal(rutaFicha({ origen: 'biblioteca', fuente_tipo: 'fallo', fuente_id: 'mza-sc1' }), '/biblioteca/fallos/mza-sc1');
  assert.equal(rutaFicha({ origen: 'biblioteca', fuente_tipo: 'fallo', fuente_id: 'juris-1' }), null);
  assert.equal(rutaFicha({ origen: 'web', fuente_tipo: null, fuente_id: null }), null);
});

test('resumen en tres líneas e ítems', () => {
  assert.deepEqual(resumenCorto('Uno. Dos. Tres. Cuatro.'), ['Uno.', 'Dos.', 'Tres.']);
  assert.deepEqual(enItems('¿Reclamó por escrito? ¿La terraza es de uso exclusivo?'), [
    '¿Reclamó por escrito?',
    '¿La terraza es de uso exclusivo?',
  ]);
  assert.deepEqual(enItems('- a\n- b'), ['a', 'b']);
});

test('el informe trae todas las secciones, la leyenda y «sin fuente encontrada»', () => {
  const fs = [fuente({ clase: 'Normativa' })];
  const texto = armarInforme({
    consulta: { titulo: 'Filtraciones', fecha: '2026-12-20', analisis_resumen: 'Resumen corto.' },
    problemas: [problema()],
    fuentes: fs,
    voces: { p1: ['Propiedad horizontal'] },
    hoy: '2026-12-20',
  });
  assert.ok(texto.startsWith('# Informe de análisis: Filtraciones'));
  assert.ok(texto.includes(LEYENDA_IA));
  assert.ok(texto.includes('### Normativa'));
  assert.ok(texto.includes('Disponible en: https://servicios.infoleg.gob.ar/x'));
  assert.ok(texto.includes(`### Fallos\n\n${SIN_FUENTE}`));
  assert.ok(texto.includes('Voces: Propiedad horizontal'));
  const html = informeAHtml(texto, 'Informe');
  assert.match(html, /<h1>Informe de análisis: Filtraciones<\/h1>/);
  assert.match(html, /<a href="https:\/\/servicios\.infoleg\.gob\.ar\/x">/);
  assert.ok(!html.includes('<script'));
});

test('en el informe, un contraargumento ya llevado a los argumentos no se repite', () => {
  const p = problema({ contraargumentos: [{ argumento: 'Falta reclamo previo.', respuesta: 'Hubo tres.' }, { argumento: 'Es menor.', respuesta: 'No lo es.' }] });
  const texto = armarInforme({
    consulta: { titulo: 'Filtraciones', fecha: '2026-12-20', analisis_resumen: null },
    problemas: [p],
    fuentes: [],
    voces: {},
    argumentos: [
      { id: 'a', problema_id: p.id, orden: 1, sugeridos: [], titulo: 'Responde el consorcio', fundamento: '', objecion: 'Falta reclamo previo.', respuesta: 'Hubo tres.', argumento_fuentes: [] },
      { id: 'b', problema_id: 'otro', orden: 1, sugeridos: [], titulo: 'De otro problema', fundamento: '', objecion: '', respuesta: '', argumento_fuentes: [] },
    ],
    hoy: '2026-12-20',
  });
  assert.ok(texto.includes('### Argumentos\n\n1. Responde el consorcio'));
  assert.ok(!texto.includes('De otro problema'));
  assert.equal(texto.split('Falta reclamo previo.').length, 2);
  assert.ok(texto.includes('- Es menor. Respuesta: No lo es.'));
});

test('el escrito vuelca hechos y citas, y marca lo que falta', () => {
  const e = ESCRITOS.find((x) => x.id === 'carta-documento-intimacion')!;
  const t = armarEscrito(e, problema(), [fuente(), fuente({ posicion: 'en_contra' })], '2026-12-20');
  assert.ok(t.includes('20/12/2026'));
  assert.ok(t.includes('filtraciones desde la terraza común'));
  assert.ok(t.includes('Define las partes comunes. (Código Civil'));
  assert.equal((t.match(/Disponible en/g) ?? []).length, 1); // la que juega en contra no va
  assert.ok(t.includes('[plazo]'));
  const sinFuentes = armarEscrito(e, problema(), [], '2026-12-20');
  assert.ok(sinFuentes.includes('Sin fuente encontrada'));
});

test('el servidor conoce las mismas reglas de plazos y escritos que la app', () => {
  const fn = readFileSync(new URL('../../supabase/functions/analizar-consulta/index.ts', import.meta.url), 'utf8');
  const bloque = (nombre: string) => {
    const desde = fn.indexOf(`const ${nombre}`);
    const hasta = fn.indexOf('};', desde);
    return [...fn.slice(desde, hasta).matchAll(/^\s*'?([a-z0-9-]+)'?:/gm)].map((m) => m[1]).sort();
  };
  assert.deepEqual(bloque('REGLAS_PLAZO'), REGLAS.map((r) => r.id).sort());
  assert.deepEqual(bloque('ESCRITOS_IDS'), ESCRITOS.map((e) => e.id).sort());
});

test('los huecos se separan de a uno', () => {
  assert.deepEqual(huecosDelTablero({ tablero_huecos: 'Sin fuente encontrada: estatuto provincial (art. 5). Sin fuente encontrada: salarios caídos.\nSin fuente encontrada en: Fallos.' }), [
    'Sin fuente encontrada: estatuto provincial (art. 5).',
    'Sin fuente encontrada: salarios caídos.',
    'Sin fuente encontrada en: Fallos.',
  ]);
  assert.deepEqual(huecosDelTablero({ tablero_huecos: null }), []);
});

/** Una función del servidor, para probarla acá; `con` son las otras funciones que usa. */
function funcionDelServidor(nombre: string, con: string[] = []) {
  const fn = readFileSync(new URL('../../supabase/functions/analizar-consulta/index.ts', import.meta.url), 'utf8');
  const codigo = [nombre, ...con].map((x) => {
    const desde = fn.search(new RegExp(`^function ${x}[<(]`, 'm'));
    assert.ok(desde > 0, x);
    return fn.slice(desde, fn.indexOf('\n}\n', desde) + 2);
  });
  const js = ts.transpile(codigo.join('\n'), { target: ts.ScriptTarget.ES2022 });
  return new Function(`${js}; return ${nombre};`)();
}

test('los lugares que dejan libres los fallos locales los toman los de otras provincias', () => {
  const repartir = funcionDelServidor('repartirFallos', ['juntarFallos', 'pesoDeOrientador']);
  const lugares = { total: 15, nacion: 4, otras: 3, otrasSiSobra: 8 };
  const serie = (letra: string, n: number) => Array.from({ length: n }, (_, i) => ({ fallo_id: `${letra}${i + 1}`, pagina: 1 }));
  const cuenta = (filas: { fallo_id: string }[], letra: string) => new Set(filas.filter((f) => f.fallo_id.startsWith(letra)).map((f) => f.fallo_id)).size;
  // Sin fallos locales del tema, entran hasta ocho de otras provincias.
  const pocos = repartir([], { local: [serie('l', 1)], nacion: [serie('n', 9)], otra: [serie('o', 12)] }, lugares);
  assert.deepEqual(['l', 'n', 'o'].map((x) => cuenta(pocos, x)), [1, 4, 8]);
  // Con locales de sobra, todo sigue como antes: el total no crece.
  const muchos = repartir([], { local: [serie('l', 20)], nacion: [serie('n', 9)], otra: [serie('o', 12)] }, lugares);
  assert.deepEqual(['l', 'n', 'o'].map((x) => cuenta(muchos, x)), [8, 4, 3]);
  // La búsqueda con los hechos del caso, que va última, vale doble.
  const [a, b, h] = ['a', 'b', 'h'].map((fallo_id) => ({ fallo_id, pagina: 1 }));
  assert.equal(repartir([], { local: [], nacion: [], otra: [[a], [b], [h]] }, lugares)[0].fallo_id, 'h');
  // Los tres primeros van con sus dos páginas; los que entran por lugar libre, con una.
  const dobles = serie('o', 5).flatMap((f) => [f, { ...f, pagina: 2 }]);
  assert.equal(repartir([], { local: [], nacion: [], otra: [dobles] }, lugares).length, 3 * 2 + 2);
});

test('entre los de otras provincias pesan el tribunal superior y la fecha, sin tapar al más parecido', () => {
  const repartir = funcionDelServidor('repartirFallos', ['juntarFallos', 'pesoDeOrientador']);
  const lugares = { total: 15, nacion: 4, otras: 3, otrasSiSobra: 8 };
  const f = (fallo_id: string, tribunal: string, fecha: string) => ({ fallo_id, pagina: 1, tribunal, fecha });
  const camara = f('camara', 'Primera Cámara del Trabajo de Mendoza', '2014-05-02');
  const corte = f('corte', 'Suprema Corte de Justicia de Mendoza', `${new Date().getFullYear()}-01-02`);
  const orden = (otra: object[][]) => repartir([], { local: [], nacion: [], otra }, lugares).map((x: { fallo_id: string }) => x.fallo_id);
  // Uno detrás del otro, gana el de la Corte.
  assert.deepEqual(orden([[camara, corte]]), ['corte', 'camara']);
  // Si el de la cámara es mucho más parecido, sigue primero.
  const relleno = [1, 2, 3].map((n) => f(`r${n}`, 'Cámara', '2010-01-01'));
  assert.equal(orden([[camara, ...relleno, corte]])[0], 'camara');
});

test('los fallos de todas las cuestiones se juntan sin perder los que ya estaban', () => {
  const juntar = funcionDelServidor('juntarFallos');
  const f = (fallo_id: string, pagina = 1) => ({ fallo_id, pagina });
  const ids = (filas: { fallo_id: string }[]) => filas.map((x) => x.fallo_id);
  // «c» está segundo en dos búsquedas: pasa a los que aparecen primeros en una sola.
  assert.deepEqual(ids(juntar([], [[f('a'), f('c')], [f('b'), f('c')]], 3)), ['c', 'a', 'b']);
  // El fallo previo entra una sola vez, primero y aunque la búsqueda no lo traiga.
  assert.deepEqual(ids(juntar([f('x')], [[f('a'), f('b')]], 2)), ['x', 'a']);
  assert.deepEqual(ids(juntar([f('a')], [[f('a'), f('b')]], 5)), ['a', 'b']);
  // Se conservan las dos páginas de un mismo fallo.
  assert.deepEqual(juntar([], [[f('a', 3), f('a', 7)]], 5), [f('a', 3), f('a', 7)]);
  assert.deepEqual(juntar([], [[]], 5), []);
});

test('la IA busca fallos por cuestión y no escribe fechas relativas', () => {
  const fn = readFileSync(new URL('../../supabase/functions/analizar-consulta/index.ts', import.meta.url), 'utf8');
  assert.match(fn, /required: \['voces', 'ccyc', 'busqueda', 'cuestiones', 'regimenes'\]/);
  assert.match(fn, /En ningún campo escribas «hoy»/);
  assert.match(fn, /un paso para pedirla, con el escrito "pedido-suspension"/);
});

test('el tablero se arma con Haiku y con Sonnet solo si se pide', () => {
  const fn = readFileSync(new URL('../../supabase/functions/analizar-consulta/index.ts', import.meta.url), 'utf8');
  assert.match(fn, /MODELOS_TABLERO = \{ haiku: 'claude-haiku-5-5', sonnet: 'claude-sonnet-5-6' \}/);
  assert.match(fn, /esModeloTablero\(datos\.modelo\) \? datos\.modelo : 'haiku'/);
  // Ningún paso del tablero usa el modelo general.
  const tablero = fn.slice(fn.indexOf('async function pasoVoces'), fn.indexOf('const INSTRUCCIONES_REPARTO'));
  assert.doesNotMatch(tablero, /\bMODELO\b/);
  assert.equal(tablero.match(/\.\.\.conModelo\(ctx\.modelo\)/g)?.length, 2);
});

test('de la guía se leen solo las normas del régimen que toca el problema', () => {
  const fn = readFileSync(new URL('../../supabase/functions/analizar-consulta/index.ts', import.meta.url), 'utf8');
  const desde = fn.indexOf('const REGIMENES');
  const codigo = fn.slice(desde, fn.indexOf('\n}\n', fn.indexOf('function esAjena')) + 2);
  const esAjena = new Function(`${ts.transpile(codigo, { target: ts.ScriptTarget.ES2022 })}; return esAjena;`)();
  assert.equal(esAjena('ley-tdf-1015', ['contrataciones']), false);
  assert.equal(esAjena('com-tdf-opc-1-22', ['consumo']), true);
  assert.equal(esAjena('cct-tdf-general', ['empleo_publico', 'contrataciones']), false);
  assert.equal(esAjena('ley-tdf-962', ['otro']), true);
  // Procedimiento, proceso y Constitución, siempre. Sin regímenes, todo.
  for (const id of ['ley-tdf-141', 'ley-tdf-133', 'cp-tdf']) assert.equal(esAjena(id, ['otro']), false);
  assert.equal(esAjena('ley-tdf-1015', []), false);
  assert.equal(esAjena('ley-tdf-1015', undefined), false);
});

test('los números internos de las listas no llegan al abogado', () => {
  const limpiar = funcionDelServidor('sinReferencias');
  assert.deepEqual(limpiar([{ a: 'El fallo (F16) y la norma (N2, N3).', vence: true }]), [{ a: 'El fallo y la norma.', vence: true }]);
  assert.equal(limpiar('Según R2, no hubo cédula.'), 'Según lo que respondiste, no hubo cédula.');
});

test('el pasaje que se guarda es siempre texto real de la fuente', () => {
  const literal = funcionDelServidor('pasajeLiteral', ['pasajeEstaEn', 'plegar']);
  const texto = 'Artículo 9. Los plazos son obligatorios. Los recursos no suspenden la ejecución del acto, salvo que una norma expresa disponga lo contrario. La autoridad puede suspenderlo.';
  assert.equal(literal('Los plazos son  obligatorios.', [null, texto]), 'Los plazos son obligatorios.');
  // Copiado con un cambio: vuelve la oración real y entera, con su salvedad.
  assert.equal(
    literal('los recursos no suspenden la ejecución del acto salvo que… disponga otra cosa', [texto]),
    'Los recursos no suspenden la ejecución del acto, salvo que una norma expresa disponga lo contrario',
  );
  // Inventado o demasiado corto: sin pasaje.
  assert.equal(literal('Los recursos siempre suspenden los efectos de cualquier acto administrativo recurrido', [texto]), null);
  assert.equal(literal('', [texto]), null);
});

test('un plazo de la Administración no marca ningún paso como el que vence', () => {
  const fn = readFileSync(new URL('../../supabase/functions/analizar-consulta/index.ts', import.meta.url), 'utf8');
  const lista = /PLAZOS_DE_LA_ADMINISTRACION = new Set\(\[(.*?)\]\)/.exec(fn)![1];
  assert.deepEqual([...lista.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort(), REGLAS.filter((r) => r.obligado).map((r) => r.id).sort());
});

test('el informe separa lo averiguado de lo que sigue pendiente', () => {
  const texto = armarInforme({
    consulta: { titulo: 'Filtraciones', fecha: '2026-12-20', analisis_resumen: null },
    problemas: [problema()],
    fuentes: [],
    voces: {},
    respuestas: [
      { id: 'r1', problema_id: 'p1', pregunta: '¿Reclamó por escrito?', respuesta: 'Sí, por mail.', origen: 'cliente', sin_dato: false, pasaje: null, ubicacion: null, duda: null, usada_el: null },
    ],
    hoy: '2026-12-20',
  });
  assert.ok(texto.includes('### Datos averiguados\n\n- ¿Reclamó por escrito? Sí, por mail. (Cliente)'));
  assert.ok(texto.includes('### Preguntas pendientes al cliente\n\n- ¿La terraza es de uso exclusivo?'));
});

test('cada cambio queda atado a una respuesta nueva', () => {
  const cambios = funcionDelServidor('cambiosPorRespuestas', ['sinReferencias']);
  const respuestas = [
    { id: 'a', pregunta: '¿Qué día fue?', respuesta: 'El lunes.', origen: 'cliente', sin_dato: false },
    { id: 'b', pregunta: '¿Hay garantía?', respuesta: 'Sí.', origen: 'documento', sin_dato: false },
  ];
  assert.deepEqual(
    cambios(
      [
        { ref: 'R2', cambio: ' Hay que constituirla antes. ' },
        { ref: 'R1', cambio: 'Ya estaba usada.' },
        { ref: 'R9', cambio: 'No existe.' },
        { ref: 'otra', cambio: 'Sin número.' },
      ],
      respuestas,
      new Set(['b']),
    ),
    [{ pregunta: '¿Hay garantía?', respuesta: 'Sí.', origen: 'documento', cambio: 'Hay que constituirla antes.' }],
  );
});

test('el minuto del pasaje se estima dentro de un tramo largo', () => {
  const minuto = funcionDelServidor('minutoDe', ['plegar']);
  const segmentos = [
    { inicio: 0, fin: 60, texto: 'Hola, cómo le va.' },
    { inicio: 60, fin: 180, texto: `${'a'.repeat(49)} La firmó el ministro. ${'b'.repeat(28)}` },
  ];
  assert.equal(minuto('la firmó  el ministro.', segmentos), 'min 2:00');
  assert.equal(minuto('no se dijo nunca', segmentos), null);
});

test('la opción elegida pasa al análisis nuevo aunque el paso cambie de nombre', () => {
  const elegidas = funcionDelServidor('opcionesElegidas');
  const llevar = funcionDelServidor('llevarDecisiones');
  const opcion = (titulo: string, escrito: string | null) => ({ titulo, escrito });
  const vieja = [
    { paso: 'Elegir hoy entre apelar o pagar', opciones: [opcion('Apelar con depósito', 'apelacion-sancion'), opcion('Pagar el 50 %', 'nota')] },
    { paso: 'Reunir los correos', opciones: [] },
  ];
  const pasar = (titulo: string, opciones: ReturnType<typeof opcion>[]) => {
    const d = { [vieja[0].paso]: titulo };
    return llevar(elegidas(vieja, d), d, [{ paso: 'Elegir entre apelar o pagar', opciones }]);
  };
  // Mismo escrito, otro título: el caso real de la multa.
  assert.deepEqual(pasar('Apelar con depósito', [opcion('Apelar la multa', 'apelacion-sancion'), opcion('Pagar el 50 %', 'nota')]), { 'Elegir entre apelar o pagar': 'Apelar la multa' });
  // Mismo título.
  assert.deepEqual(pasar('Pagar el 50 %', [opcion('Apelar la multa', 'apelacion-sancion'), opcion('Pagar el 50 %', 'nota')]), { 'Elegir entre apelar o pagar': 'Pagar el 50 %' });
  // Con dudas no se marca nada: una nota puede ser otra cosa y dos apelaciones no son la misma.
  assert.deepEqual(Object.keys(pasar('Pagar el 50 %', [opcion('Pedir vista', 'nota')])), [vieja[0].paso]);
  assert.deepEqual(Object.keys(pasar('Apelar con depósito', [opcion('Apelar todo', 'apelacion-sancion'), opcion('Apelar el monto', 'apelacion-sancion')])), [vieja[0].paso]);
  // Si el abogado cambió la elección mientras corría el análisis, no se pisa.
  const otra = { [vieja[0].paso]: 'Pagar el 50 %' };
  assert.deepEqual(llevar(elegidas(vieja, { [vieja[0].paso]: 'Apelar con depósito' }), otra, [{ paso: 'Nuevo', opciones: [opcion('Apelar con depósito', 'apelacion-sancion')] }]), otra);
  // Tableros viejos: pasos como texto, sin opciones.
  assert.deepEqual(elegidas(['Presentar el recurso'], {}), []);
  assert.deepEqual(elegidas(null, {}), []);
});

const leer = (ruta: string) => readFileSync(new URL(`../../${ruta}`, import.meta.url), 'utf8');

test('los problemas de la consulta se separan con Haiku, y con el otro modelo solo si se niega', () => {
  const fn = leer('supabase/functions/analizar-consulta/index.ts');
  const analizar = fn.slice(fn.indexOf('async function analizar('), fn.indexOf('// --- Búsqueda de fuentes'));
  assert.match(fn, /MODELO_PROBLEMAS = MODELOS_TABLERO\.haiku/);
  assert.match(analizar, /await pedir\(MODELO_PROBLEMAS\);\s*if \(respuesta\?\.stop_reason === 'refusal'\)/);
  assert.equal(analizar.match(/pedir\(MODELO\)/g)?.length, 1);
});

test('hay un solo camino: un botón para analizar, uno para preparar y ninguna entrada aparte', () => {
  const pantalla = leer('src/app/(app)/clientes/[clienteId]/consultas/[consultaId]/index.tsx');
  assert.equal(pantalla.match(/titulo: 'Analizar el caso'/g)?.length, 1);
  assert.equal(pantalla.match(/titulo: `Preparar: /g)?.length, 1);
  assert.doesNotMatch(pantalla, /[Pp]rofundo|Sonnet'|con Haiku/);
  for (const vieja of ['redactar', 'tablero']) {
    assert.match(leer(`src/app/(app)/clientes/[clienteId]/consultas/[consultaId]/${vieja}.tsx`), /<Redirect /);
  }
});
