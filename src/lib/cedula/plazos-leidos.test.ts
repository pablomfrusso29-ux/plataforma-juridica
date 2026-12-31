import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PlazoIA } from '../../../supabase/functions/_shared/plazos-leidos';

import { regimenesDe } from '../plazos';
import { interpretarProveido } from '../proveido/proveido';
import { planDePlazos } from './plan-de-plazos';
import { conLosQueFaltan, esDeControl, leerPlazos, parteDe, plazosNombrados, resolverPlazo, todaviaNoContesta, type PlazoAgendable, type PlazoLeido, type RespuestaPlazo } from './plazos-leidos';

// Texto inventado, con la forma de un primer despacho.
const INFORME = 'Pídase a la presidencia del organismo demandado que envíe las actuaciones administrativas en el plazo de diez (10) días (art. 29 CCA).';
const CAUTELAR = 'De la medida cautelar pedida, traslado a la contraria por el plazo de tres (3) días, en los términos del art. 18 del CCA.';
const TEXTO = `Ushuaia, a los 3 días del mes de diciembre de 2026. ${INFORME} ${CAUTELAR} Notifíquese.`;
const ia = (mas: Partial<PlazoIA>): PlazoIA => ({ texto: '', que_hacer: 'Hacer algo', dias: 5, unidad: 'dias', fecha: '', obligado: 'demandada', quien: '', norma_citada: '', corre_desde: 'esta_notificacion', corre_desde_texto: '', regla_id: 'ninguna', ...mas });
const informe = ia({ texto: INFORME, que_hacer: 'Remitir las actuaciones administrativas', dias: 10, quien: 'la presidencia del organismo demandado', norma_citada: 'art. 29 CCA', corre_desde: 'otro_acto', corre_desde_texto: 'que el organismo recibe el oficio', regla_id: 'ca-expedientes-administrativos' });
const cautelar = ia({ texto: CAUTELAR, que_hacer: 'Contestar el traslado de la medida cautelar', dias: 3, quien: 'la parte demandada', norma_citada: 'art. 18 CCA', regla_id: 'ca-vista-cautelar' });

const HOY = '2026-12-10';
const contencioso = regimenesDe('tdf').find((r) => r.id === 'contencioso')!;
const c = { regimen: contencioso, notificacion: '2026-12-09', hoy: HOY };
const si = (p: PlazoLeido, mas: Partial<RespuestaPlazo> = {}): RespuestaPlazo => ({ queHacer: p.queHacer, parte: 'mia', dias: p.dias, desde: null, fecha: p.fecha, decision: 'agendar', ...mas });
const agendable = (r: ReturnType<typeof resolverPlazo>): PlazoAgendable => {
  assert.ok(r && 'plazo' in r, JSON.stringify(r));
  return r.plazo;
};

test('dos plazos del mismo acto: cada uno con su fecha y su norma, el que vence antes primero', () => {
  const [a, b] = leerPlazos([informe, cautelar]);
  assert.deepEqual(resolverPlazo(a, si(a), c), { falta: 'Poné desde cuándo corre «Remitir las actuaciones administrativas».' });
  const l = [agendable(resolverPlazo(a, si(a, { desde: '2026-12-10' }), c)), agendable(resolverPlazo(b, si(b), c))];
  const plan = planDePlazos(l, [], { proceso: 'contencioso', regimen: contencioso, hoy: HOY });
  assert.deepEqual(plan.vencimientos.map((v) => [v.titulo, v.fecha, v.plazo_dias, v.desde]), [
    ['Contestar el traslado de la medida cautelar', '2026-12-14', 3, '2026-12-09'],
    ['Remitir las actuaciones administrativas', '2027-02-10', 10, '2026-12-10'],
  ]);
  assert.match(plan.vencimientos[0].norma!, /Ley 133 \(TDF\), art\. 18/);
  assert.match(plan.vencimientos[1].norma!, /Ley 133 \(TDF\), art\. 29/);
  assert.equal(plan.escrito?.regla, 'ca-vista-cautelar');
  assert.ok(todaviaNoContesta([a, b]));
});

test('si la IA se saltea un plazo, el texto lo delata y hay que resolverlo', () => {
  const l = conLosQueFaltan(leerPlazos([informe]), [TEXTO], true);
  assert.deepEqual(l.map((p) => [p.dias, esDeControl(p)]), [[10, false], [3, true]]);
  assert.equal(l[1].texto, CAUTELAR);
  assert.ok('falta' in resolverPlazo(l[1], { ...si(l[1]), decision: null }, c)!);
  assert.equal(conLosQueFaltan(leerPlazos([informe, cautelar]), [TEXTO], true).length, 2);
});

test('dos plazos de los mismos días no se confunden', () => {
  const uno = 'Traslado a la actora por cinco días.';
  const dos = 'Intímese a la demandada a constituir domicilio en cinco (5) días.';
  assert.equal(conLosQueFaltan(leerPlazos([ia({ texto: uno })]), [`${uno} ${dos}`], true).length, 2);
});

