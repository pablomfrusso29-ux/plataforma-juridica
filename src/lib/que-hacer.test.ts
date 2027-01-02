import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { escritoQueSigue, fechaDelEncabezado, fechasLimite, loQueSigue, ordenarQueHacer, paraAgendar, pasosEnOrden, plazoParaAgendar, POR_CONFIRMAR, yaAgendado } from './que-hacer';
import { semaforo } from './tablero';
import type { PasoGuardado, PlazoSugerido, Problema } from './tipos';

// Ejemplo inventado: multa de consumo notificada el 10/12/2026 que indicó diez días.
const HOY = '2026-12-24';
const plazo: PlazoSugerido = { regla_id: 'adm-apelacion-consumo', notificacion: '2026-12-10', motivo: null, dias_informados: 10 };
const opcion = (titulo: string, escrito: string | null) => ({
  titulo, requiere: 'Depósito', a_favor: 'x', en_contra: 'y', paso: `Paso de ${titulo}`, detalle: `Detalle de ${titulo}`, pasos: [`Primero de ${titulo}`, `Segundo de ${titulo}`], escrito,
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
  assert.deepEqual(loQueSigue(q.primero!), { paso: 'Paso de Pagar la mitad', detalle: 'Detalle de Pagar la mitad', pasos: ['Primero de Pagar la mitad', 'Segundo de Pagar la mitad'], escrito: 'nota' });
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
  assert.deepEqual(paraAgendar(primero!, p(), HOY), { titulo: `Elegir con la clienta${POR_CONFIRMAR}`, fecha: '2026-12-24', calculado: null });
  const antes = paraAgendar(primero!, p(), '2026-12-15');
  assert.equal(antes.fecha, '2026-12-17');
  assert.match(antes.fecha ? (antes.calculado?.norma ?? '') : '', /Ley 962/);
});

test('con todos los plazos vencidos no agenda para hoy', () => {
  const despues = '2026-12-28';
  const { primero } = ordenarQueHacer(p(), despues);
  // La misma fecha que muestra el encabezado del análisis.
  const agendado = paraAgendar(primero!, p(), despues);
  assert.deepEqual(agendado, { titulo: `Elegir con la clienta${POR_CONFIRMAR}`, fecha: '2026-12-24', calculado: null });
  assert.equal(agendado.fecha, fechaDelEncabezado([p()], despues)?.fecha);
  assert.ok(yaAgendado([agendado.titulo], primero!));
  // Si la fecha la fija la norma, la lleva aunque haya vencido.
  const legal = paraAgendar(primero!, p({ plazo_sugerido: { ...plazo, dias_informados: 5 } }), despues);
  assert.ok(legal.fecha !== null);
  assert.equal(legal.fecha, '2026-12-17');
  assert.match(legal.calculado?.norma ?? '', /Ley 962/);
  // Lo que no cumple el plazo, o no tiene ninguno, va como tarea sin fecha.
  const reunir = pasosEnOrden(ordenarQueHacer(p(), despues)).find((x) => x.paso.paso === 'Reunir la documentación')!.paso;
  assert.deepEqual(paraAgendar(reunir, p(), despues), { titulo: 'Reunir la documentación', fecha: null });
  assert.equal(paraAgendar(primero!, p({ plazo_sugerido: null }), despues).fecha, null);
});

test('al aceptar el problema se agenda el paso que vence, con su norma', () => {
  // Desde el 15/12 corre primero el plazo de la norma.
  const legal = plazoParaAgendar(p({ plazo_sugerido: { ...plazo, dias_informados: 5 } }), [], '2026-12-15');
  assert.ok(legal && legal !== 'ya-esta');
  assert.deepEqual([legal.titulo, legal.fecha, legal.calculado?.plazo_dias], ['Elegir con la clienta', '2026-12-17', 5]);
  assert.match(legal.calculado!.norma, /Ley 962/);
  // El que solo indicó la notificación va sin norma y avisa que falta confirmarlo.
  assert.deepEqual(plazoParaAgendar(p(), [], HOY), { titulo: `Elegir con la clienta${POR_CONFIRMAR}`, fecha: '2026-12-24', calculado: null });
  // Si ningún paso cumple el plazo, el vencimiento se agenda igual.
  const sinPaso = plazoParaAgendar(p({ estrategia: [paso('Reunir la documentación')] }), [], '2026-12-15');
  assert.ok(sinPaso && sinPaso !== 'ya-esta' && sinPaso.titulo.startsWith('Vence el plazo: Multa'));
});

