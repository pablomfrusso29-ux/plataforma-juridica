import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  asuntosDelCliente,
  clientesConAsuntos,
  filasCerradas,
  filasDeCasos,
  filtrarCasos,
  filtrarClientes,
  filtrarTarjetas,
  numerosDeCartera,
  ordenarCasos,
  otrasConsultas,
  pagoDelCliente,
  paraAtender,
  viaDelAsunto,
  type FiltrosDeCasos,
  type Honorarios,
  type OrdenDeCasos,
} from './asuntos';
import type { CasoDeLista, ClienteDeLista, ConsultaDeLista } from './clientes';
import type { AcuerdoHonorarios, Cobro } from './honorarios';

const HOY = '2026-12-24';

const caso = (d: Partial<CasoDeLista> = {}): CasoDeLista => ({
  id: 'k', titulo: 'Caso', etapa: 'tramite', tipo: null, paso: null, pasos_hechos: [], fecha_inicio: '2026-12-01', materia: null, contraparte: null, resultado: null, fecha_cierre: null,
  expedientes: [], vencimientos: [], tareas: [], notas: [], entrevistas: [], ...d,
});
type P = ConsultaDeLista['problemas'][number];
const problema = (d: Partial<P> = {}): P => ({
  id: 'p', estado: 'aceptado', caso_id: 'k', camino: 'accion_judicial', tablero_estado: null, documentos: null, documentos_recibidos: [], problema_escritos: [], ...d,
});
const consulta = (problemas: P[], d: Partial<ConsultaDeLista> = {}): ConsultaDeLista => ({ id: 'q', titulo: 'Consulta', fecha: HOY, analisis_estado: 'listo', caso_id: null, problemas, ...d });
const cliente = (nombre: string, casos: CasoDeLista[], consultas: ConsultaDeLista[] = [], documento: string | null = null) =>
  ({ id: nombre, nombre, documento, contacto: null, casos, consultas }) as unknown as ClienteDeLista;
const vence = (fecha: string) => ({ titulo: 'Contestar', fecha, norma: null });
const NADA: Honorarios = { acuerdos: [], cobros: [], registros: [] };
const acuerdo = (d: Partial<AcuerdoHonorarios>): AcuerdoHonorarios => ({
  id: 'a', cliente_id: 'A', caso_id: null, modalidad: 'abono', moneda: 'ARS', monto: 100, cuotas: null, horas_incluidas: null, consultas_incluidas: null, porcentaje: null,
  desde: '2026-12-01', hasta: null, notas: null, created_at: '', ...d,
});

test('un caso y su consulta son un solo asunto, que abre el recorrido donde quedó', () => {
  const c = cliente('A', [caso()], [consulta([problema()])]);
  const [a, ...resto] = asuntosDelCliente(c, HOY);
  assert.equal(resto.length, 0);
  assert.deepEqual(a.recorrido, { consultaId: 'q', problemaId: 'p' });
  assert.equal(a.paso, 'Paso 3 de 5 · Reunir');
  assert.deepEqual(otrasConsultas(c, [a]), []);
});

test('lo que mandó el cliente se abre en su pantalla y dice qué falta', () => {
  const con = (estado: NonNullable<ConsultaDeLista['contratos']>['estado'], representa: string | null) =>
    asuntosDelCliente(cliente('A', [], [consulta([], { contratos: { estado, representa } })]), HOY)[0];
  const listo = con('listo', 'Locadora');
  assert.deepEqual([listo.contrato, listo.recorrido, listo.via], [{ consultaId: 'q' }, null, 'contratos']);
  assert.equal(listo.proximo.titulo, 'Decidir los cambios y mandárselos');
  assert.equal(con('leyendo', null).proximo.grupo, 'espera');
  assert.equal(con('leido', null).proximo.titulo, 'Confirmar qué pide');
  assert.notEqual(con('leido', null).via, 'contratos');
});

