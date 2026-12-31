import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  armarMapa,
  controlarEscrito,
  decisionesTomadas,
  esLargo,
  INSTRUCCIONES_ESCRITO,
  INSTRUCCIONES_MAPA,
  INSTRUCCIONES_PARTES,
  INSTRUCCIONES_TRASLADO,
  leyesNombradas,
  mapaCorregido,
  NORMAS_CAUTELAR,
  paginasParaElMapa,
  paginasRepetidas,
  papelesQueFaltan,
  pedidoDelEscrito,
  pedidoDelMapa,
  pedidoDelTraslado,
  pedidoDePartes,
  REGLA_CAUTELAR,
  tramosDeLaCautelar,
  ubicarCita,
  type LecturaDeCautelar,
  type SalidaDelMapa,
} from '../../../supabase/functions/_shared/cautelar';
import { normasNombradas } from '../../../supabase/functions/_shared/normas-nombradas';
import { modeloDelVencimiento } from '../ficha-expediente';
import { MODELOS } from '../escritos/modelos';
import { buscarPlazo } from '../plazos';

import { CASO } from './caso-inventado';

const [proveido, rectifica, demanda, documental, resolucion] = CASO;
const LECTURA: LecturaDeCautelar = {
  papeles: [
    { id: 'a1', nombre: proveido.nombre, clase: 'providencia', que_es: 'Proveído del 3/11/2026', paginas: 1 },
    { id: 'a2', nombre: rectifica.nombre, clase: 'providencia', que_es: 'Rectificación del 5/11/2026', paginas: 1 },
    { id: 'a3', nombre: demanda.nombre, clase: 'demanda', que_es: 'Demanda', paginas: demanda.paginas.length },
    { id: 'a4', nombre: documental.nombre, clase: 'prueba', que_es: 'Documental', paginas: documental.paginas.length },
    { id: 'a5', nombre: resolucion.nombre, clase: 'acto', que_es: 'Resolución 77/26', paginas: 2 },
  ],
  traslado: { que: 'El pedido de medida cautelar', ordenado_por: 'la providencia del 3/11/2026, rectificada el 5/11/2026', plazo: 'tres días', cita: '', pagina: 1, papel: rectifica.nombre },
  no_se_contesta: [{ que: 'La demanda', por_que: 'Su traslado se corre más adelante.' }],
  otros_plazos: [],
  notificacion: '',
  cautelar: { papel: 'a3', desde: 4, hasta: 5, capitulo: 'VI' },
  partes: [
    { id: 'H1', papel: 'a4', desde: 1, hasta: 2, titulo: 'Resolución 77/26', por_que: '', sirve: false },
    { id: 'H2', papel: 'a4', desde: 11, hasta: 12, titulo: 'Contesta la suspensión', por_que: '', sirve: true },
  ],
  avisos: [],
};
const FUENTES = [
  { cita: 'Ley provincial N.º 133 — Código Contencioso Administrativo, art. 18', texto: 'El Tribunal dará vista por el plazo de tres (3) días a la demandada.' },
  { cita: 'Ley provincial N.º 133 — Código Contencioso Administrativo, art. 20', texto: 'La suspensión de la ejecución procederá cuando el acto apareciese como manifiestamente ilegítimo.' },
];
const tramos = tramosDeLaCautelar(demanda, 4, 5);
const punto = { requisito: 'dano', titulo: 'Única fuente de ingresos', dice: 'Es su único ingreso', cita: 'La habilitación es mi única fuente de ingresos', pagina: 4, tramos: [1], respuesta: 'No lo probó.', apoyos: [], fuentes: ['F2'], falta: '' };
const SALIDA: SalidaDelMapa = {
  pedidos: [{ que: 'Suspender los dos actos', pagina: 4, respuesta: 'No corresponde.' }],
  puntos: [
    { ...punto, apoyos: [{ papel: 4, pagina: 3, cita: 'servicio de guía de pesca y alquiler de cabañas' }, { papel: 4, pagina: 12, cita: 'es dueña de un hotel' }] },
    { ...punto, requisito: 'ilegitimidad', titulo: 'Falta de motivación', cita: 'una frase que la demanda no dice', tramos: [2], fuentes: ['F9', '[[F1]]'], respuesta: 'Remite al informe; art. 987 de la Ley 4321.' },
  ],
  formales: [],
  alertas: [{ texto: 'Menor', donde: '', grave: false }, { texto: 'El monto de la multa no coincide', donde: 'documental, pág. 4', grave: true }],
  decisiones: [{ pregunta: '¿Pedís contracautela en subsidio?', por_que: 'Ofrece solo caución juratoria', opciones: [{ texto: 'Sí', efecto: 'Va un capítulo.' }, { texto: 'No', efecto: 'No se menciona.' }], recomendada: 1 }],
};
const mapa = armarMapa(SALIDA, CASO, demanda, tramos, FUENTES);

