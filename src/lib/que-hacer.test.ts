import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { fechaDelEncabezado, fechasLimite, loQueSigue, ordenarQueHacer, paraAgendar, pasosEnOrden } from './que-hacer';
import { semaforo } from './tablero';
import type { PasoGuardado, PlazoSugerido, Problema } from './tipos';

// Ejemplo inventado: multa de consumo notificada el 10/12/2026 que indicó diez días.
const HOY = '2026-12-24';
const plazo: PlazoSugerido = { regla_id: 'adm-apelacion-consumo', notificacion: '2026-12-10', motivo: null, dias_informados: 10 };
const opcion = (titulo: string, escrito: string | null) => ({
  titulo, requiere: 'Depósito', a_favor: 'x', en_contra: 'y', paso: `Paso de ${titulo}`, detalle: `Detalle de ${titulo}`, escrito,
});
const paso = (p: string, extra: Partial<PasoGuardado> = {}): PasoGuardado => ({
  paso: p, escrito: null, detalle: null, cuando: 'proximos', vence: false, decision: false, opciones: [], solo_con: null, ...extra,
});
const estrategia = [
  paso('Reunir la documentación', { cuando: 'ya' }),
  paso('Elegir con la clienta', { vence: true, decision: true, opciones: [opcion('Apelar', 'apelacion-sancion'), opcion('Pagar la mitad', 'nota')] }),
  paso('Pedir la suspensión', { solo_con: 'Apelar', escrito: 'pedido-suspension' }),
  paso('Controlar el archivo', { solo_con: 'Pagar la mitad' }),
  paso('Cuestionar el rechazo', { cuando: 'despues', decision: true, solo_con: 'Apelar' }),
];
const p = (extra: Partial<Problema> = {}) =>
  ({ id: 'p', titulo: 'Multa', estado: 'aceptado', urgencia: 'baja', plazo_sugerido: plazo, estrategia, decisiones: {}, ...extra }) as Problema;

test('muestra el plazo que indicó la notificación y el de la norma, con su origen', () => {
  const [informada, legal] = fechasLimite(p(), HOY);
  assert.deepEqual([informada.fecha, informada.vencida, informada.porConfirmar, informada.regla], ['2026-12-24', false, true, null]);
  assert.match(informada.origen, /10 días, según la notificación/);
  assert.deepEqual([legal.fecha, legal.vencida, legal.regla?.dias], ['2026-12-17', true, 5]);
  assert.match(legal.origen, /Ley 962/);
  // Sin días informados, o si son los mismos, queda solo el de la norma.
  assert.equal(fechasLimite(p({ plazo_sugerido: { ...plazo, dias_informados: 5 } }), HOY).length, 1);
  assert.equal(fechasLimite(p({ plazo_sugerido: { ...plazo, dias_informados: undefined } }), HOY).length, 1);
  assert.deepEqual(fechasLimite(p({ plazo_sugerido: null }), HOY), []);
  // El plazo de la Administración no apura al abogado.
  assert.deepEqual(fechasLimite(p({ plazo_sugerido: { regla_id: 'adm-silencio', notificacion: '2026-12-10', motivo: null } }), HOY), []);
});

test('el encabezado y el semáforo siguen al plazo informado cuando el legal venció', () => {
  assert.equal(fechaDelEncabezado([p()], HOY)?.fecha, '2026-12-24');
  assert.equal(semaforo([p()], HOY), 'rojo');
  assert.equal(fechaDelEncabezado([p()], '2026-12-28')?.fecha, '2026-12-24');
  assert.equal(fechaDelEncabezado([p({ estado: 'descartado' })], HOY), null);
});

test('va primero el paso que vence, aunque el análisis no lo haya marcado urgente', () => {
  const q = ordenarQueHacer(p(), HOY);
  assert.equal(q.primero?.paso, 'Elegir con la clienta');
  assert.deepEqual(q.grupos.map((g) => [g.id, g.pasos.map((x) => x.paso)]), [
    ['ya', ['Reunir la documentación']],
    ['proximos', ['Pedir la suspensión', 'Controlar el archivo']],
    ['despues', ['Cuestionar el rechazo']],
  ]);
  // Con el plazo lejos, manda lo que dijo el análisis.
  assert.equal(ordenarQueHacer(p(), '2026-12-10').primero?.paso, 'Reunir la documentación');
});

test('al elegir una opción, el paso pasa a ser el concreto y se van los de la otra', () => {
  const q = ordenarQueHacer(p({ decisiones: { 'Elegir con la clienta': 'Pagar la mitad' } }), HOY);
  assert.deepEqual(loQueSigue(q.primero!), { paso: 'Paso de Pagar la mitad', detalle: 'Detalle de Pagar la mitad', escrito: 'nota' });
  assert.deepEqual(q.grupos.flatMap((g) => g.pasos.map((x) => x.paso)), ['Reunir la documentación', 'Controlar el archivo']);
  assert.equal(pasosEnOrden(q).length, 3);
  // Una decisión de un análisis anterior no se aplica.
  assert.equal(ordenarQueHacer(p({ decisiones: { 'Elegir con la clienta': 'Otra' } }), HOY).primero?.elegida, null);
});

test('los tableros ya armados se ven como siempre, en su orden', () => {
  const q = ordenarQueHacer(p({ estrategia: ['Pedir el reglamento', { paso: 'Intimar', escrito: 'nota' }], decisiones: undefined }), HOY);
  assert.equal(q.primero, null);
  assert.deepEqual(q.grupos, []);
  assert.deepEqual(q.sinOrden.map((x) => x.paso), ['Pedir el reglamento', 'Intimar']);
});

test('al agendar usa la próxima fecha y solo pone la norma si la fija', () => {
  const { primero } = ordenarQueHacer(p(), HOY);
  assert.deepEqual(paraAgendar(primero!, p(), HOY), { titulo: 'Elegir con la clienta', fecha: '2026-12-24', calculado: null });
  const antes = paraAgendar(primero!, p(), '2026-12-15');
  assert.equal(antes.fecha, '2026-12-17');
  assert.match(antes.calculado?.norma ?? '', /Ley 962/);
  assert.equal(paraAgendar(primero!, p(), '2026-12-28').fecha, '2026-12-28');
});

test('el servidor pide y guarda los mismos datos de cada paso', () => {
  const servidor = readFileSync('supabase/functions/analizar-consulta/index.ts', 'utf8');
  for (const campo of ['paso', 'detalle', 'escrito', 'cuando', 'vence', 'decision', 'opciones', 'solo_con']) {
    assert.match(servidor, new RegExp(`   - ${campo}: `), campo);
  }
  assert.match(servidor, /enum: \['ya', 'proximos', 'despues'\]/);
  assert.match(servidor, /dias_informados: diasInformados/);
});
