// Libros enteros, con partes, números y direcciones inventados.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strToU8, unzipSync, zipSync, strFromU8 } from 'fflate';

import { planillaModelo } from './columnas';
import { NADA_RESUELTO } from './causas';
import { partirHistorial } from './contenido';
import { elegirDestino, NADA_RESUELTO_HISTORIAL, reconocerHistorial, tipoDeMovimiento, unirConCausas, type ResueltoHistorial } from './historial';
import { afueraDe, clasesDe, reconocerCausas, revisarLibro, type Clase, type Libro, type YaTodo } from './libro';
import { escribirXlsx, leerPlanilla, type Hoja } from './planilla';

const HOY = '2026-12-31';
const KAYEN = 'https://kayen.justierradelfuego.gov.ar/expediente/';
const VACIO: YaTodo = { clientes: [], expedientes: [], casos: [], causas: [], movimientos: [], vencimientos: [] };
const causa = (id: string, numero: string | null, caratula: string, mas: Partial<YaTodo['causas'][number]> = {}) => ({ id, numero, caratula, jurisdiccion: 'tdf' as const, estado: 'activo' as const, enlace: null, ...mas });
const conCausas = (...causas: YaTodo['causas']): YaTodo => ({ ...VACIO, causas, expedientes: causas });
const hoja = (nombre: string, filas: string[][], enlaces: Record<string, string> = {}): Hoja => ({
  nombre,
  filas: filas.map((celdas, i) => {
    const e = Object.entries(enlaces).filter(([k]) => k.startsWith(`${i + 1}:`)).map(([k, v]) => [Number(k.split(':')[1]), v]);
    const s = celdas.flatMap((t, k) => (t.includes('\n') ? [[k, t]] : []));
    return { n: i + 1, celdas: celdas.map((t) => t.replace(/\s+/g, ' ')), ...(e.length ? { enlaces: Object.fromEntries(e) } : {}), ...(s.length ? { saltos: Object.fromEntries(s) } : {}) };
  }),
});
function armar(hojas: Hoja[], clases: Clase[] = clasesDe(hojas)): Libro {
  const k = clases.findIndex((c) => c === 'causas' || c === 'ambas');
  return {
    causas: k < 0 ? null : { nombre: hojas[k].nombre, ...reconocerCausas(hojas[k], clases[k]) },
    historial: hojas.flatMap((h, i) => (clases[i] === 'historial' || clases[i] === 'ambas' ? [{ nombre: h.nombre, r: reconocerHistorial(h.filas) }] : [])),
  };
}
const correr = (l: Libro, ya = VACIO, historial: Partial<ResueltoHistorial> = {}) =>
  revisarLibro(l, { archivo: 'x.xlsx', jurisdiccion: 'tdf', clienteUnico: '', hoy: HOY }, ya, { causas: NADA_RESUELTO, historial: { ...NADA_RESUELTO_HISTORIAL, ...historial } }, (n) => `nuevo-${n}`);

const CAUSAS = [
  ['Cliente', 'Carátula', 'Número de expediente', 'Fecha del último impulso'],
  ['Empresa Ejemplo S.A.', 'Empresa Ejemplo S.A. c/ Deudor Uno s/ ejecutivo', '1234/2026', '02/11/2026'],
  ['Clara Ejemplo', 'Ejemplo, Clara s/ sucesorio', '3/2026', ''],
];
const HISTORIAL = [
  ['Número de expediente', 'Carátula', 'Fecha', 'Tipo de novedad', 'Detalle', 'Monto', 'Fecha programada', 'Archivo adjunto', 'Expediente en Kayen'],
  ['1234/2026', '', '10/03/2026', 'Demanda', 'Se presentó', '100', '', '', 'Abrir en Kayen'],
  ['1234/26', '', '02/11/2026', 'Audiencia', 'Fija audiencia', '', '18/03/2027 10:30', 'nota.pdf', 'Abrir en Kayen'],
  ['', 'Ejemplo, Clara s/ sucesorio', '05/05/2026', 'Dictamen', 'Opinión propia', '', '', '', 'Sin enlace en el panel'],
];
const ENLACES = { '2:8': `${KAYEN}aaa`, '3:8': `${KAYEN}aaa`, '3:7': 'https://carpetas.ejemplo/nota.pdf' };