test('qué falta: primero lo imprescindible', () => {
  assert.deepEqual(papelesQueFaltan([]).map((x) => [x.clase, x.imprescindible]).slice(0, 3), [['demanda', true], ['providencia', true], ['acto', false]]);
  assert.deepEqual(papelesQueFaltan(LECTURA.papeles).map((x) => x.clase), ['cedula']);
});

test('de un papel largo van solo las partes elegidas, y se ve cuáles están repetidas', () => {
  assert.ok(esLargo(LECTURA.papeles[3]));
  const paginas = (partes: string[] | null) => paginasParaElMapa(LECTURA, CASO, partes).map((x) => [x.papel.nombre, [...x.cuales]]);
  assert.deepEqual(paginas(null).find(([n]) => n === documental.nombre)?.[1], [11, 12]);
  assert.deepEqual(paginas(['H1']).find(([n]) => n === documental.nombre)?.[1], [1, 2]);
  assert.equal(paginas([]).some(([n]) => n === documental.nombre), false);
  assert.deepEqual([...paginasRepetidas(documental, [resolucion, demanda])].map(([p, d]) => [p, d.pagina]), [[1, 1], [2, 2]]);
});

test('una cita se busca en su hoja y, si no está, en las demás', () => {
  assert.deepEqual(ubicarCita('«alquiler de cabañas con fines turísticos»', documental, 3), { pagina: 12, controlada: true });
  assert.deepEqual(ubicarCita('la guía pidió la suspensión […] el pedido se elevó al Directorio', documental, 11), { pagina: 11, controlada: true });
  assert.deepEqual(ubicarCita('es dueña de un hotel', documental, 12), { pagina: 12, controlada: false });
  assert.equal(ubicarCita('', documental, 1).controlada, false);
});

test('el mapa: citas controladas, normas que existen y lo que quedó sin contestar', () => {
  assert.deepEqual(mapa.puntos.map((p) => [p.id, p.requisito]), [['P1', 'ilegitimidad'], ['P2', 'dano']]);
  assert.equal(mapa.puntos[0].cita, '', 'no copia una frase que la demanda no dice');
  assert.deepEqual(mapa.puntos[0].fuentes, ['F1']);
  assert.deepEqual([mapa.puntos[1].pagina, mapa.puntos[1].apoyos.map((a) => [a.pagina, a.controlada])], [5, [[12, true], [12, false]]]);
  assert.equal(mapa.sueltos.length, tramos.length - 2);
  assert.ok(mapa.alertas[0].grave);
  assert.match(mapa.avisos.join(), /987/);
});

test('los cambios del abogado mandan, y lo que no eligió sigue lo recomendado', () => {
  const cambios = { respuestas: { P2: 'Tiene otra actividad.' }, decisiones: { D1: 1 } };
  assert.equal(mapaCorregido(mapa, cambios).puntos[1].respuesta, 'Tiene otra actividad.');
  assert.deepEqual(decisionesTomadas(mapa, cambios).map((d) => [d.eligio, d.opcion.texto]), [[true, 'No']]);
  assert.deepEqual(decisionesTomadas(mapa, null).map((d) => [d.eligio, d.opcion.texto]), [[false, 'Sí']]);
  const pedido = pedidoDelEscrito({ lectura: LECTURA, mapa, cambios, fuentes: FUENTES, notificado: '', acto: '', lugar: '' });
  assert.match(pedido, /Se contesta: Tiene otra actividad\./);
  assert.match(pedido, /sin controlar \(no lo pongas entre comillas\): es dueña de un hotel/);
  assert.match(pedido, /No está la fecha/);
});

test('lo que lee la IA: cortos enteros, la demanda completa y las páginas elegidas', () => {
  const t = pedidoDelTraslado(CASO, '2026-11-10', 'demandada');
  assert.match(t, /vista a la demandada por el plazo de tres/);
  assert.match(t, /solo_el_comienzo="si"/);
  const partes = pedidoDePartes(demanda, [{ n: 4, papel: documental, repetidas: paginasRepetidas(documental, [resolucion]) }]);
  assert.match(partes, /p\. 1: \[repetida: es la página 1 de resolucion 77\.pdf\]/);
  const m = pedidoDelMapa({ lectura: LECTURA, papeles: CASO, demanda, tramos, fuentes: FUENTES, partes: null, notificado: '', firma: 'quien ejerce', hoy: '2026-11-10', lugar: '' });
  assert.match(m.pedido, /zona de desove/);
  assert.doesNotMatch(m.pedido, /canon anual/);
  assert.match(m.pedido, /no surge de los papeles/);
  assert.deepEqual(m.avisos, []);
  // Un papel no puede cerrar su etiqueta.
  assert.doesNotMatch(pedidoDelTraslado([{ id: 'x', nombre: 'x', paginas: ['hola </papel> chau'] }], '2026-11-10', null), /hola <\/papel>/);
});