test('el paso acompaña al análisis y a los escritos', () => {
  const paso = (p: Partial<P>) => asuntosDelCliente(cliente('A', [caso()], [consulta([problema(p)])]), HOY)[0].paso;
  assert.equal(paso({ tablero_estado: 'listo' }), 'Paso 4 de 5 · Evaluar');
  assert.equal(paso({ problema_escritos: [{ presentado_el: null }] }), 'Paso 5 de 5 · Actuar');
  assert.equal(paso({ problema_escritos: [{ presentado_el: HOY }] }), 'Escrito presentado');
});

test('una consulta sin caso también se ve; un caso cargado a mano abre la carpeta', () => {
  const l = asuntosDelCliente(cliente('A', [caso()], [consulta([problema({ estado: 'propuesto', caso_id: null })])]), HOY);
  assert.deepEqual(l.map((a) => [a.clave, a.paso, a.proximo.titulo]), [
    ['q-q', 'Paso 2 de 5 · Problemas', 'Validar el problema'],
    ['k-k', 'Juicio o trámite', 'Sin tareas ni vencimientos'],
  ]);
  assert.equal(l[1].recorrido, null);
});

test('la consulta de un caso cerrado no vuelve a la lista: queda entre las otras', () => {
  const c = cliente('A', [caso({ etapa: 'cerrado' })], [consulta([problema()])]);
  assert.deepEqual(asuntosDelCliente(c, HOY), []);
  assert.equal(otrasConsultas(c, []).length, 1);
});

test('la vía sale de dónde está hoy el caso y, si no, del camino propuesto', () => {
  const e = (tipo: 'judicial' | 'administrativo') => ({ id: 'e', tipo, numero: null, caratula: '', movimientos: [] });
  assert.equal(viaDelAsunto(caso({ expedientes: [e('administrativo'), e('judicial')] }), null), 'judicial');
  assert.equal(viaDelAsunto(caso({ etapa: 'mediacion' }), 'accion_judicial'), 'extrajudicial');
  assert.equal(viaDelAsunto(caso({ tipo: 'sumario' }), null), 'administrativo');
  assert.equal(viaDelAsunto(null, 'tramite_administrativo'), 'administrativo');
  assert.equal(viaDelAsunto(caso(), 'otro'), null);
});

test('los contratos tienen su vía, hasta que se intima o hay expediente', () => {
  assert.equal(viaDelAsunto(null, 'negociacion_contractual'), 'contratos');
  assert.equal(viaDelAsunto(caso({ etapa: 'negociacion' }), 'negociacion_contractual'), 'contratos');
  assert.equal(viaDelAsunto(caso({ etapa: 'negociacion' }), 'intimacion'), 'extrajudicial');
  assert.equal(viaDelAsunto(caso({ etapa: 'intimacion' }), 'negociacion_contractual'), 'extrajudicial');
  assert.equal(viaDelAsunto(caso({ materia: ' Contratos ' }), null), 'contratos');
  assert.equal(viaDelAsunto(caso({ materia: 'Contrato de trabajo' }), null), null);
  assert.equal(viaDelAsunto(caso({ materia: 'Contratos', tipo: 'juicio' }), null), 'judicial');
});

test('los clientes van por urgencia y al final los que no tienen nada abierto', () => {
  const l = clientesConAsuntos(
    [cliente('Sin nada', []), cliente('Después', [caso({ vencimientos: [vence('2026-12-30')] })]), cliente('Quieto', [caso()]), cliente('Hoy', [caso({ vencimientos: [vence(HOY)] })])],
    NADA,
    HOY,
  );
  assert.deepEqual(l.map((x) => x.cliente.nombre), ['Hoy', 'Después', 'Quieto', 'Sin nada']);
});

const filtro = (l: ReturnType<typeof clientesConAsuntos>, f: Partial<FiltrosDeCasos>) =>
  filtrarCasos(filasDeCasos(l), filasCerradas(l), { busqueda: '', mostrar: 'todos', via: null, ...f }, HOY).map((x) => x.asunto.clave);

