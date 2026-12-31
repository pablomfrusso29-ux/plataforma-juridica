// Importar causas desde una planilla. Partes inventadas.
import assert from 'node:assert/strict';
import test from 'node:test';

import { strToU8, zipSync } from 'fflate';

import { calcularCaducidad } from '../plazos/caducidad';
import { semaforo } from '../seguimiento';
import { claveDeNumero, leerFechaYTexto, leerJurisdiccion, NADA_RESUELTO, paraCargar, resumenDeFaltantes, revisar, type Opciones, type Resuelto, type YaCargado } from './causas';
import { elegirCampo, planillaModelo, reconocer } from './columnas';
import { escribirXlsx, leerCsv, leerPlanilla, leerTexto, PlanillaIlegible } from './planilla';

const HOY = '2026-12-31';
const NADA: YaCargado = { clientes: [], expedientes: [], casos: [] };
const csv = (t: string) => reconocer(leerPlanilla(strToU8(t), 'causas.csv')[0].filas);
function ver(t: string, ya = NADA, r: Partial<Resuelto> = {}, o: Partial<Opciones> = {}) {
  const x = csv(t);
  return revisar(x.filas, { mapa: x.mapa, encabezados: x.encabezados, archivo: 'causas.csv', jurisdiccion: 'tdf', clienteUnico: '', hoy: HOY, ...o }, ya, { ...NADA_RESUELTO, ...r });
}

test('una carátula con comas no corre las columnas', () => {
  // Entre comillas, como la guarda Excel.
  const bien = leerCsv('Cliente,Carátula,Número\n"GOMEZ, MARTIN","GOMEZ, MARTIN c/ X ""Uno"" s/ daños",1/2026');
  assert.deepEqual(bien[1].celdas, ['GOMEZ, MARTIN', 'GOMEZ, MARTIN c/ X "Uno" s/ daños', '1/2026']);
  // Sin comillas: se vuelve a unir y se avisa.
  const sin = leerCsv('Cliente,Carátula,Número\nBeta,Beta c/ Alfa,2/2026\nGOMEZ, MARTIN,GOMEZ, MARTIN c/ X s/ daños,1/2026');
  assert.deepEqual(sin[2].celdas, ['GOMEZ, MARTIN', 'GOMEZ, MARTIN c/ X s/ daños', '1/2026']);
  assert.match(sin[2].aviso!, /coma sin comillas/);
  // Si no se puede saber dónde estaba, la fila queda para revisar, sin repartir los datos.
  const { causas } = ver('Cliente,Carátula,Número,Juzgado\nBeta,Beta c/ Alfa,2/2026,J1\nGOMEZ,MARTIN,GOMEZ c/ X,1/2026,J2');
  assert.equal(causas[0].estado, 'lista');
  assert.equal(causas[1].estado, 'revisar');
  assert.equal(causas[1].valores.numero, '');
  assert.match(causas[1].problemas[0].texto, /coma de más/);
  // Con «;» la coma es una letra más, y una celda vacía al final no corre nada.
  assert.deepEqual(leerCsv('Cliente;Carátula;N\nGOMEZ, MARTIN;A, B c/ C;1/2026;\nD;E;F').map((f) => !!f.corrida), [false, true, false]);
  assert.deepEqual(leerCsv('a;b;c\n1, 2;3;4\n1, 2, 3;4;5')[2].celdas, ['1, 2, 3', '4', '5']);
});

test('lee lo que guarda Excel en Windows, los saltos de línea y el título de arriba', () => {
  assert.equal(leerTexto(Uint8Array.from([0x43, 0x61, 0x72, 0xe1, 0x93, 0x61])), 'Cará“a');
  const f = leerCsv('sep=;\nCausas 2026\nCliente;Carátula\n"Uno\nS.A.";X c/ Y\n\nDos;Z c/ W');
  assert.deepEqual(f.map((x) => [x.n, x.celdas.join('|')]), [[2, 'Causas 2026'], [3, 'Cliente|Carátula'], [4, 'Uno S.A.|X c/ Y'], [7, 'Dos|Z c/ W']]);
  const r = reconocer(f);
  assert.deepEqual([r.mapa, r.filas.length, r.salteadas], [['cliente', 'caratula'], 2, ['Causas 2026']]);
});

