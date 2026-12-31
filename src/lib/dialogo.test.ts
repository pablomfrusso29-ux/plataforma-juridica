import assert from 'node:assert/strict';
import { test } from 'node:test';

import { aplicarCambio, aplicarCambios, datosEn, diferencia, loQueQuedoViejo, numerar, parteQueCambia, porQueRehacer, prepararCambios, type CambioCrudo } from '../../supabase/functions/_shared/dialogo';
import { entradaConCache } from '../../supabase/functions/_shared/uso-con-cache';

import { creditosDe } from './saldoIA';

// Caso inventado.
const TEXTO = [
  'III. NEGATIVA',
  'Reconozco el depósito de $600.000 del 4 de diciembre de 2026 y el despido del 27 de noviembre de 2026.',
  'V. DEFENSAS',
  'El depósito de $600.000 debe descontarse. El despido fue el 27 de noviembre de 2026.',
  'Subtotal: $7.932.548. Menos el pago a cuenta del 4 de diciembre de 2026: $600.000. Total: $7.332.548.',
  'VII. PRUEBA',
  'Reconozco la constancia del depósito del 4 de diciembre de 2026.',
  'La carta documento es del 27 de noviembre de 2026.',
].join('\n\n');

const cambio = (parrafo: string, texto: string, accion: CambioCrudo['accion'] = 'reemplazar'): CambioCrudo => ({ parrafo, texto, accion, motivo: 'Prueba.' });
const DOS_PAGOS = [
  cambio('P4', 'Los depósitos de $600.000 del 4 de diciembre de 2026 y de $305.400 del 23 de diciembre de 2026 deben descontarse. El despido fue el 27 de noviembre de 2026.'),
  cambio('P5', 'Subtotal: $7.932.548. Menos los pagos a cuenta del 4 y del 23 de diciembre de 2026: $905.400. Total: $7.027.148.'),
];

test('numera los párrafos con texto y saltea los renglones en blanco', () => {
  assert.match(numerar(TEXTO), /^\[P1\] III\. NEGATIVA\n\n\[P2\] Reconozco/);
  assert.match(numerar(TEXTO), /\[P8\] La carta documento/);
});

test('entiende el número con o sin la P y descarta lo que no se puede aplicar', () => {
  const r = prepararCambios(TEXTO, [
    cambio('46', 'No existe.'),
    cambio('8', 'Uno.'),
    cambio('[P7]', '[P7] Dos.'),
    cambio('P7', 'Repetido.'),
    cambio('P1', 'III. NEGATIVA'),
    cambio('P3', '  '),
    cambio('capítulo V', 'Nada.'),
  ]);
  assert.deepEqual(
    r.map((c) => c.texto),
    ['Uno.', 'Dos.'],
  );
});

test('aplica varios cambios juntos y no toca el resto', () => {
  const cambios = prepararCambios(TEXTO, [cambio('P1', '', 'borrar'), cambio('P2', 'Sumado.', 'insertar_despues'), cambio('P2', 'Nuevo.'), cambio('P8', 'Último.')]);
  const r = aplicarCambios(TEXTO, cambios);
  assert.equal(r.sinLugar.length, 0);
  const original = TEXTO.split('\n\n');
  assert.deepEqual(r.texto.split('\n\n'), ['Nuevo.', 'Sumado.', ...original.slice(2, 7), 'Último.']);
});

test('si el abogado ya cambió ese párrafo, no lo pisa', () => {
  const [c] = prepararCambios(TEXTO, [cambio('P7', 'De la IA.')]);
  const corregido = TEXTO.replace('Reconozco la constancia', 'Desconozco la constancia');
  assert.equal(aplicarCambio(corregido, c), null);
  assert.deepEqual(aplicarCambios(corregido, [c]), { texto: corregido, sinLugar: [c] });
});

test('encuentra el párrafo aunque se haya corrido, y no confunde dos iguales', () => {
  const t = 'Igual.\n\nMedio.\n\nIgual.';
  const [c] = prepararCambios(t, [cambio('P3', 'Cambiado.')]);
  assert.equal(aplicarCambio(t, c), 'Igual.\n\nMedio.\n\nCambiado.');
  assert.equal(aplicarCambio(`Antes.\n\n${t}`, c), 'Antes.\n\nIgual.\n\nMedio.\n\nCambiado.');
  // Los dos, aceptados de a uno.
  const dos = prepararCambios(t, [cambio('P1', 'Uno.'), cambio('P3', 'Tres.')]);
  assert.equal(aplicarCambio(aplicarCambio(t, dos[0])!, dos[1]), 'Uno.\n\nMedio.\n\nTres.');
});