test('causas e historial en hojas separadas entran en una sola carga', () => {
  const hojas = [hoja('Causas', CAUSAS), hoja('Historial', HISTORIAL, ENLACES), hoja('Listas', [['Tipos'], ['Uno']])];
  assert.deepEqual(clasesDe(hojas), ['causas', 'historial', 'no']);
  const l = armar(hojas);
  assert.deepEqual(l.historial[0].r.columnas.map((c) => [c.es, c.entra]), [
    ['numero', true], ['caratula', true], ['fecha', true], ['tipo', true], ['detalle', false], ['sumar', false], ['programada', true], ['sumar', false], ['enlace', true],
  ]);
  assert.equal(l.historial[0].r.columnas[7].ajena, true);
  const { paraCargar: p, historial } = correr(l);
  assert.equal(p.causas.length, 2);
  assert.deepEqual(p.enlaces, [{ expediente: 'nuevo-2', enlace: `${KAYEN}aaa` }]);
  assert.deepEqual(p.movimientos, [
    { expediente: 'nuevo-2', fecha: '2026-03-10', tipo: 'otro', impulsa: null, titulo: 'Demanda', descripcion: null, vencimiento: null },
    { expediente: 'nuevo-2', fecha: '2026-11-02', tipo: 'audiencia', impulsa: true, titulo: 'Audiencia', descripcion: null, vencimiento: { fecha: '2027-03-18', titulo: 'Audiencia, 10:30 (importado, sin controlar)' } },
  ]);
  assert.equal(p.causas[0].movimiento, null, 'el último impulso no queda dos veces');
  // El dictamen no entra si no se lo marca, y se dice.
  assert.deepEqual(historial!.tipos.find((t) => t.tipo === 'Dictamen'), { clave: 'dictamen', tipo: 'Dictamen', cuantos: 1, entra: false });
  assert.equal(correr(l, VACIO, { tipos: { dictamen: true } }).paraCargar.movimientos.length, 3);
});

test('lo que no está marcado no sale de la planilla; marcado, va al detalle', () => {
  const l = armar([hoja('Causas', CAUSAS), hoja('Historial', HISTORIAL, ENLACES)]);
  assert.ok(!/100|Se presentó|nota\.pdf|carpetas/.test(JSON.stringify(correr(l).paraCargar)));
  let { columnas } = l.historial[0].r;
  columnas = elegirDestino(columnas, 4, 'detalle');
  columnas = elegirDestino(columnas, 5, 'sumar');
  const p = correr({ ...l, historial: [{ nombre: 'Historial', r: { ...l.historial[0].r, columnas } }] }).paraCargar;
  assert.equal(p.movimientos[0].descripcion, 'Se presentó\nMonto: 100');
});

test('subirla dos veces no repite, y dos iguales del mismo día son dos', () => {
  const filas = [HISTORIAL[0], HISTORIAL[1], ['1234/2026', '', '10/03/2026', 'Demanda', 'Otra cosa', '', '', '', '']];
  const l = armar([hoja('Historial', filas)]);
  const ya = conCausas(causa('e1', '1234/2026', 'Empresa c/ Uno'));
  const primera = correr(l, ya).paraCargar.movimientos;
  assert.equal(primera.length, 2);
  const cargados = primera.map((m, i) => ({ id: `m${i}`, expediente_id: 'e1', fecha: m.fecha!, titulo: m.titulo, descripcion: m.descripcion }));
  assert.deepEqual(correr(l, { ...ya, movimientos: cargados }).historial!.filas.map((f) => f.estado), ['ya_esta', 'ya_esta']);
  assert.deepEqual(correr(l, { ...ya, movimientos: cargados.slice(1) }).historial!.filas.map((f) => f.estado).sort(), ['lista', 'ya_esta']);
});