test('lee un Excel: textos compartidos, fechas, celdas salteadas y varias hojas', () => {
  const x = (s: string) => strToU8(s);
  const zip = zipSync({
    'xl/workbook.xml': x('<x:workbook xmlns:x="a"><x:sheets><x:sheet name="A &amp; B" sheetId="1" r:id="rId1"/><x:sheet name="Vacía" sheetId="2" r:id="rId2"/></x:sheets></x:workbook>'),
    'xl/_rels/workbook.xml.rels': x('<Relationships><Relationship Target="/xl/worksheets/sheet1.xml" Id="rId1"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>'),
    'xl/sharedStrings.xml': x('<sst><si><t>Cliente</t></si><si><r><t>GOMEZ, </t></r><r><t>MARTIN</t></r><rPh sb="0" eb="1"><t>no</t></rPh></si></sst>'),
    'xl/styles.xml': x('<styleSheet><numFmts><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0 &quot;días&quot;"/></numFmts><cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="164"/><xf numFmtId="165"/><xf numFmtId="14"/></cellXfs></styleSheet>'),
    'xl/worksheets/sheet1.xml': x('<worksheet><cols><col min="1"/></cols><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Fecha</t></is></c></row><row r="5"><c r="A5" t="s"><v>1</v></c><c r="B5" s="1"/><c r="C5" s="1"><v>46091</v></c><c r="D5" s="2"><v>46091</v></c><c r="E5" s="3"><f>A1</f><v>46091.75</v></c><c r="F5" t="e"><v>#N/A</v></c><c r="G5"><v>1500000.5</v></c><c r="H5"><v>13012345678</v></c></row></sheetData></worksheet>'),
    'xl/worksheets/sheet2.xml': x('<worksheet><sheetData/></worksheet>'),
  });
  const hojas = leerPlanilla(zip, 'x.xlsx');
  assert.equal(hojas.length, 1);
  assert.equal(hojas[0].nombre, 'A & B');
  assert.deepEqual(hojas[0].filas[1], { n: 5, celdas: ['GOMEZ, MARTIN', '', '10/03/2026', '46091', '10/03/2026', '', '1500000,5', '13012345678'] });
});

test('la planilla modelo se lee de vuelta y todas sus columnas se reconocen', () => {
  const [causas, ejemplo] = [leerPlanilla(escribirXlsx(planillaModelo()), 'm.xlsx')[0], leerPlanilla(escribirXlsx(planillaModelo()), 'm.xlsx')[2]];
  assert.equal(causas.filas.length, 1);
  const r = reconocer(ejemplo.filas);
  assert.ok(r.mapa.every(Boolean));
  const { causas: c } = revisar(r.filas, { ...r, archivo: 'm', jurisdiccion: 'tdf', clienteUnico: '', hoy: HOY }, NADA, NADA_RESUELTO);
  assert.deepEqual(c.map((x) => x.estado), ['lista', 'lista']);
  assert.equal(c[1].cargar.expediente, null);
  assert.equal(c[1].cargar.etapa, 'consulta');
  assert.match(c[1].cargar.nota!, /Próximo paso: Revisar el contrato/);
});

test('dice qué hacer con lo que no puede leer', () => {
  assert.throws(() => leerPlanilla(Uint8Array.from([0xd0, 0xcf, 0x11]), 'v.xls'), /Guardar como/);
  assert.throws(() => leerPlanilla(strToU8('%PDF-1.7'), 'a.pdf'), /PDF/);
  assert.throws(() => leerPlanilla(Uint8Array.from([0x50, 0x4b, 1, 2, 3]), 'a.xlsx'), PlanillaIlegible);
  assert.throws(() => leerPlanilla(strToU8(' \n'), 'a.csv'), /nada escrito/);
});

test('«Expediente» puede ser la carátula o el número, y cada campo va una sola vez', () => {
  assert.deepEqual(csv('Cliente;Expediente\nA;A c/ B s/ C\nD;D c/ E s/ F').mapa, ['cliente', 'caratula']);
  assert.deepEqual(csv('Cliente;Causa;Autos\nA;12/2026;A c/ B').mapa, ['cliente', 'numero', 'caratula']);
  assert.deepEqual(elegirCampo(['cliente', null, 'numero'], 1, 'cliente'), [null, 'cliente', 'numero']);
});

