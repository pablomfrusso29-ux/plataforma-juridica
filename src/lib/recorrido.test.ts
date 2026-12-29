import assert from 'node:assert/strict';
import test from 'node:test';

import {
  documentosDelProblema,
  documentosPendientes,
  loConsigueElAbogado,
  pasoHecho,
  pasoParaRetomar,
  pasoPedido,
  relatoMasNuevo,
  sePuedeAbrir,
  type SituacionRecorrido,
} from './recorrido';

type P = NonNullable<SituacionRecorrido['problema']>;
const problema = (x: Partial<P> = {}): P => ({ id: 'p', estado: 'propuesto', tablero_estado: null, ...x });
const situacion = (p: P | null, x: Partial<SituacionRecorrido> = {}): SituacionRecorrido => ({
  hayMaterial: true, analizando: false, problemas: p ? [p] : [], problema: p, armando: false, faltan: 0, escritos: 0, presentado: false, ...x,
});
const abiertos = (s: SituacionRecorrido) => ([1, 2, 3, 4, 5] as const).filter((n) => sePuedeAbrir(n, s));
const hechos = (s: SituacionRecorrido) => ([1, 2, 3, 4, 5] as const).filter((n) => pasoHecho(n, s));

test('cada paso se habilita recién con el anterior', () => {
  assert.deepEqual(abiertos(situacion(null, { hayMaterial: false })), [1]);
  assert.deepEqual(abiertos(situacion(null)), [1]);
  assert.deepEqual(abiertos(situacion(problema())), [1, 2]);
  assert.deepEqual(abiertos(situacion(problema({ estado: 'aceptado' }))), [1, 2, 3, 4]);
  // Lo analizado antes de este recorrido no queda trabado.
  assert.deepEqual(abiertos(situacion(problema({ tablero_estado: 'listo' }))), [1, 2, 3, 4, 5]);
  // Un escrito hecho antes se puede abrir aunque se esté volviendo a analizar.
  assert.deepEqual(abiertos(situacion(problema({ estado: 'aceptado', tablero_estado: 'web' }), { escritos: 1 })), [1, 2, 3, 4, 5]);
});

test('retoma donde quedó', () => {
  assert.equal(pasoParaRetomar(situacion(null)), 1);
  assert.equal(pasoParaRetomar(situacion(null, { analizando: true })), 1);
  assert.equal(pasoParaRetomar(situacion(problema())), 2);
  const aceptado = problema({ estado: 'aceptado' });
  assert.equal(pasoParaRetomar(situacion(aceptado, { faltan: 3 })), 3);
  assert.equal(pasoParaRetomar(situacion({ ...aceptado, tablero_estado: 'web' }, { faltan: 3 })), 4);
  assert.equal(pasoParaRetomar(situacion({ ...aceptado, tablero_estado: 'listo' })), 4);
  assert.equal(pasoParaRetomar(situacion({ ...aceptado, tablero_estado: 'listo' }, { escritos: 1 })), 5);
});

test('los enlaces de antes llevan al paso que corresponde', () => {
  assert.equal(pasoPedido('2', undefined), 2);
  assert.equal(pasoPedido('9', undefined), null);
  assert.equal(pasoPedido(undefined, undefined), null);
  assert.equal(pasoPedido(undefined, 'saber'), 3);
  assert.equal(pasoPedido(undefined, 'argumentos'), 4);
  assert.equal(pasoPedido(undefined, 'hacer'), 4);
});

test('la barra marca lo hecho', () => {
  assert.deepEqual(hechos(situacion(null)), []);
  assert.deepEqual(hechos(situacion(problema())), [1]);
  const p = problema({ estado: 'aceptado' });
  assert.deepEqual(hechos(situacion(p, { faltan: 1 })), [1, 2]);
  assert.deepEqual(hechos(situacion({ ...p, tablero_estado: 'web' }, { faltan: 1, armando: true })), [1, 2, 3]);
  assert.deepEqual(hechos(situacion({ ...p, tablero_estado: 'listo' }, { escritos: 1 })), [1, 2, 3, 4]);
  assert.deepEqual(hechos(situacion({ ...p, tablero_estado: 'listo' }, { escritos: 1, presentado: true })), [1, 2, 3, 4, 5]);
});

test('separa lo que consigue el abogado de lo que trae el cliente', () => {
  assert.equal(loConsigueElAbogado('Pedido de vista del expediente administrativo completo'), true);
  assert.equal(loConsigueElAbogado('Recibos de sueldo desde octubre'), false);
  assert.equal(loConsigueElAbogado('Partida de nacimiento'), false);
});

test('reconoce la lista aunque empiece con «Que dice tener»', () => {
  const d = documentosDelProblema('Que dice tener: el certificado médico. A pedir: los recibos; la carta de despido.');
  assert.deepEqual(d, { tiene: 'El certificado médico', aPedir: ['Los recibos', 'La carta de despido'], nota: null });
});

test('avisa solo si el relato cambió después', () => {
  assert.equal(relatoMasNuevo({ relato_at: '2026-12-27T10:00:00Z' }, '2026-12-27T09:00:00Z'), true);
  assert.equal(relatoMasNuevo({ relato_at: '2026-12-27T10:00:00Z' }, '2026-12-27T11:00:00Z'), false);
  assert.equal(relatoMasNuevo({ relato_at: '2026-12-27T10:00:00Z' }, null), false);
  assert.equal(relatoMasNuevo({}, '2026-12-27T09:00:00Z'), false);
});

test('separa los documentos que hay que pedir', () => {
  const texto =
    'Tiene: la disposición con la constancia de recepción y la copia sellada del descargo. Hay que pedirle: la citación y el acta de la audiencia; los correos con el comprador; las constancias de las visitas (órdenes de servicio; informes) y sus datos; y la factura de venta. Conviene obtener copia del expediente.';
  const d = documentosDelProblema(texto);
  assert.equal(d.tiene, 'La disposición con la constancia de recepción y la copia sellada del descargo');
  assert.deepEqual(d.aPedir, [
    'La citación y el acta de la audiencia',
    'Los correos con el comprador',
    'Las constancias de las visitas (órdenes de servicio; informes) y sus datos',
    'La factura de venta',
  ]);
  assert.equal(d.nota, 'Conviene obtener copia del expediente.');
  assert.deepEqual(documentosPendientes({ documentos: texto, documentos_recibidos: ['Los correos con el comprador'] }).length, 3);
  assert.deepEqual(documentosDelProblema('A pedir:\n- El contrato\n- La póliza').aPedir, ['El contrato', 'La póliza']);
  assert.deepEqual(documentosDelProblema('Pedirle: contrato, póliza y denuncia.').aPedir, ['Contrato', 'Póliza y denuncia']);
});

test('si no reconoce la lista, no inventa renglones', () => {
  assert.deepEqual(documentosDelProblema('El cliente no trajo nada.'), { tiene: null, aPedir: [], nota: 'El cliente no trajo nada.' });
  assert.deepEqual(documentosDelProblema(null), { tiene: null, aPedir: [], nota: null });
});
