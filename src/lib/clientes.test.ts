import assert from 'node:assert/strict';
import { test } from 'node:test';

import { casosPorUrgencia, proximoDelCaso, type CasoDeLista } from './clientes';

const HOY = '2026-12-24';

const caso = (d: Partial<CasoDeLista> = {}): CasoDeLista => ({
  id: 'k', titulo: 'Caso', etapa: 'tramite', tipo: null, paso: null, pasos_hechos: [], fecha_inicio: '2026-12-01', materia: null, contraparte: null, resultado: null, fecha_cierre: null,
  expedientes: [], vencimientos: [], tareas: [], notas: [], entrevistas: [], ...d,
});
const vence = (titulo: string, fecha: string) => ({ titulo, fecha, norma: null });
const tarea = (titulo: string, created_at: string, fecha: string | null = null) => ({ titulo, fecha, created_at });

test('lo próximo es lo que vence antes, sea vencimiento o tarea con fecha', () => {
  const p = proximoDelCaso(caso({ vencimientos: [vence('B', '2026-12-30')], tareas: [tarea('A', '2026-12-01', '2026-12-28')] }), HOY);
  assert.equal(p.titulo, 'A');
  assert.equal(p.grupo, 'vence');
  assert.equal(p.urgente, false);
  assert.equal(p.cuando, 'Vence en 4 días, lunes 28 de diciembre');
});

test('lo que vence hoy o ya venció es urgente', () => {
  assert.equal(proximoDelCaso(caso({ vencimientos: [vence('x', HOY)] }), HOY).cuando, 'Vence hoy');
  const p = proximoDelCaso(caso({ vencimientos: [vence('x', '2026-12-21')] }), HOY);
  assert.equal(p.cuando, 'Venció hace 3 días');
  assert.equal(p.urgente, true);
});

test('sin fechas, manda la tarea más vieja', () => {
  const p = proximoDelCaso(caso({ etapa: 'intimacion', tareas: [tarea('Nueva', '2026-12-20'), tarea('Vieja', '2026-12-10')] }), HOY);
  assert.equal(p.grupo, 'hacer');
  assert.equal(p.titulo, 'Vieja');
});

test('sin nada por hacer, solo espera si la etapa depende de otro; cuenta desde el último movimiento', () => {
  const expedientes = [{ id: 'e', tipo: 'judicial' as const, numero: null, caratula: '', movimientos: [{ fecha: '2026-12-11', titulo: 'Telegrama' }] }];
  const espera = proximoDelCaso(caso({ etapa: 'intimacion', expedientes }), HOY);
  assert.equal(espera.grupo, 'espera');
  assert.equal(espera.dias, 13);
  assert.equal(proximoDelCaso(caso({ etapa: 'tramite', expedientes }), HOY).grupo, 'nada');
  assert.equal(proximoDelCaso(caso({ etapa: 'mediacion', fecha_inicio: '2026-12-30' }), HOY).dias, 0);
});

test('los casos cerrados no cuentan', () => {
  assert.deepEqual(casosPorUrgencia([caso({ etapa: 'cerrado', vencimientos: [vence('x', HOY)] })], HOY), []);
});