test('lo que falta se dice y no se inventa', () => {
  const { causas, clientes } = ver('Cliente;Carátula;Fecha de inicio\nUno;Uno c/ Dos s/ daños;01/12/2026');
  const [c] = causas;
  assert.equal(c.estado, 'lista');
  assert.deepEqual(c.faltan, ['numero', 'organismo', 'impulso', 'proceso', 'telefono']);
  assert.equal(clientes[0].telefono, null);
  assert.equal(c.cargar.movimiento, null);
  assert.equal(c.cargar.expediente!.numero, null);
  assert.equal(c.cargar.fecha_inicio, '2026-12-01');
  assert.deepEqual(resumenDeFaltantes(causas)[0], { campo: 'numero', cuantas: 1 });
});

test('sin el último impulso, el semáforo de un juicio importado no queda verde', () => {
  const base = { jurisdiccion: 'tdf' as const, tipo_proceso: 'ordinario' as const, instancia: 'primera' as const, promovio: null, rol_cliente: 'actora', fecha_inicio: '2026-12-01', pausas: [] };
  const de = (importacion_id: string | null, impulsa: boolean | null | undefined) =>
    semaforo(calcularCaducidad({ ...base, importacion_id, movimientos: impulsa === undefined ? [] : [{ id: 'm', fecha: '2026-12-10', titulo: 'x', impulsa }] }, HOY), HOY);
  assert.equal(de(null, undefined).luz, 'verde');
  assert.equal(de('i', undefined).luz, 'gris');
  assert.equal(de('i', null).luz, 'gris');
  assert.ok(de('i', undefined).completar);
  assert.equal(de('i', true).luz, 'verde');
});

test('el último movimiento no se da por impulso', () => {
  const { causas } = ver('Cliente;Carátula;Último movimiento;Último impulso\nA;A c/ B;02/11/2026 se proveyó;\nC;C c/ D;05/12/2026;03/11/2026\nE;E c/ F;a despacho;');
  assert.deepEqual(causas[0].cargar.movimiento, { fecha: '2026-11-02', titulo: 'se proveyó', impulsa: null });
  assert.ok(causas[0].faltan.includes('impulso'));
  assert.deepEqual(causas[1].cargar.movimiento, { fecha: '2026-11-03', titulo: 'Último impulso, según la planilla', impulsa: true });
  assert.match(causas[1].cargar.nota!, /Último movimiento: 05\/12\/2026/);
  assert.equal(causas[2].cargar.movimiento, null);
  assert.match(causas[2].cargar.nota!, /a despacho/);
});

test('fechas: formatos, siglos y las que no existen', () => {
  const f = (t: string) => leerFechaYTexto(t, HOY);
  for (const t of ['10/3/2026', '10-03-26', '10.03.2026', '2026-03-10', '2026-03-10T00:00:00Z', '10 de marzo de 2026', '10-mar-26', '10/03/2026 00:00']) assert.deepEqual(f(t), { fecha: '2026-03-10', texto: '', mala: false }, t);
  assert.equal(f('10/03/98').fecha, '1998-03-10');
  assert.deepEqual(f('05/02/2027, contestar traslado'), { fecha: '2027-02-05', texto: 'contestar traslado', mala: false });
  for (const t of ['31/02/2026', '03/25/2026', '46091', '10/03/20266', 'marzo 2026']) assert.ok(f(t).mala, t);
  assert.deepEqual(f('a confirmar'), { fecha: null, texto: 'a confirmar', mala: false });
  const { causas } = ver('Cliente;Carátula;Último impulso\nA;A c/ B;31/02/2026\nC;C c/ D;05/01/2027');
  assert.deepEqual(causas.map((c) => c.estado), ['revisar', 'revisar']);
  assert.match(causas[1].problemas[0].texto, /todavía no llegó/);
  assert.equal(ver('Cliente;Carátula;Último impulso\nA;A c/ B;31/02/2026', NADA, { ediciones: { 2: { impulso: '28/02/2026' } } }).causas[0].cargar.movimiento!.fecha, '2026-02-28');
});

test('los vencimientos entran sin controlar; los pasados, a una nota', () => {
  const { causas } = ver('Cliente;Carátula;Vencimiento\nA;A c/ B;05/02/2027, contestar\nC;C c/ D;05/02/2026');
  assert.deepEqual(causas[0].cargar.vencimiento, { fecha: '2027-02-05', titulo: 'contestar (importado, sin controlar)' });
  assert.equal(causas[1].cargar.vencimiento, null);
  assert.match(causas[1].avisos.join(), /ya pasó/);
  assert.match(causas[1].cargar.nota!, /05\/02\/2026/);
});