test('no pisa un enlace, no guarda el de otro portal ni elige entre dos', () => {
  const filas = [['Expte', 'Fecha', 'Actuación', 'Link'], ...['1/2026', '2/2026', '3/2026', '3/2026', '4/2026'].map((n, i) => [n, '01/02/2026', 'Proveído', `${KAYEN}${i}`])];
  const ya = conCausas(causa('a', '1/2026', 'A', { enlace: `${KAYEN}otro` }), causa('b', '2/2026', 'B', { jurisdiccion: 'pba' }), causa('c', '3/2026', 'C'), causa('d', '4/2026', 'D'));
  const { historial } = correr(armar([hoja('Hoja1', filas)]), ya);
  assert.deepEqual(historial!.enlaces, [{ expediente: 'd', enlace: `${KAYEN}4` }]);
  assert.equal(historial!.avisosDeEnlaces.length, 3);
});

test('una fila sin número se ubica por el enlace de la causa, y si no, se pregunta una vez', () => {
  const filas = [['Número', 'Fecha', 'Descripción', '¿Está en el historial?', 'Enlace'], ['1/2026', '01/02/2026', 'Cédula', 'Sí', `${KAYEN}a`], ['', '02/02/2026', 'Escrito', 'No', `${KAYEN}a`], ['9/2026', '03/02/2026', 'X uno', 'No', ''], ['9/2026', '04/02/2026', 'X dos', 'No', '']];
  const l = armar([hoja('Actuaciones', filas)]);
  const ya = conCausas(causa('a', '1/2026', 'A'), causa('b', '2/2026', 'B'));
  const r = correr(l, ya).historial!;
  assert.deepEqual(r.filas.map((f) => f.estado), ['ya_esta', 'lista', 'revisar', 'revisar']);
  assert.equal(r.filas[1].causa!.id, 'a');
  const clave = r.filas[2].problemas[0].causa!;
  assert.equal(clave, r.filas[3].problemas[0].causa);
  assert.equal(correr(l, ya, { respuestas: { [clave]: 'b' } }).paraCargar.movimientos.length, 3);
  assert.equal(correr(l, ya, { respuestas: { [clave]: 'ninguna' } }).historial!.filas[3].estado, 'afuera');
});

test('una hoja por causa: por el nombre de la hoja o por lo que tiene arriba', () => {
  const movs = (t: string) => [['Fecha', 'Movimiento'], ['01/02/2026', t], ['05/03/2026', 'Contesta']];
  const hojas = [
    hoja('Causas', [CAUSAS[0], CAUSAS[1], CAUSAS[2], ['Tres', 'Tres c/ Cuatro s/ daños', '77/2025', '']]),
    hoja('1234-2026', movs('Demanda')),
    hoja('Hoja2', [['Expte. 77/2025 Tres c/ Cuatro'], [], ...movs('Traslado')].filter((f) => f.length)),
    hoja('Ejemplo, Clara s sucesorio', movs('Inicio')),
    hoja('Suelta', movs('Otro')),
  ];
  assert.deepEqual(clasesDe(hojas), ['causas', 'historial', 'historial', 'historial', 'historial']);
  const { historial } = correr(armar(hojas));
  assert.deepEqual(historial!.filas.map((f) => f.causa?.id ?? null), ['nuevo-2', 'nuevo-2', 'nuevo-4', 'nuevo-4', 'nuevo-3', 'nuevo-3', null, null]);
  assert.equal(historial!.filas[6].problemas[0].causa, 'causa:hoja Suelta');
});

