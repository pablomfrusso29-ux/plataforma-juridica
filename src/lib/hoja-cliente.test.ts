import assert from 'node:assert/strict';
import { test } from 'node:test';

import { accionesDelAnalisis, huellaDelAnalisis, ordenarHoja, type SalidaDeLaHoja } from '../../supabase/functions/_shared/hoja-cliente';
import { caminoElegido, conHecho, conTexto, escritoDelCamino, hayQuePedirla, hojaParaImprimir, hojaVieja, mensajeDeLaHoja, plazoParaElCliente, requisitosDe, seccionesDelCliente, yaEsta, type HojaProblema } from './hoja-cliente';

const PAPELES = ['Recibos de sueldo', 'Informe de aportes', 'Carta documento del despido'];
const FUENTES = [
  { cita: 'Ley 20.744, art. 243', texto: 'El despido por justa causa dispuesto por el empleador deberá comunicarse por escrito, con expresión suficientemente clara de los motivos.' },
  { cita: 'Ley 162, art. 13', texto: 'Estarán exentas del pago de la tasa de justicia los trabajadores en relación de dependencia.', pasaje: 'Estarán exentas del pago de la tasa de justicia los trabajadores' },
];
const ESTRATEGIA = [
  { paso: 'Intimar el pago', escrito: 'carta-documento', opciones: [] },
  { paso: 'Cómo cerrar', escrito: null, opciones: [{ titulo: 'Demandar', escrito: 'demanda' }, { titulo: 'Arreglar', escrito: null }] },
];
const sin = { fuente: '', pasaje: '' };
const renglon = (x: object) => ({ titulo: 'Algo', detalle: '', al_cliente: '', ...sin, ...x });
const camino = (x: Partial<SalidaDeLaHoja['caminos'][number]>): SalidaDeLaHoja['caminos'][number] => ({ titulo: 'Intimar', marca: 'conviene', accion: 'A1', logra: 'Reclama.', pasos: ['Mandar'], imprescindible: [], ayuda: [], no_hace_falta: [], avisos: [], al_cliente: 'Podemos reclamar.', ...x });
const SALIDA: SalidaDeLaHoja = {
  requisitos: [
    { ref: 'R1', papel: 'P3', titulo: 'La carta del despido', para_que: 'Fija la causa.', al_cliente: 'La carta que te mandaron', fuente: 'F1', pasaje: 'deberá comunicarse por escrito, con expresión suficientemente clara' },
    { ref: 'R2', papel: '', titulo: 'Firmar la carta-poder', para_que: 'Para demandar.', al_cliente: '', fuente: 'F9', pasaje: 'inventado' },
    { ref: 'R3', papel: 'P2', titulo: 'Aportes', para_que: 'Ayuda. Lo manda el art. 999 de la Ley 11.111.', al_cliente: 'El informe de aportes.', ...sin },
  ],
  caminos: [
    camino({ titulo: 'Arreglar', marca: 'a_la_par', accion: 'A3' }),
    camino({
      imprescindible: ['R1', 'R2', 'R7'],
      ayuda: ['R3', 'R1'],
      no_hace_falta: [renglon({ titulo: 'Pagar la tasa', detalle: 'Está exento.', al_cliente: 'Pagar la tasa de justicia', fuente: 'F2', pasaje: 'esto no está en el texto de la ley' })],
      avisos: [renglon({ titulo: 'No firmes', al_cliente: 'No firmes nada. Vas a cobrar $5.000.000. Tarda 8 meses. Lo dice el art. 243.' })],
    }),
  ],
  por_confirmar: [{ titulo: 'Si hay mediación', detalle: 'La ley no lo aclara.', ...sin }],
};
const armar = (s = SALIDA) => ordenarHoja(s, { fuentes: FUENTES, acciones: accionesDelAnalisis(ESTRATEGIA), papeles: PAPELES, losConsigueElAbogado: (x) => x.startsWith('Informe'), material: `[F8] ${FUENTES.map((f) => `${f.cita} ${f.texto}`).join(' ')}` });
const HOJA = armar();
const P = { documentos_recibidos: [] as string[], plazo_sugerido: null };
const INTIMAR = 0;

test('las normas salen solo de las fuentes, con su texto', () => {
  const [carta, poder, aportes] = HOJA.requisitos;
  assert.deepEqual(carta.norma, { cita: 'Ley 20.744, art. 243', pasaje: 'deberá comunicarse por escrito, con expresión suficientemente clara' });
  assert.equal(poder.norma, null, 'una referencia que no existe queda sin norma');
  assert.equal(aportes.para_que, 'Ayuda.', 'la oración con una ley ajena se saca');
  // El pasaje que no está en el texto se cambia por el que eligió el análisis.
  assert.equal(HOJA.caminos[INTIMAR].no_hace_falta[0].norma?.pasaje, FUENTES[1].pasaje);
});

test('el que conviene va primero y queda unido al análisis', () => {
  assert.deepEqual(HOJA.caminos.map((c) => [c.titulo, c.marca]), [['Intimar', 'conviene'], ['Arreglar', 'a_la_par']]);
  assert.deepEqual(HOJA.caminos[0].accion, { paso: 'Intimar el pago', opcion: null, escrito: 'carta-documento' });
  assert.deepEqual(HOJA.caminos[1].accion, { paso: 'Cómo cerrar', opcion: 'Arreglar', escrito: null });
  const dos = armar({ ...SALIDA, caminos: [camino({}), camino({ titulo: 'Otro' })] });
  assert.deepEqual(dos.caminos.map((c) => c.marca), ['conviene', 'a_la_par']);
});

