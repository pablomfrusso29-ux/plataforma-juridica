import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AVISO_CONCURSO, desdeCuandoCorre, diasEscritos, preguntaQueFecha, sinAvisoElectronico, type QueFecha } from './electronica';
import type { JurisdiccionConPlazos } from '../plazos';

const corre = (jurisdiccion: JurisdiccionConPlazos, fecha: string, queFecha: QueFecha | null = 'disponible', mas = {}) =>
  desdeCuandoCorre({ jurisdiccion, fecha, electronica: true, queFecha, hoy: '2026-12-31', ...mas });
const fecha = (x: ReturnType<typeof corre>) => ('falta' in x ? x.falta : x.fecha);

test('Buenos Aires: el martes o viernes siguiente, nunca el mismo día', () => {
  assert.equal(fecha(corre('pba', '2026-09-07')), '2026-09-08'); // lunes → martes
  assert.equal(fecha(corre('pba', '2026-09-08')), '2026-09-11'); // martes → viernes
  assert.equal(fecha(corre('pba', '2026-09-11')), '2026-09-15'); // viernes → martes
  assert.equal(fecha(corre('pba', '2026-09-12')), '2026-09-15'); // sábado → martes
});

test('Buenos Aires: si el martes o viernes es feriado, el día hábil que sigue', () => {
  // El viernes 1/5/2026 es feriado: pasa al lunes 4.
  assert.equal(fecha(corre('pba', '2026-04-29')), '2026-05-04');
});

test('Córdoba: tres días hábiles, sin contar el fin de semana', () => {
  assert.equal(fecha(corre('cordoba', '2026-09-07')), '2026-09-10');
  assert.equal(fecha(corre('cordoba', '2026-09-10')), '2026-09-15');
});

test('Tierra del Fuego, Nación y Mendoza: el mismo día, con su norma', () => {
  for (const [j, norma] of [['tdf', '27/2020'], ['nacion', '31/2011'], ['mendoza', '21.149']] as const) {
    const x = corre(j, '2026-09-08', null);
    assert.equal(fecha(x), '2026-09-08');
    assert.ok('avisos' in x && x.avisos[0].includes(norma));
    assert.equal(preguntaQueFecha(j), false);
  }
});

test('Tierra del Fuego: la acordada no alcanza a concursos y quiebras', () => {
  for (const caratula of ['Comercio Sur s/ quiebra', 'Empresa Sur s/ concurso preventivo']) {
    assert.deepEqual(corre('tdf', '2026-09-08', null, { caratula }), { fecha: '2026-09-08', avisos: [AVISO_CONCURSO] });
  }
  const comun = corre('tdf', '2026-09-08', null, { caratula: 'Actora c/ Empresa s/ despido' });
  assert.ok('avisos' in comun && comun.avisos[0].includes('art. 21'));
  for (const ley of ['962', '90', '798', '887']) assert.ok('avisos' in comun && comun.avisos[1].includes(`Ley ${ley}`));
});

test('donde no da lo mismo, pregunta qué es la fecha en vez de suponerlo', () => {
  for (const j of ['pba', 'cordoba'] as const) {
    assert.ok(preguntaQueFecha(j));
    assert.ok('falta' in corre(j, '2026-09-08', null));
    assert.equal(fecha(corre(j, '2026-09-08', 'notificada')), '2026-09-08');
  }
});

test('en papel la fecha queda como está', () => {
  assert.deepEqual(corre('pba', '2026-09-08', null, { electronica: false }), { fecha: '2026-09-08', avisos: [] });
});

test('una fecha futura solo vale si es la de notificación de una electrónica', () => {
  const hoy = '2026-09-09';
  assert.ok('falta' in corre('pba', '2026-09-11', 'disponible', { hoy }));
  assert.equal(fecha(corre('pba', '2026-09-11', 'notificada', { hoy })), '2026-09-11');
  assert.ok('falta' in corre('nacion', '2026-09-11', null, { hoy }));
  assert.ok('falta' in corre('pba', '2026-09-11', 'notificada', { hoy, electronica: false }));
});

test('el plazo que menciona la cédula, solo si es uno', () => {
  assert.equal(diasEscritos('cinco (5) días'), 5);
  assert.equal(diasEscritos('por el término de quince días'), 15);
  assert.equal(diasEscritos('10 días hábiles'), 10);
  assert.equal(diasEscritos('cinco días para una parte y diez días para la otra'), null);
  assert.equal(diasEscritos('en el plazo de ley'), null);
});

test('saca solo el aviso de calcular la electrónica a mano', () => {
  assert.deepEqual(sinAvisoElectronico(['Si la notificación fue electrónica, …', 'Otro aviso']), ['Otro aviso']);
});