test('todo el historial en una celda, con renglones o de corrido, y en varias columnas', () => {
  const t = (s: string) => partirHistorial(s).map((x) => [x.fecha, x.texto]);
  assert.deepEqual(t('10/02/2026: Demanda\n- 15/03/2026 Traslado del 12/03/2026\n  por cinco días\n3 de abril de 2026 Contesta'), [
    ['10/02/2026', 'Demanda'], ['15/03/2026', 'Traslado del 12/03/2026 por cinco días'], ['3 de abril de 2026', 'Contesta'],
  ]);
  assert.deepEqual(t('10/02/26 Demanda; 15/03/26 Contesta el traslado del 12/03/26. 20/03/26 Prueba'), [['10/02/26', 'Demanda'], ['15/03/26', 'Contesta el traslado del 12/03/26.'], ['20/03/26', 'Prueba']]);
  assert.deepEqual(t('El 3/4/2026 se presentó'), [['3/4/2026', 'se presentó']]);
  assert.deepEqual(t('Sin fechas'), [['', 'Sin fechas']]);

  const filas = [
    ['Cliente', 'Autos', 'Expte', 'Novedades', 'Cosas viejas'],
    ['Uno', 'Uno c/ Dos s/ daños', '10/2025', '10/02/2026 Demanda\n15/03/2026 Traslado', '01/02/2025 Mediación. 03/04/2025 Cierre sin acuerdo'],
    ['Tres', 'Tres c/ Dos s/ daños', '11/2025', '11/02/2026 Demanda\nsin fecha: llamar', ''],
  ];
  const l = armar([hoja('Hoja1', filas)]);
  assert.deepEqual(l.causas!.mapa, ['cliente', 'caratula', 'numero', 'historial', 'historial']);
  const { paraCargar: p } = correr(l);
  assert.deepEqual(p.movimientos.map((m) => [m.expediente, m.fecha, m.titulo]), [
    ['nuevo-2', '2026-02-10', 'Demanda'], ['nuevo-2', '2026-03-15', 'Traslado'], ['nuevo-2', '2025-02-01', 'Mediación.'], ['nuevo-2', '2025-04-03', 'Cierre sin acuerdo'], ['nuevo-3', '2026-02-11', 'Demanda sin fecha: llamar'],
  ]);
  assert.equal(p.causas[0].nota, null);
});

test('la exportación de otro sistema: una fila por movimiento, títulos raros, otra provincia', () => {
  const url = 'https://mev.scba.gov.ar/ver.asp?id=';
  const filas = [
    ['Cliente', 'COL_A', 'COL_B', 'COL_C', 'COL_D', 'COL_E', 'COL_F'],
    ...['5/2025', '5/2025', '5/2025', '6/2025', '6/2025'].map((n, i) => ['Uno', `Uno c/ ${n[0]} s/ daños`, `LP-${n}`, 'Juzgado Civil 3', `0${i + 1}/02/2026`, ['Despacho simple', 'Cédula librada', 'Prueba testimonial', 'Despacho simple', 'Sentencia'][i], `${url}${n[0]}`]),
  ];
  const hojas = [hoja('Export', filas)];
  assert.deepEqual(clasesDe(hojas), ['ambas']);
  const l = armar(hojas);
  assert.deepEqual(l.causas!.mapa, ['cliente', 'caratula', 'numero', 'organismo', 'afuera', 'afuera', 'enlace']);
  // La provincia sale del portal, aunque el abogado haya elegido otra para las que no lo dicen.
  const p = revisarLibro(l, { archivo: 'x', jurisdiccion: 'tdf', clienteUnico: '', hoy: HOY }, VACIO, { causas: NADA_RESUELTO, historial: NADA_RESUELTO_HISTORIAL }, (n) => `n${n}`).paraCargar;
  assert.deepEqual(p.causas.map((c) => [c.expediente!.numero, c.expediente!.jurisdiccion, c.nota]), [['LP-5/2025', 'pba', null], ['LP-6/2025', 'pba', null]]);
  assert.deepEqual(p.movimientos.map((m) => m.expediente), ['n2', 'n2', 'n2', 'n5', 'n5']);
  assert.deepEqual(p.enlaces, [{ expediente: 'n2', enlace: `${url}5` }, { expediente: 'n5', enlace: `${url}6` }]);
});

