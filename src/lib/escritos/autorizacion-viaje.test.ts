import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatoCorto, hoyISO, sumarDias } from '../fechas';
import {
  armarNota,
  armarPedido,
  avisosDeLaNota,
  avisosDelPedido,
  BLOQUES,
  CAMPOS,
  CAMPOS_NOTA,
  esDeViaje,
  NORMAS,
  seleccionPropuesta,
  type Seleccion,
} from './autorizacion-viaje';
import type { Armado, Valores } from './bloques';

const HOY = hoyISO();
const en = (dias: number) => formatoCorto(sumarDias(HOY, dias));
const haceAnios = (n: number) => `01/01/${Number(HOY.slice(0, 4)) - n}`;

/** Caso inventado. */
const NOTA: Valores = {
  cliente: 'Progenitora A', documento: '10.000.001', otra_parte: 'Progenitor B', hijo: 'Niña Ejemplo', hijo_como: 'la hija',
  recorrido: 'Sale del país', destino: 'Santiago, Chile', salida: en(20), regreso: en(30), acompana: 'su madre', motivo: 'vacaciones', alojamiento: 'Calle Cinco 500',
  nota_lugar: 'Ushuaia, 4 de enero', contacto_medio: 'videollamada', autoriza_ante: 'un escribano', limite: en(10),
};
const CASO: Valores = {
  ...NOTA, domicilio_real: 'Calle Uno 100', domicilio_otra: 'Calle Dos 200', letrado: 'Letrada C', matricula: '000', domicilio: 'Calle Tres 300',
  hijo_dni: '50.000.001', nacimiento: haceAnios(9), ciudad: 'Ushuaia', prueba_opinion: 'la nota que firmó', prueba_viaje: 'la reserva',
  consentimiento: 'Se negó', negativa_fecha: en(-5), negativa_motivo: 'no está de acuerdo con el destino', pedido_fecha: en(-9), gestiones: 'consultas a su familia',
  prueba_consentimiento: 'los mensajes', beneficio: 'ver a sus abuelos', prueba_beneficio: 'la invitación', arraigo: 'su escuela', prueba_arraigo: 'la constancia de la escuela',
  contacto_dias: 'martes a las 19', contacto_compensa: 'con dos fines de semana', amplia_motivos: 'torneos', amplia_perjuicio: 'le hizo perder dos', prueba_amplia: 'las inscripciones',
  oficio_a: 'la escuela', oficio_sobre: 'su asistencia', testigos: 'Testigo D', testigos_sobre: 'el viaje',
};
const CONSENTIMIENTOS = ['Se negó', 'No contestó', 'No se sabe dónde está'];
const SELECCIONES = Array.from({ length: 2 ** BLOQUES.length }, (_, n) => Object.fromEntries(BLOQUES.map((b, i) => [b.id, !!(n & (1 << i))])) as Seleccion);
const TODOS = SELECCIONES.at(-1)!;
/** Cada selección, con cada motivo, de 9 y de 15 años, y con los dos recorridos. */
const TODAS = SELECCIONES.flatMap((s) =>
  CONSENTIMIENTOS.flatMap((consentimiento) =>
    [9, 15].flatMap((n) => ['Sale del país', 'Va por tierra y cruza Chile'].map((recorrido) => armarPedido({ ...CASO, consentimiento, recorrido, nacimiento: haceAnios(n) }, s))),
  ),
);

test('con todos los datos no queda nada por completar ni restos de la plantilla', () => {
  for (const r of [armarNota(NOTA), ...TODAS]) {
    assert.deepEqual(r.faltan, []);
    assert.doesNotMatch(r.cuerpo, /[{}[\]|]|undefined|completar|\b(de|a) el |\.\.|,,| {2}/);
  }
});

test('todo campo obligatorio se usa, y todo faltante tiene su campo', () => {
  const revisar = (campos: typeof CAMPOS, armados: Armado[]) => {
    const usados = new Set(armados.flatMap((a) => a.faltan));
    assert.deepEqual([...usados].filter((f) => !campos.some((c) => c.clave === f)), []);
    assert.deepEqual(campos.filter((c) => !/opcional|Cómo te presentás/.test(c.etiqueta) && !usados.has(c.clave)).map((c) => c.clave), []);
  };
  revisar(CAMPOS_NOTA, [armarNota({})]);
  revisar(CAMPOS, [
    armarPedido({}, TODOS),
    ...CONSENTIMIENTOS.map((consentimiento) => armarPedido({ consentimiento, nacimiento: haceAnios(15), oficio_a: 'x', testigos: 'x' }, TODOS)),
  ]);
});