test('en una cédula se controla contra lo que transcribió, sin repetir', () => {
  assert.equal(conLosQueFaltan(leerPlazos([cautelar]), [CAUTELAR, 'tres días', 'Pide un informe en diez días.', 'diez (10) días']).length, 2);
  // Con la versión anterior del servidor, un solo plazo sigue como siempre.
  assert.deepEqual(conLosQueFaltan([], ['traslado por cinco días', 'cinco (5) días']), []);
});

test('reconoce plazos en números y letras, y no toma las fechas', () => {
  assert.deepEqual(plazosNombrados('en 48 horas, por quince días, veinticuatro (24) horas').map((x) => [x.n, x.enDias]), [[48, false], [15, true], [24, false]]);
  assert.deepEqual(plazosNombrados('a los 3 días del mes de diciembre; todos los días; expte. 10/2026'), []);
});

test('de quién es el plazo depende de a quién representa el estudio', () => {
  const p = (obligado: PlazoLeido['obligado']) => ({ obligado });
  assert.equal(parteDe(p('demandada'), 'demandada'), 'mia');
  assert.equal(parteDe(p('demandada'), 'actora'), 'contraria');
  assert.equal(parteDe(p('demandada'), null), null);
  assert.equal(parteDe(p('demandada'), 'organismo'), null);
  assert.equal(parteDe(p('tercero'), 'actora'), 'otro');
  assert.equal(parteDe(p(null), 'actora'), null);
});

test('el que cumple otro se agenda diciendo quién, sin tareas para el estudio', () => {
  const [a] = leerPlazos([informe]);
  const v = agendable(resolverPlazo(a, si(a, { parte: 'contraria', desde: '2026-12-10' }), c));
  assert.equal(v.titulo, 'Remitir las actuaciones administrativas (lo cumple la presidencia del organismo demandado)');
  assert.deepEqual(planDePlazos([v], [], { proceso: 'contencioso', regimen: contencioso, hoy: HOY }).tareas, []);
});

test('lo que no se entiende no se descarta ni se adivina', () => {
  const [horas, sinDias, audiencia, raro] = leerPlazos([ia({ dias: 48, unidad: 'horas' }), ia({ dias: 0 }), ia({ dias: 0, unidad: 'fecha', fecha: '2027-03-10' }), ia({ regla_id: 'inventada', dias: 900 })]);
  assert.equal(horas.comoLoDice, '48 horas');
  for (const p of [horas, sinDias, raro]) assert.ok('falta' in resolverPlazo(p, si(p), c)!);
  assert.equal(raro.reglaId, null);
  assert.equal(agendable(resolverPlazo(audiencia, si(audiencia), c)).fecha, '2027-03-10');
  assert.equal(resolverPlazo(horas, si(horas, { decision: 'no' }), c), null);
  assert.deepEqual(resolverPlazo(sinDias, si(sinDias, { decision: 'despues' }), c), { tarea: 'Averiguar desde cuándo corre: Hacer algo' });
});

test('si el juez da otros días que la norma, valen los del juez y se avisa', () => {
  const [p] = leerPlazos([ia({ ...cautelar, dias: 2 })]);
  const v = agendable(resolverPlazo(p, si(p), c));
  assert.equal(v.plazo_dias, 2);
  assert.match(v.norma!, /^Plazo que fija el tribunal, que cita: art\. 18 CCA/);
  assert.match(v.avisos[0], /La norma da 3/);
});

test('un plazo cargado de otra justicia no se usa', () => {
  const [p] = leerPlazos([ia({ regla_id: 'cba-contestacion-ordinario', dias: 10 })]);
  assert.equal(p.reglaId, 'cba-contestacion-ordinario');
  assert.equal(agendable(resolverPlazo(p, si(p), c)).regla, null);
});

test('contestar la demanda trae también el plazo de las excepciones', () => {
  const [p] = leerPlazos([ia({ regla_id: 'ca-contestacion', dias: 30, que_hacer: 'Contestar la demanda' })]);
  const plan = planDePlazos([agendable(resolverPlazo(p, si(p), c))], [], { proceso: 'contencioso', regimen: contencioso, hoy: HOY });
  assert.deepEqual(plan.vencimientos.map((v) => v.plazo_dias), [15, 30]);
});

test('el proveído pegado muestra todos los plazos y no cita lo que no está', () => {
  const base = { tipo: 'providencia', fecha: '2026-12-03', titulo: 'Primer despacho', resumen: '', para_agendar: 'tres (3) días', paso: '', paso_estado: 'ninguno', paso_de: '', fragmentos: [], observaciones: '' };
  const p = interpretarProveido({ ...base, plazos: [informe, { ...cautelar, texto: 'frase inventada de tres (3) días' }] }, TEXTO, HOY);
  assert.deepEqual(p.plazos.map((x) => x.texto), [INFORME, '']);
  assert.equal(p.paraAgendar, null);
  // Con el servidor anterior también se ven los dos.
  assert.deepEqual(interpretarProveido(base, TEXTO, HOY).plazos.map((x) => x.dias), [10, 3]);
});