test('sin encabezado, las columnas se reconocen por lo que tienen', () => {
  const r = reconocerHistorial(hoja('x', [['7/2025', '01/02/2026', 'Se presentó la demanda'], ['7/2025', '03/02/2026', 'Proveído de inicio']]).filas);
  assert.deepEqual(r.columnas.map((c) => c.es), ['numero', 'fecha', 'tipo']);
  assert.equal(r.filas.length, 2);
});

test('lo dudoso se pregunta: fechas, parecidos entre hojas y causas sin resolver', () => {
  const ya = { ...conCausas(causa('a', '1/2026', 'A')), movimientos: [{ id: 'm', expediente_id: 'a', fecha: '2026-02-01', titulo: 'Cédula de traslado', descripcion: 'demanda' }] };
  const h1 = hoja('Historial', [['Expte', 'Fecha', 'Qué fue'], ['1/2026', '01/02/2026', 'Traslado por cédula'], ['1/2026', '31/02/2026', 'Mal'], ['1/2026', '10/02/2027', 'Audiencia'], ['1/2026', '05/05/2026', 'Ofrece prueba testimonial']]);
  const h2 = hoja('Actuaciones', [['Expte', 'Fecha', 'Qué fue'], ['1/2026', '05/05/2026', 'Prueba testimonial']]);
  const l = armar([h1, h2]);
  const r = correr(l, ya).historial!;
  assert.deepEqual(r.filas.map((f) => f.estado), ['revisar', 'revisar', 'revisar', 'lista', 'revisar']);
  assert.ok(r.filas[0].problemas[0].igual && r.filas[4].problemas[0].igual);
  const p = correr(l, ya, { fechas: { 'Historial:3': { fecha: '28/02/2026' }, 'Historial:4': { fecha: '', programada: '10/02/2027' } }, respuestas: { 'igual:Historial:2': 'si', 'igual:Actuaciones:2': 'no' } }).paraCargar.movimientos;
  assert.deepEqual(p.map((m) => [m.fecha, m.vencimiento?.fecha ?? null]), [['2026-02-28', null], [null, '2027-02-10'], ['2026-05-05', null], ['2026-05-05', null]]);
  // La causa de la fila 2 no tiene cliente: su historial espera.
  const espera = correr(armar([hoja('Causas', [CAUSAS[0], ['', 'Uno c/ Dos s/ daños', '8/2026', '']]), hoja('Historial', [['Expte', 'Fecha', 'Qué fue'], ['8/2026', '01/02/2026', 'x']])]));
  assert.match(espera.historial!.filas[0].problemas[0].texto, /para revisar: Causas, fila 2/);
  assert.equal(espera.paraCargar.movimientos.length, 0);
});

test('lee el destino de los enlaces de Excel, y el modelo entra con sus dos hojas', () => {
  const zip = unzipSync(escribirXlsx([{ nombre: 'Historial', filas: [['Expte', 'Enlace'], ['1/2026', 'Abrir'], ['2/2026', 'Abrir']] }]));
  const ruta = 'xl/worksheets/sheet1.xml';
  zip[ruta] = strToU8(strFromU8(zip[ruta]).replace('</sheetData>', '</sheetData><hyperlinks><hyperlink ref="B2" r:id="rId7"/><hyperlink ref="A3" location="Hoja!A1"/></hyperlinks>').replace(/<c r="B3".*?<\/c>/, `<c r="B3" t="str"><f>HYPERLINK("${KAYEN}b","Abrir")</f><v>Abrir</v></c>`));
  zip['xl/worksheets/_rels/sheet1.xml.rels'] = strToU8(`<Relationships><Relationship Id="rId7" Target="${KAYEN}a?x=1&amp;y=2" TargetMode="External"/></Relationships>`);
  const [h] = leerPlanilla(zipSync(zip), 'x.xlsx');
  assert.deepEqual(h.filas.map((f) => f.enlaces), [undefined, { 1: `${KAYEN}a?x=1&y=2` }, { 1: `${KAYEN}b` }]);

  const m = planillaModelo();
  assert.deepEqual(clasesDe(leerPlanilla(escribirXlsx([{ nombre: 'Causas', filas: m[2].filas }, { nombre: 'Historial', filas: m[3].filas }, m[2], m[3]]), 'm.xlsx')), ['causas', 'historial', 'no', 'no']);
});