test('solo cita normas de la lista cotejada', () => {
  for (const p of [armarNota(NOTA), ...TODAS].flatMap((r) => r.renglones.flatMap((x) => x.partes))) {
    if (p.tipo === 'texto') assert.doesNotMatch(p.texto, /\barts?\./);
    if (p.tipo !== 'norma') continue;
    const n = NORMAS[p.norma];
    assert.ok(p.texto.startsWith(`art. ${n.ccyc ?? Number(n.ley!.articulo.slice(-3))}`), `${p.texto} no es ${p.norma}`);
  }
});

test('desde los 13 años va su consentimiento expreso', () => {
  assert.match(armarPedido({ ...CASO, nacimiento: haceAnios(13) }, TODOS).cuerpo, /La hija tiene 13 años y presta su consentimiento expreso/);
  const menor = armarPedido({ ...CASO, nacimiento: haceAnios(12) }, TODOS).cuerpo;
  assert.doesNotMatch(menor, /consentimiento expreso|nota que firmó/);
  assert.match(menor, /que la hija sea oída/);
});

test('sin domicilio conocido se piden edictos y no contacto', () => {
  const v = { ...CASO, consentimiento: 'No se sabe dónde está', domicilio_otra: '' };
  const s = seleccionPropuesta(v, HOY);
  assert.equal(s.con, false);
  const r = armarPedido(v, s);
  assert.deepEqual(r.faltan, []);
  assert.match(r.cuerpo, /cuyo domicilio se ignora/);
  assert.match(r.cuerpo, /Se cite a Progenitor B por edictos/);
});

test('la urgencia se propone por la fecha y cambia el petitorio', () => {
  assert.equal(seleccionPropuesta(CASO, HOY).urg, true);
  assert.equal(seleccionPropuesta({ ...CASO, salida: en(90) }, HOY).urg, false);
  assert.match(armarPedido(CASO, { con: true, amp: false, urg: true }).cuerpo, /se habiliten días y horas\./);
  assert.doesNotMatch(armarPedido(CASO, { con: true, amp: false, urg: false }).cuerpo, /habiliten/);
});

test('la amplia pide todos los países; la común, ese viaje', () => {
  assert.match(armarPedido(CASO, { con: true, amp: true, urg: true }).cuerpo, /Se autorice a la hija a salir del país con destino a todos los países/);
  assert.match(armarPedido({ ...CASO, recorrido: 'Va por tierra y cruza Chile' }, { con: true, amp: false, urg: true }).cuerpo, /a través de Chile, desde el/);
});

test('avisa lo que no corresponde', () => {
  const textos = (v: Valores, s = seleccionPropuesta(v, HOY)) => avisosDelPedido(v, s, HOY).map((a) => a.texto).join('\n');
  assert.equal(textos(CASO), '');
  assert.equal(avisosDeLaNota(NOTA, HOY).length, 0);
  assert.match(textos({ ...CASO, recorrido: 'No sale del país' }), /no exige este consentimiento/);
  assert.match(textos({ ...CASO, regreso: en(5) }), /anterior a la salida/);
  assert.match(textos({ ...CASO, nacimiento: haceAnios(19) }), /Ya cumplió 18/);
  assert.match(textos({ ...CASO, nacimiento: formatoCorto(`${Number(sumarDias(HOY, 3).slice(0, 4)) - 13}${sumarDias(HOY, 3).slice(4)}`), salida: en(400), regreso: en(401) }), /Cumple 13 años antes/);
  assert.match(textos({ ...CASO, consentimiento: 'No se sabe dónde está' }), /multa/);
  assert.match(avisosDeLaNota({ ...NOTA, limite: en(25) }, HOY)[0].texto, /anterior a la salida/);
});

test('los datos de la nota sirven para el pedido', () => {
  const claves = new Set(CAMPOS.map((c) => c.clave));
  assert.deepEqual(CAMPOS_NOTA.filter((c) => !claves.has(c.clave)).map((c) => c.clave), ['nota_lugar', 'autoriza_ante', 'limite']);
  assert.ok(esDeViaje({ titulo: 'Autorización de viaje', materia: null }));
  assert.ok(!esDeViaje({ titulo: 'Divorcio', materia: 'Familia' }));
});