test('ningún papel del caso se pierde y nada se repite', () => {
  const c = HOJA.caminos[INTIMAR];
  assert.deepEqual(c.imprescindible.map((i) => HOJA.requisitos[i].titulo), ['La carta del despido', 'Firmar la carta-poder']);
  // Los recibos no los ubicó la IA: van en lo que ayuda.
  assert.deepEqual(c.ayuda.map((i) => HOJA.requisitos[i].titulo), ['Aportes', 'Recibos de sueldo']);
});

test('al cliente no le llegan plata, cifras sin respaldo, lo del abogado ni lo por confirmar', () => {
  assert.equal(HOJA.caminos[INTIMAR].avisos[0].al_cliente, 'No firmes nada.');
  const texto = mensajeDeLaHoja(seccionesDelCliente(P, HOJA, {}, INTIMAR, '2026-12-28'));
  assert.match(texto, /Sin esto no podemos avanzar:\n• La carta que te mandaron\.\n\nSi lo tenés, ayuda:\n• Recibos de sueldo\./);
  assert.doesNotMatch(texto, /aportes|carta-poder|mediación|\$/i);
});

test('lo tildado sale de la hoja: los papeles en la lista del caso, lo demás aparte', () => {
  const con = { ...P, documentos_recibidos: ['Carta documento del despido', 'Recibos de sueldo'] };
  assert.equal(seccionesDelCliente(con, HOJA, {}, INTIMAR, '2026-12-28').some((s) => s.id === 'traer'), false);
  const poder = HOJA.requisitos[1];
  const cambios = conHecho({}, poder.titulo, true);
  assert.equal(yaEsta(poder, P, cambios), true);
  assert.equal(yaEsta(poder, P, conHecho(cambios, poder.titulo, false)), false);
  assert.deepEqual(requisitosDe(HOJA, [0, 1], (r) => yaEsta(r, con, {})).map((r) => r.titulo), ['Firmar la carta-poder', 'La carta del despido']);
});

test('se corrige, se vuelve atrás y se saca una sección', () => {
  const corregida = conTexto({ sin: ['nofalta'] }, INTIMAR, 'puede', 'Lo mío <b>');
  const s = seccionesDelCliente(P, HOJA, corregida, INTIMAR, '2026-12-28');
  assert.equal(s[0].texto, 'Lo mío <b>');
  assert.equal(s[0].base, 'Podemos reclamar.');
  assert.doesNotMatch(mensajeDeLaHoja(s), /tasa de justicia/);
  assert.match(hojaParaImprimir(s), /Lo mío &lt;b&gt;/);
  assert.equal(seccionesDelCliente(P, HOJA, corregida, 1, '2026-12-28')[0].cambiada, false, 'es de ese camino solo');
  assert.equal(seccionesDelCliente(P, HOJA, conTexto(corregida, INTIMAR, 'puede', null), INTIMAR, '2026-12-28')[0].texto, 'Podemos reclamar.');
  assert.match(mensajeDeLaHoja(seccionesDelCliente(P, HOJA, { tarda: 'unos meses' }, INTIMAR, '2026-12-28')), /Cuánto puede tardar: unos meses\./);
});

test('el plazo que se le dice es el que calculó la app y todavía no venció', () => {
  const f = (fecha: string, vencida: boolean, porConfirmar = false) => ({ fecha, vencida, para: '', origen: '', porConfirmar, regla: null });
  assert.equal(plazoParaElCliente([f('2026-01-05', true)]), '');
  assert.match(plazoParaElCliente([f('2027-03-05', false)]), /^Hay un plazo que vence el 5 de marzo de 2027\./);
  assert.match(plazoParaElCliente([f('2027-03-05', false, true)]), /^Por las dudas/);
});

test('se pide sola si falta o quedó vieja, y no pisa lo corregido', () => {
  const p = { estrategia: [{ b: 1, a: 2 }], riesgos: [], hechos: 'x' };
  assert.equal(huellaDelAnalisis(p), huellaDelAnalisis({ ...p, estrategia: [{ a: 2, b: 1 }] }));
  const ahora = Date.parse('2026-12-28T12:00:00Z');
  const fila: HojaProblema = { problema_id: '1', estado: 'listo', error: null, iniciado_at: '2026-12-28T11:59:00Z', hecho_at: '2026-12-28T11:59:30Z', huella: huellaDelAnalisis(p), hoja: HOJA, cambios: {} };
  assert.equal(hayQuePedirla(null, p, ahora), true);
  assert.equal(hayQuePedirla(fila, p, ahora), false);
  const otro = { ...p, hechos: 'y' };
  assert.equal(hojaVieja(fila, otro), true);
  assert.equal(hayQuePedirla(fila, otro, ahora), true);
  assert.equal(hayQuePedirla({ ...fila, cambios: { textos: { '0-puede': 'mío' } } }, otro, ahora), false);
  assert.equal(hayQuePedirla({ ...fila, estado: 'generando', hoja: null }, p, ahora), false);
  assert.equal(hayQuePedirla({ ...fila, estado: 'generando', hoja: null }, p, ahora + 10 * 60_000), true);
  assert.equal(hayQuePedirla({ ...fila, estado: 'error' }, otro, ahora), false);
  // El camino elegido se retoma.
  assert.equal(escritoDelCamino(fila), null);
  assert.deepEqual(escritoDelCamino({ ...fila, cambios: { camino: 0 } }), { escrito: 'carta-documento', paso: 'Intimar el pago' });
  assert.equal(caminoElegido(HOJA, { camino: 9 }, null), 0);
});