test('el tipo de movimiento sale del texto solo si lo dice', () => {
  assert.deepEqual(['Cédula electrónica', 'SENTENCIA', 'Escrito', 'Proveído', 'Pago'].map(tipoDeMovimiento), ['cedula', 'resolucion', 'otro', 'providencia', 'otro']);
});

// --- De qué causa es cada fila

const NUMEROS = ['10/2024', '11/2024 (Inc. 1)', '3/2026', '1234/2025', '77/2023'];
const PARTES = ['Alfa', 'Beta', 'Gama', 'Delta', 'Omega'];
const YA = conCausas(...NUMEROS.map((n, i) => causa(`c${i}`, n, `Parte ${PARTES[i]} c/ Otra s/ daños`)));
const conHistorial = (filas: string[][], ya = YA, historial: Partial<ResueltoHistorial> = {}) =>
  correr({ causas: null, historial: [{ nombre: 'Historial', r: unirConCausas(reconocerHistorial(hoja('Historial', filas).filas), ya.causas) }] }, ya, historial);
const HECHOS = ['Demanda', 'Cédula', 'Audiencia', 'Proveído', 'Sentencia'];

test('la causa se busca en la columna que más causas encuentra, no en la que se llama «Expediente»', () => {
  const { historial, paraCargar } = conHistorial([['Expediente', 'N.º judicial', 'Fecha', 'Novedad'], ...NUMEROS.map((n, i) => [`INT ${500 + i}/2022`, n, '01/02/2026', HECHOS[i]])]);
  assert.deepEqual(historial!.filas.map((f) => f.estado), Array(5).fill('lista'));
  assert.deepEqual(paraCargar.movimientos.map((m) => m.expediente), ['c0', 'c1', 'c2', 'c3', 'c4']);
});

test('encuentra el número junto con la carátula y el que Excel convirtió en fecha', () => {
  const { historial, paraCargar } = conHistorial([['Causa', 'Fecha', 'Novedad'], ['Expte. 10/2024 - Parte Alfa c/ Otra', '01/02/2026', 'Demanda'], ['77/2023, Parte Omega c/ Otra', '01/02/2026', 'Cédula'], ['01/03/2026', '01/02/2026', 'Prueba']]);
  assert.deepEqual(paraCargar.movimientos.map((m) => m.expediente), ['c0', 'c4', 'c2']);
  assert.match(historial!.filas[2].avisos.join(), /Excel convirtió el número/);
});

test('lo que solo se parece se propone una vez, y la respuesta vale para todas sus filas', () => {
  const filas = [['Expediente', 'Fecha', 'Novedad'], ['11/2024', '01/02/2026', 'Demanda'], ['11/2024', '02/02/2026', 'Cédula'], ['Parte Delta', '03/02/2026', 'Prueba'], ['999/2020', '03/02/2026', 'Prueba'], ['10/2024 (Inc. 4)', '03/02/2026', 'Prueba']];
  const r = conHistorial(filas);
  assert.equal(r.paraCargar.movimientos.length, 0);
  const grupos = r.historial!.sinCausa;
  assert.deepEqual(grupos.map((g) => [g.filas.length, (g.problema.salidas ?? []).map((x) => x.responder![1])]), [[2, ['c1']], [1, ['c3']], [1, []], [1, ['c0']]]);
  assert.deepEqual(afueraDe(r), ['5 movimientos sin causa']);
  const [k, v] = grupos[0].problema.salidas![0].responder!;
  assert.deepEqual(conHistorial(filas, YA, { respuestas: { [k]: v } }).paraCargar.movimientos.map((m) => m.expediente), ['c1', 'c1']);
});