const YA: YaCargado = {
  clientes: [
    { id: 'c1', nombre: 'Juan Prueba', documento: '20.000.001', telefono: '2901', email: null },
    { id: 'c2', nombre: 'Empresa Ejemplo S.A.', documento: null, telefono: null, email: null },
  ],
  expedientes: [{ id: 'e1', numero: 'Expte. Nº 00123/26', caratula: 'Prueba Juan c/ Beta s/ daños', jurisdiccion: 'tdf' }],
  casos: [{ cliente_id: 'c1', titulo: 'Contrato de alquiler' }],
};

test('no repite expedientes que ya están ni filas iguales', () => {
  const t = 'Cliente;Carátula;Número\nPRUEBA, Juan;Prueba, Juan c/ Beta s/ daños;123/2026\nPrueba Juan;Otra c/ Cosa;123/2026\nPrueba Juan;X c/ Y;9/2026\nPrueba Juan;X c/ Y;9/2026\nPrueba Juan;Contrato de alquiler;';
  const { causas } = ver(t, YA);
  assert.deepEqual(causas.map((c) => c.estado), ['ya_esta', 'revisar', 'lista', 'ya_esta', 'ya_esta']);
  assert.match(causas[3].repite!, /fila 4/);
  assert.match(causas[1].problemas[0].texto, /¿Es otro\?/);
  assert.equal(ver(t, YA, { respuestas: { 'numero:3': 'otro' } }).causas[1].estado, 'lista');
  // En otra provincia, el mismo número es otro expediente.
  assert.equal(ver(t, YA, {}, { jurisdiccion: 'mendoza' }).causas[0].estado, 'lista');
  assert.equal(claveDeNumero('Expte. Nº 00123/26'), '123/2026');
  assert.equal(claveDeNumero('13-01234567-8'), claveDeNumero('N° 13-01234567-8'));
});

test('un cliente que ya está se usa y no se pisa; uno parecido se pregunta', () => {
  const uno = ver('Cliente;Carátula;Teléfono;DNI\nPRUEBA, JUAN;Prueba c/ X;11 5555;20000001', YA);
  assert.equal(uno.clientes[0].id, 'c1');
  assert.match(uno.causas[0].cargar.nota!, /Teléfono del cliente: 11 5555/);
  assert.doesNotMatch(uno.causas[0].cargar.nota!, /DNI/);
  // El DNI está dentro del CUIT.
  assert.equal(ver('Cliente;Carátula;CUIT\nJ. Prueba;A c/ B;20-20000001-3', YA).clientes[0].id, 'c1');

  const t = 'Cliente;Carátula\nJuan Carlos Prueba;A c/ B\nJuan Carlos Prueba;C c/ D';
  const duda = ver(t, YA);
  assert.deepEqual(duda.causas.map((c) => c.estado), ['revisar', 'revisar']);
  const [si, no] = duda.causas[0].problemas[0].salidas!;
  const con = (s: typeof si) => ver(t, YA, { respuestas: Object.fromEntries([s.responder!]) });
  assert.equal(con(si).clientes[0].id, 'c1');
  assert.deepEqual([con(no).clientes.length, con(no).clientes[0].id, con(no).causas[1].estado], [1, null, 'lista']);
  // Mismo nombre y distinto documento: no se dan por el mismo.
  assert.equal(ver('Cliente;Carátula;DNI\nJuan Prueba;A c/ B;30000009', YA).causas[0].estado, 'revisar');
});

test('en la planilla, el mismo cliente escrito distinto es uno solo', () => {
  const r = ver('Cliente;Carátula;DNI;Teléfono\nMARTINEZ, ANA;A c/ B;;\nAna Martínez;C c/ D;28000001;2964\nAna Martinez;E c/ F;;');
  assert.equal(r.clientes.length, 1);
  assert.deepEqual([r.clientes[0].documento, r.clientes[0].telefono], ['28000001', '2964']);
  // Dos con el mismo nombre y distinto DNI son dos; la fila sin DNI se pregunta.
  const dos = ver('Cliente;Carátula;DNI\nAna M;A c/ B;28000001\nAna M;C c/ D;29000001\nAna M;E c/ F;');
  assert.deepEqual(dos.causas.map((c) => c.estado), ['lista', 'lista', 'revisar']);
  const parecidos = ver('Cliente;Carátula\nAna Martínez;A c/ B\nAna Luz Martínez;C c/ D');
  const [mismo] = parecidos.causas[1].problemas[0].salidas!;
  const junto = ver('Cliente;Carátula\nAna Martínez;A c/ B\nAna Luz Martínez;C c/ D', NADA, { respuestas: Object.fromEntries([mismo.responder!]) });
  assert.deepEqual([junto.clientes.length, junto.causas[1].cargar.cliente], [1, junto.causas[0].cargar.cliente]);
});