test('la diferencia rearma los dos textos', () => {
  const [a, b] = ['El depósito de $600.000 debe descontarse.', 'Los depósitos de $905.400 deben descontarse.'];
  const d = diferencia(a, b);
  const sin = (que: string) =>
    d
      .filter((x) => x.que !== que)
      .map((x) => x.texto)
      .join(' ');
  assert.equal(sin('entra'), a);
  assert.equal(sin('sale'), b);
  assert.deepEqual(diferencia(a, a), [{ que: 'igual', texto: a }]);
});

test('lee igual una fecha larga, una corta y dos con el mismo mes', () => {
  assert.deepEqual([...datosEn('el 4/12/2026')], ['4/12']);
  assert.deepEqual([...datosEn('el 4 y el 23 de diciembre de 2026')], ['4/12', '23/12']);
  assert.deepEqual([...datosEn('$ 1.200.000,50 el 1º de mayo')], ['$1.200.000', '1/5']);
});

test('avisa los párrafos que siguen hablando de un solo pago, y no los que nombran otra fecha', () => {
  const { texto } = aplicarCambios(TEXTO, prepararCambios(TEXTO, DOS_PAGOS));
  assert.deepEqual(
    loQueQuedoViejo(TEXTO, texto, { sumado: true }).map((v) => v.parrafo.slice(0, 24)),
    ['Reconozco el depósito de', 'Reconozco la constancia '],
  );
});

test('al corregir a mano avisa solo lo que se reemplazó', () => {
  const corregido = TEXTO.replace('Menos el pago a cuenta del 4 de diciembre de 2026: $600.000.', 'Menos el pago a cuenta del 4 de diciembre de 2026: $650.000.');
  assert.deepEqual(
    loQueQuedoViejo(TEXTO, corregido).map((v) => v.dato),
    ['$600.000', '$600.000'],
  );
  assert.deepEqual(loQueQuedoViejo(TEXTO, TEXTO), []);
  assert.deepEqual(loQueQuedoViejo(TEXTO, `${TEXTO}\n\nSuma un párrafo del 4 de diciembre de 2026.`), []);
});

test('avisa que conviene rehacer por lo central, por el tamaño o por el gasto', () => {
  const pocos = parteQueCambia(TEXTO, prepararCambios(TEXTO, [cambio('P8', 'Uno.')]));
  assert.ok(pocos > 0 && pocos < 1 / 3);
  const base = { alcance: 'varios' as const, parte: pocos, gastado: 1.9, rehacer: 4 };
  assert.equal(porQueRehacer(base), null);
  assert.match(porQueRehacer({ ...base, alcance: 'rehacer' }) ?? '', /central/);
  assert.match(porQueRehacer({ ...base, parte: 0.5 }) ?? '', /un tercio/);
  assert.match(porQueRehacer({ ...base, gastado: 3.3 }) ?? '', /casi lo mismo/);
});

test('el uso con lectura guardada descuenta lo que costó de verdad', () => {
  // Dos mensajes medidos el 31/12/2026: US$ 0,211162 y US$ 0,0433895, con lectura guardada una hora.
  const creditos = (modelo: string, salida: number, uso: Parameters<typeof entradaConCache>[1]) =>
    creditosDe({ created_at: '', tipo: 'analisis', cantidad: 0, modelo, tokens_entrada: entradaConCache(modelo, uso), tokens_salida: salida, busquedas_web: 0 }) * 0.14;
  const unaHora = (n: number) => ({ cache_creation_input_tokens: n, cache_creation: { ephemeral_1h_input_tokens: n } });
  assert.ok(Math.abs(creditos('claude-sonnet-5-6', 1135, { input_tokens: 36, ...unaHora(49935) }) - 0.211162) < 1e-5);
  assert.ok(Math.abs(creditos('claude-sonnet-5-6', 3336, { input_tokens: 4, cache_read_input_tokens: 49935, ...unaHora(1257) }) - 0.0433895) < 1e-5);
  assert.equal(entradaConCache('claude-haiku-5-5', { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 1000 }), 235);
  assert.equal(entradaConCache('claude-sonnet-5-6', { input_tokens: 10 }), 10);
});