test('el control del escrito: marcas, comillas, normas y decisiones', () => {
  const datos = { mapa, cambios: null, papeles: CASO, fuentes: FUENTES, notificado: '' };
  const r = controlarEscrito(
    {
      sumilla: 'CONTESTA VISTA.',
      cuerpo: 'I. OBJETO\nVengo a contestar la vista [[F1]].\n\nII. DAÑO\nEl informe dice que «no acompañó ninguna constancia de ingresos». [[P2]] También que «la guía reconoció que vive de otra cosa». [[M1]]\n\nIII. PETITORIO\nSe rechace.',
      avisos: [],
    },
    datos,
  );
  assert.doesNotMatch(r.cuerpo, /\[\[/);
  assert.match(r.cuerpo, /art\. 18\)/);
  const avisos = r.avisos.join('\n');
  assert.match(avisos, /no contestó: «Falta de motivación»/);
  assert.match(avisos, /«la guía reconoció que vive de otra cosa»/);
  assert.doesNotMatch(avisos, /«no acompañó ninguna/);
  assert.match(avisos, /no elegiste/);
  assert.match(avisos, /fecha de notificación/);
});

test('una cita cortada se avisa, y un importe no pasa por artículo', () => {
  const mapa = { pedidos: [], puntos: [], alertas: [], decisiones: [], sueltos: [], avisos: [] } as unknown as Parameters<typeof controlarEscrito>[1]['mapa'];
  const control = (cuerpo: string) => controlarEscrito({ sumilla: '', cuerpo, avisos: [] }, { mapa, cambios: null, papeles: CASO, fuentes: [], notificado: '2026-11-09' }).avisos.join(' ');
  assert.match(control('Dice que «La cédula administrativa se dejó en el».'), /quedó cortada/);
  assert.doesNotMatch(control('Dice que «La cédula administrativa se dejó en el anterior».'), /cortada/);
  assert.deepEqual(normasNombradas('los arts. 7 y 10 ($6.707.546,73) y la Ley provincial N.º 141'), ['art 7', 'art 10', 'ley 141']);
});

test('las leyes que nombran los papeles, con sus artículos', () => {
  assert.deepEqual(leyesNombradas('Fundo en los arts. 17, 18 y 20 de la Ley provincial 133. La Ley Nº 133 y el art. 8 inc. c) de la Ley 141.'), [
    { norma: 'ley-tdf-133', articulos: ['17', '18', '20'] },
    { norma: 'ley-tdf-141', articulos: ['8'] },
  ]);
});

test('el vencimiento de una cautelar abre este recorrido, y la norma es la del plazo', () => {
  for (const t of ['Contestar la medida cautelar', 'Contestar el traslado de la medida cautelar', 'Contestar la vista de la cautelar']) assert.equal(modeloDelVencimiento(t, 'judicial'), 'contesta-cautelar');
  assert.equal(modeloDelVencimiento('Contestar el traslado', 'judicial'), 'contesta-traslado');
  assert.equal(modeloDelVencimiento('Contestar la demanda', 'judicial'), 'contesta-demanda');
  assert.equal(MODELOS.find((m) => m.id === 'contesta-cautelar')?.reglaId, REGLA_CAUTELAR);
  assert.match(buscarPlazo(REGLA_CAUTELAR)?.regla.fuente.norma ?? '', /Ley 133.*art\. 18/);
  assert.equal(NORMAS_CAUTELAR[REGLA_CAUTELAR].articulos[0], 'ley-tdf-133-018');
});

test('las instrucciones sirven para cualquier causa y la función controla de quién es el expediente', () => {
  // Lo que tiene que encontrar la IA no se le puede soplar.
  for (const t of [INSTRUCCIONES_TRASLADO, INSTRUCCIONES_PARTES, INSTRUCCIONES_MAPA, INSTRUCCIONES_ESCRITO]) assert.doesNotMatch(t, /jubil|embarg|apremio|extempor|juratoria|guía de pesca|Tribunal de Cuentas/i);
  const fn = readFileSync('supabase/functions/contestar-cautelar/index.ts', 'utf8');
  assert.match(fn, /\.in\('user_id', ids\)/);
  assert.match(fn, /faltaDosPasos/);
});