test('el número escrito solo en la primera fila del grupo vale si se confirma', () => {
  const filas = [['Expediente', 'Fecha', 'Novedad'], ['10/2024', '01/02/2026', 'Demanda'], ['', '02/02/2026', 'Cédula'], ['', '03/02/2026', 'Prueba'], ['77/2023', '01/02/2026', 'Demanda'], ['', '02/02/2026', 'Cédula']];
  const r = conHistorial(filas);
  assert.equal(r.paraCargar.movimientos.length, 2);
  assert.deepEqual(r.historial!.vacias, [{ hoja: 'Historial', cuantas: 3 }]);
  assert.deepEqual(conHistorial(filas, YA, { respuestas: { 'arriba:Historial': 'si' } }).paraCargar.movimientos.map((m) => m.expediente), ['c0', 'c0', 'c0', 'c4', 'c4']);
});

test('un enlace que comparten dos causas se pregunta fila por fila', () => {
  const ya = conCausas(causa('a', '1/2026', 'Uno c/ Dos', { enlace: `${KAYEN}aaa` }), causa('b', '1/2026 (Inc. 1)', 'Uno c/ Dos s/ incidente', { enlace: `${KAYEN}aaa` }));
  const h = hoja('Actuaciones', [['Número de expediente', 'Fecha', 'Descripción', 'Enlace'], ['', '01/02/2026', 'Cédula', 'Abrir'], ['', '02/02/2026', 'Prueba', 'Abrir']], { '2:3': `${KAYEN}aaa`, '3:3': `${KAYEN}aaa` });
  const l: Libro = { causas: null, historial: [{ nombre: h.nombre, r: reconocerHistorial(h.filas) }] };
  const grupos = correr(l, ya).historial!.sinCausa;
  assert.deepEqual(grupos.map((g) => g.problema.salidas?.length), [2, 2]);
  const [k] = grupos[0].problema.salidas![0].responder!;
  assert.deepEqual(correr(l, ya, { respuestas: { [k]: 'b' } }).paraCargar.movimientos.map((m) => m.expediente), ['b']);
});

test('los tipos sin marcar se cuentan entre lo que queda afuera', () => {
  const r = conHistorial([['Expediente', 'Fecha', 'Tipo de novedad'], ['10/2024', '01/02/2026', 'Demanda'], ['10/2024', '02/02/2026', 'Dictamen'], ['10/2024', '03/02/2026', '']]);
  assert.equal(r.paraCargar.movimientos.length, 2);
  assert.deepEqual(afueraDe(r), ['1 movimiento de un tipo sin marcar']);
});

test('una celda combinada vale para todas sus filas', () => {
  const zip = unzipSync(escribirXlsx([{ nombre: 'Historial', filas: [['Expte', 'Fecha'], ['10/2024', '01/02/2026'], ['', '02/02/2026'], ['', '03/02/2026']] }]));
  const ruta = 'xl/worksheets/sheet1.xml';
  zip[ruta] = strToU8(strFromU8(zip[ruta]).replace('</sheetData>', '</sheetData><mergeCells count="1"><mergeCell ref="A2:A3"/></mergeCells>'));
  assert.deepEqual(leerPlanilla(zipSync(zip), 'x.xlsx')[0].filas.map((f) => f.celdas[0]), ['Expte', '10/2024', '10/2024', '']);
});