test('no agenda dos veces ni inventa una fecha', () => {
  assert.equal(plazoParaAgendar(p(), [{ titulo: 'Elegir con la clienta', fecha: '2026-12-24', plazo_dias: null }], HOY), 'ya-esta');
  const deLaCedula = { titulo: 'Contestar', fecha: '2026-12-17', plazo_dias: 5 };
  const pide = p({ plazo_sugerido: { ...plazo, dias_informados: 5 } });
  assert.equal(plazoParaAgendar(pide, [deLaCedula], '2026-12-15'), 'ya-esta', 'lo agendó la cédula con otro título');
  assert.notEqual(plazoParaAgendar(pide, [{ ...deLaCedula, fecha: '2027-03-01' }], '2026-12-15'), 'ya-esta');
  assert.equal(plazoParaAgendar(p(), [], '2026-12-28'), null, 'ya vencieron todas');
  assert.equal(plazoParaAgendar(p({ plazo_sugerido: null }), [], HOY), null);
  // El tablero lo muestra como agendado aunque después se elija una opción.
  const { primero } = ordenarQueHacer(p({ decisiones: { 'Elegir con la clienta': 'Apelar' } }), HOY);
  assert.ok(yaAgendado([`Elegir con la clienta${POR_CONFIRMAR}`], primero!));
  assert.ok(!yaAgendado(['Otra cosa'], primero!));
});

test('el servidor pide y guarda los mismos datos de cada paso', () => {
  const servidor = readFileSync('supabase/functions/analizar-consulta/index.ts', 'utf8');
  for (const campo of ['paso', 'detalle', 'escrito', 'cuando', 'vence', 'decision', 'opciones', 'solo_con']) {
    assert.match(servidor, new RegExp(`   - ${campo}: `), campo);
  }
  assert.match(servidor, /enum: \['ya', 'proximos', 'despues'\]/);
  assert.match(servidor, /dias_informados: Number\.isInteger\(dias\)/);
});

test('sugiere el escrito que toca, según lo que se decidió', () => {
  // Sin elegir todavía entre apelar y pagar, no se adelanta.
  assert.equal(escritoQueSigue(p(), HOY), null);
  assert.deepEqual(escritoQueSigue(p({ decisiones: { 'Elegir con la clienta': 'Apelar' } }), HOY), { escrito: 'apelacion-sancion', paso: 'Paso de Apelar' });
  assert.equal(escritoQueSigue(p({ decisiones: { 'Elegir con la clienta': 'Pagar la mitad' } }), HOY)?.escrito, 'nota');
  // Los pasos sin escrito se saltean; sin ninguno, no hay sugerencia.
  const simple = [paso('Reunir documentos', { cuando: 'ya' }), paso('Intimar', { escrito: 'carta-documento' })];
  assert.equal(escritoQueSigue(p({ estrategia: simple }), HOY)?.escrito, 'carta-documento');
  assert.equal(escritoQueSigue(p({ estrategia: [simple[0]] }), HOY), null);
  assert.equal(escritoQueSigue(p({ estrategia: [] }), HOY), null);
});

test('cada salida trae sus pasos en orden, y los análisis viejos siguen andando', () => {
  const { primero } = ordenarQueHacer(p({ decisiones: { 'Elegir con la clienta': 'Apelar' } }), HOY);
  assert.deepEqual(loQueSigue(primero!).pasos, ['Primero de Apelar', 'Segundo de Apelar']);
  const viejas = estrategia.map((x) => ({ ...x, opciones: (x.opciones ?? []).map(({ pasos: _, ...o }) => o) })) as unknown as typeof estrategia;
  const viejo = ordenarQueHacer(p({ estrategia: viejas, decisiones: { 'Elegir con la clienta': 'Apelar' } }), HOY);
  assert.deepEqual(loQueSigue(viejo.primero!).pasos, []);
});

test('el escrito principal del análisis va antes que una nota', () => {
  const pasos = [paso('Avisar al hermano', { escrito: 'nota' }), paso('Iniciar la sucesión', { escrito: 'demanda' })];
  const x = (escrito_sugerido: string | null, estrategia = pasos) => escritoQueSigue({ ...p({ estrategia }), escrito_sugerido }, HOY)?.escrito;
  assert.equal(x('demanda'), 'demanda');
  assert.equal(x(null), 'nota');
  assert.equal(x('recurso-jerarquico'), 'nota');
  assert.equal(x('carta-documento-intimacion', [pasos[0], paso('Intimar', { escrito: 'carta-documento' })]), 'carta-documento');
  // Lo que cumple un plazo no se saltea.
  assert.equal(x('demanda', [paso('Contestar', { escrito: 'nota', vence: true }), pasos[1]]), 'nota');
});

test('en un amparo, ir al juez se decide antes que el recurso administrativo', () => {
  const recurso = paso('Presentar reconsideración', { escrito: 'recurso-reconsideracion', vence: true, cuando: 'ya' });
  const decidir = paso('Decidir el amparo', { decision: true, cuando: 'ya', opciones: [opcion('Amparar ya', 'demanda'), opcion('Acordar', 'nota')] });
  const caso = (titulo: string, decisiones = {}) => ({ ...p({ titulo, decisiones, estrategia: [recurso, decidir] }) });
  const obra = 'Corte de la cobertura de salud';
  assert.equal(escritoQueSigue(caso(obra), HOY), null);
  assert.equal(escritoQueSigue(caso(obra, { 'Decidir el amparo': 'Amparar ya' }), HOY)?.escrito, 'demanda');
  assert.equal(escritoQueSigue(caso('Multa'), HOY)?.escrito, 'recurso-reconsideracion');
});