test('rol y contraparte salen de la carátula solo si el cliente está de un lado', () => {
  const { causas } = ver('Cliente;Carátula;Rol\nBeta SRL;Alfa c/ Beta SRL s/ cobro;\nGama;Uno c/ Dos s/ cobro;\nAlfa;Alfa c/ Beta s/ cobro;Demandado');
  assert.equal(causas[0].cargar.expediente!.rol_cliente, 'demandada');
  assert.equal(causas[0].cargar.contraparte, 'Alfa');
  assert.ok(causas[1].faltan.includes('rol'));
  assert.equal(causas[2].estado, 'revisar');
  const con = ver('Cliente;Carátula;Rol\nAlfa;Alfa c/ Beta s/ cobro;Demandado', NADA, { respuestas: { 'rol:2': 'demandada' } }).causas[0];
  assert.deepEqual([con.estado, con.cargar.expediente!.rol_cliente], ['lista', 'demandada']);
});

test('lo que no tiene lugar en la app queda en una nota', () => {
  const { causas } = ver('Cliente;Carátula;Monto;Abogado;Tipo;Etapa\nA;A c/ B;$ 1.500.000;Abogado 2;Ejecutivo;Prueba\nC;C c/ D;;;Daños;Archivado');
  assert.equal(causas[0].cargar.nota, 'De la planilla «causas.csv», fila 2:\nEtapa o estado: Prueba\nMonto: $ 1.500.000\nAbogado: Abogado 2');
  assert.deepEqual([causas[0].cargar.materia, causas[0].cargar.expediente!.tipo_proceso], ['Ejecutivo', 'ejecutivo']);
  assert.deepEqual([causas[1].cargar.etapa, causas[1].cargar.expediente!.estado], ['cerrado', 'archivado']);
});

test('números que Excel convirtió en fecha, provincias y el cliente único', () => {
  const [c] = ver('Cliente;Carátula;Número\nA;A c/ B;01/03/2026').causas;
  assert.deepEqual(c.problemas[0].salidas![0].editar, { numero: '3/2026' });
  assert.equal(leerJurisdiccion('Córdoba'), 'cordoba');
  assert.equal(leerJurisdiccion('Capital Federal'), null);
  assert.equal(ver('Cliente;Carátula;Jurisdicción\nA;A c/ B;Capital Federal').causas[0].estado, 'revisar');
  assert.equal(ver('Cliente;Carátula\nA;A c/ B', NADA, {}, { jurisdiccion: null }).causas[0].estado, 'revisar');
  assert.deepEqual(ver('Carátula;Número\nAlfa c/ Beta;1/2026').causas[0].problemas[0].salidas!.map((s) => s.etiqueta), ['Alfa', 'Beta']);
  assert.equal(ver('Carátula;Número\nAlfa c/ Beta;1/2026', NADA, {}, { clienteUnico: 'Alfa' }).causas[0].estado, 'lista');
});

test('solo se carga lo que está listo, y rápido aunque sean mil', () => {
  const r = ver('Cliente;Carátula\nA;A c/ B\n;C c/ D\nE;E c/ F', NADA, { afuera: [4] });
  assert.deepEqual([paraCargar(r).causas.length, paraCargar(r).clientes.map((c) => c.nombre)], [1, ['A']]);
  const filas = Array.from({ length: 1000 }, (_, i) => `Cliente ${i} Prueba;Cliente ${i} Prueba c/ Otro ${i} s/ cobro;${i}/2026`).join('\n');
  const t0 = performance.now();
  assert.equal(paraCargar(ver(`Cliente;Carátula;Número\n${filas}`)).causas.length, 1000);
  assert.ok(performance.now() - t0 < 2000, `${performance.now() - t0} ms`);
});
