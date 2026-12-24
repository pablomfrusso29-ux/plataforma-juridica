import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contraargumentosPorTraer, cuentaDeCotejo, estadoDelArgumento, fuentesDeArgumento, papelSugerido } from './argumentos';
import { agruparPorClase, avisoPlazoCorto, plazoCortoPorConfirmar, semaforo } from './tablero';
import type { Argumento, FuenteProblema, Problema } from './tipos';

const fuente = (id: string, extra: Partial<FuenteProblema> = {}) =>
  ({ id, clase: 'Fallos', titulo: id, url: 'https://ejemplo.gob.ar/x', fuente_id: null, fecha: null, orden: 0, decision: null, cotejada_el: null, posicion: 'a_favor', ...extra }) as FuenteProblema;
const argumento = (extra: Partial<Argumento> = {}): Argumento => ({
  id: 'a',
  problema_id: 'p',
  orden: 1,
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
