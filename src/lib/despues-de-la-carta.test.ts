import assert from 'node:assert/strict';
import { test } from 'node:test';

import { antesDeDemandar, comoDecirPlazo, escritoTrasLaCarta, guardarCarta, leerCarta, limiteParaContestar, nombreDeLaCarta, pasoDeLaCarta, plazosDelTexto, PREGUNTA_CARTA, seguimientoDe, type SeguimientoCarta } from './despues-de-la-carta';
import type { Problema } from './tipos';

const dias = (cantidad: number) => ({ cantidad, unidad: 'dias_habiles' as const });
const base: SeguimientoCarta = { mandado: '2027-01-04', constancia: false, recibido: null, plazo: null, limite: null, contestacion: null, monto: null, dijeron: null };

test('lee el plazo que puso el abogado en el texto', () => {
  assert.deepEqual(plazosDelTexto('Los intimo para que en el plazo de dos días hábiles me paguen la indemnización.'), [dias(2)]);
  assert.deepEqual(plazosDelTexto('INTIMO A UD. PLAZO DE DOS (2) DÍAS HÁBILES abone'), [dias(2)]);
  assert.deepEqual(plazosDelTexto('intímolo en 48 horas a pagar'), [{ cantidad: 48, unidad: 'horas' }]);
  assert.deepEqual(plazosDelTexto('en el término de cuarenta y ocho (48) horas hábiles'), [dias(2)]);
  assert.deepEqual(plazosDelTexto('en el plazo de 2 días hábiles pague y dentro de los 30 días corridos entregue'), [dias(2), { cantidad: 30, unidad: 'dias' }]);
  // Ni la jornada ni el horario son plazos.
  assert.deepEqual(plazosDelTexto('Intimo a registrar mi jornada real de 8 horas, de 14 a 22. Trabajé 30 días.'), []);
  assert.deepEqual(plazosDelTexto('Rechazo el despido.'), []);
  assert.equal(comoDecirPlazo(dias(1)), '1 día hábil');
  assert.equal(comoDecirPlazo({ cantidad: 48, unidad: 'horas' }), '48 horas');
});

test('cuenta desde el día siguiente, sin fines de semana, feriados ni feria', () => {
  // 7/1/2027 es jueves, en plena feria judicial: la carta corre igual.
  assert.equal(limiteParaContestar('2027-01-07', dias(2), 'tdf'), '2027-01-11');
  // 24 y 25 de marzo de 2027 (Memoria): el 24 no cuenta.
  assert.notEqual(limiteParaContestar('2027-03-23', dias(1), 'pba'), '2027-03-24');
  assert.equal(limiteParaContestar('2027-01-08', { cantidad: 48, unidad: 'horas' }, 'tdf'), '2027-01-10');
  assert.equal(limiteParaContestar('2027-01-07', dias(2), 'otra'), '2027-01-11');
});

test('lo que se guarda se lee igual, y es una frase para el abogado y la IA', () => {
  const todo: SeguimientoCarta = { ...base, constancia: true, recibido: '2027-01-07', plazo: dias(2), limite: '2027-01-11', contestacion: 'pago', monto: 1234567, dijeron: 'Que no deben las horas. Pagaron: $ 5.' };
  assert.deepEqual(leerCarta(guardarCarta(todo), base.mandado), todo);
  for (const x of [base, { ...base, recibido: '2027-01-07', plazo: { cantidad: 48, unidad: 'horas' as const }, limite: '2027-01-09', contestacion: 'nada' as const }, { ...todo, contestacion: 'oferta' as const, dijeron: null }, { ...todo, contestacion: 'rechazo' as const, monto: null }, { ...todo, plazo: { cantidad: 30, unidad: 'dias' as const } }]) assert.deepEqual(leerCarta(guardarCarta(x), base.mandado), x);
  assert.match(guardarCarta(todo), /^Se mandó el 04\/01\/2027\. Está la constancia del envío\. Lo recibieron el 07\/01\/2027\./);
});

test('si se mandó otra carta, lo de la anterior no vale', () => {
  const r = [{ pregunta: PREGUNTA_CARTA, respuesta: guardarCarta({ ...base, contestacion: 'rechazo' }) }];
  assert.equal(seguimientoDe(r, base.mandado).contestacion, 'rechazo');
  assert.deepEqual(seguimientoDe(r, '2027-02-01'), { ...base, mandado: '2027-02-01' });
});

test('al abrir el caso retoma donde quedó', () => {
  assert.equal(pasoDeLaCarta(null), 'listo');
  assert.equal(pasoDeLaCarta(base), 'recibieron');
  assert.equal(pasoDeLaCarta({ ...base, recibido: '2027-01-07' }), 'esperar');
  assert.equal(pasoDeLaCarta({ ...base, contestacion: 'rechazo' }), 'resultado');
});

test('después de la carta va el escrito del análisis o, si no hay, la demanda del que reclama', () => {
  const paso = (t: string, escrito: string | null) => ({ paso: t, escrito, detalle: '', cuando: 'proximos', opciones: [], solo_con: null });
  const p = (estrategia: unknown[], mas: object = {}) => ({ estrategia, decisiones: {}, plazo_sugerido: null, lado: 'particular', camino: 'accion_judicial', ...mas }) as unknown as Problema;
  const intimar = paso('Intimar', 'carta-documento');
  assert.deepEqual(escritoTrasLaCarta(p([intimar, paso('Demandar la indemnización', 'demanda')]), '2027-01-02'), { escrito: 'demanda', paso: 'Demandar la indemnización' });
  assert.equal(escritoTrasLaCarta(p([intimar]), '2027-01-02')?.escrito, 'demanda');
  assert.equal(escritoTrasLaCarta(p([intimar], { camino: 'contestacion_demanda' }), '2027-01-02'), null);
  assert.equal(escritoTrasLaCarta(p([intimar], { lado: 'administracion' }), '2027-01-02'), null);
  assert.equal(antesDeDemandar(p([intimar, paso('Pedir la conciliación laboral obligatoria', null)]), '2027-01-02'), 'Pedir la conciliación laboral obligatoria');
  assert.equal(antesDeDemandar(p([intimar]), '2027-01-02'), null);
});

test('la nombra como se llama', () => {
  assert.equal(nombreDeLaCarta('Telegrama laboral: rechazo del despido').conArticulo, 'el telegrama');
  assert.equal(nombreDeLaCarta('Carta documento o telegrama').nombre, 'carta documento');
});