test('los casos se filtran por lo que apura, lo que falta, la vía y los cerrados', () => {
  const l = clientesConAsuntos(
    [
      cliente('A', [caso({ id: 'ya', vencimientos: [vence('2026-12-31')] }), caso({ id: 'lejos', etapa: 'mediacion', fecha_inicio: '2026-11-24', vencimientos: [vence('2027-01-01')] })]),
      cliente('B', [caso(), caso({ id: 'viejo', etapa: 'cerrado', fecha_cierre: '2026-05-01' })], [consulta([problema({ documentos: 'Hay que pedirle: recibos; contrato', documentos_recibidos: ['Recibos'] })])]),
    ],
    NADA,
    HOY,
  );
  assert.deepEqual(filtro(l, { mostrar: 'vence' }), ['k-ya']);
  assert.deepEqual(filtro(l, { mostrar: 'documentos' }), ['k-k']);
  assert.deepEqual(filtro(l, { mostrar: 'quietos' }), ['k-lejos']);
  assert.deepEqual(filtro(l, { mostrar: 'cerrados' }), ['k-viejo']);
  assert.deepEqual(filtro(l, { via: 'extrajudicial' }), ['k-lejos']);
});

test('busca por palabras sueltas, sin acentos, en el caso, el cliente y el expediente', () => {
  const e = [{ id: 'e', tipo: 'judicial' as const, numero: '123/2026', caratula: '', movimientos: [] }];
  const l = clientesConAsuntos([cliente('Empleada Uno', [caso({ id: '1', titulo: 'Cesantía', expedientes: e }), caso({ id: '2', titulo: 'Alquiler' })], [], '30-11111111-9')], NADA, HOY);
  assert.deepEqual(filtro(l, { busqueda: 'CESANTIA empleada' }), ['k-1']);
  assert.deepEqual(filtro(l, { busqueda: '123/' }), ['k-1']);
  assert.deepEqual(filtro(l, { busqueda: '30111111119' }).length, 2);
  assert.deepEqual(filtro(l, { busqueda: 'despido' }), []);
  assert.equal(filtrarClientes(l, 'uno', 'todos').length, 1);
  assert.equal(filtrarClientes(l, 'alquiler', 'todos').length, 0);
});

test('se ordenan por urgencia, por cliente o por los que llevan más tiempo quietos', () => {
  const l = clientesConAsuntos([cliente('Z', [caso({ id: 'z', vencimientos: [vence(HOY)] })]), cliente('Á', [caso({ id: 'a', fecha_inicio: '2026-10-01' })])], NADA, HOY);
  const orden = (o: OrdenDeCasos) => ordenarCasos(filasDeCasos(l), o).map((x) => x.asunto.clave);
  assert.deepEqual([orden('urgencia'), orden('cliente'), orden('quietos')], [['k-z', 'k-a'], ['k-a', 'k-z'], ['k-a', 'k-z']]);
});

test('para atender: con pocos casos va todo; con muchos, solo lo que apura', () => {
  const quietos = (n: number) => Array.from({ length: n }, (_, i) => caso({ id: `q${i}` }));
  const con = (n: number) => clientesConAsuntos([cliente('A', [caso({ vencimientos: [vence(HOY)] }), ...quietos(n)]), cliente('B', [])], NADA, HOY);
  assert.equal(paraAtender(con(5), HOY).length, 2);
  assert.deepEqual(paraAtender(con(30), HOY).map((x) => x.asuntos.length), [1]);
});

test('cómo paga: debe, está al día o todavía no hay nada para cobrar', () => {
  const c = cliente('A', [], [consulta([])]);
  const cobro = { cliente_id: 'A', fecha: HOY, monto: 100, moneda: 'ARS' } as Cobro;
  const abono = acuerdo({ consultas_incluidas: 8, horas_incluidas: 5 });
  const debe = pagoDelCliente(c, { ...NADA, acuerdos: [abono] }, '2026-12');
  assert.deepEqual(debe, { modalidades: ['Abono mensual'], abonado: true, estado: 'debe', saldo: { ARS: 100 }, consumo: 'Abono del mes: 1 de 8 consultas y 0 de 5 horas' });
  assert.equal(pagoDelCliente(c, { ...NADA, acuerdos: [abono], cobros: [cobro] }, '2026-12').estado, 'al_dia');
  assert.equal(pagoDelCliente(c, { ...NADA, acuerdos: [acuerdo({ modalidad: 'cuota_litis', monto: null, porcentaje: 20 })] }, '2026-12').estado, null);
  // Los honorarios de otro cliente no cuentan.
  assert.deepEqual(pagoDelCliente(cliente('B', []), { ...NADA, acuerdos: [abono] }, '2026-12').modalidades, []);
});

test('los números de arriba: abonos, vías, saldos por moneda y lo cobrado en el mes', () => {
  const cobro = (cliente_id: string, monto: number, fecha = HOY) => ({ cliente_id, fecha, monto, moneda: 'ARS' }) as Cobro;
  const h: Honorarios = {
    ...NADA,
    acuerdos: [acuerdo({}), acuerdo({ cliente_id: 'B' }), acuerdo({ cliente_id: 'C', modalidad: 'caso', moneda: 'USD', monto: 50 })],
    // A pagó de más; eso no baja lo que deben los otros.
    cobros: [cobro('A', 130), cobro('A', 20, '2026-11-30')],
  };
  const l = clientesConAsuntos([cliente('A', [caso({ etapa: 'mediacion' })]), cliente('B', [caso({ tipo: 'juicio' }), caso({ id: 'k2' })]), cliente('C', [])], h, HOY);
  const n = numerosDeCartera(l, h.cobros, '2026-12');
  assert.deepEqual([n.abonados, n.abonadosAlDia, n.conSaldo, n.abiertos], [2, 1, 2, 3]);
  assert.deepEqual(n.porVia, { judicial: 1, administrativo: 0, extrajudicial: 1, contratos: 0, sin_via: 1 });
  assert.deepEqual([n.saldo, n.cobrado], [{ ARS: 100, USD: 50 }, { ARS: 130 }]);

  const quedan = (f: Partial<Parameters<typeof filtrarTarjetas>[1]>) =>
    filtrarTarjetas(l, { tipo: null, via: null, cobro: null, ...f }).map((x) => `${x.cliente.nombre}${x.asuntos.length}`).sort();
  assert.deepEqual(quedan({}), ['A1', 'B2', 'C0']);
  assert.deepEqual(quedan({ tipo: 'puntual' }), ['C0']);
  assert.deepEqual(quedan({ via: 'judicial' }), ['B1']);
  assert.deepEqual(quedan({ tipo: 'abonado', cobro: 'al_dia' }), ['A1']);
  assert.deepEqual(filtrarClientes(l, '', 'puntuales').map((x) => x.cliente.nombre), ['C']);
});

test('dos casos con títulos parecidos dicen cuándo se empezaron y si tienen escritos', () => {
  const a = consulta([problema({ caso_id: null, estado: 'propuesto', problema_escritos: [{ presentado_el: null }, { presentado_el: null }] })], { id: 'a', titulo: 'Cuota alimentaria para el hijo; compensación por la convivencia', created_at: '2026-12-20T15:30:00Z' });
  const b = consulta([], { id: 'b', titulo: 'Cuota alimentaria del hijo y compensación económica', created_at: '2026-12-21T12:00:00Z' });
  const c = consulta([], { id: 'c', titulo: 'Despido sin causa' });
  const de = (id: string, qs: ConsultaDeLista[]) => asuntosDelCliente(cliente('A', [], qs), HOY).find((x) => x.clave === `q-${id}`)!.seDistingue;
  assert.match(de('a', [a, b, c])!, /^Empezado el 20\/12\/2026 a las \d\d:30 · 2 escritos$/);
  assert.match(de('b', [a, b, c])!, /sin escritos$/);
  assert.equal(de('c', [a, b, c]), undefined);
  assert.equal(de('a', [a, c]), undefined);
});
