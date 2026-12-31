import assert from 'node:assert/strict';
import { test } from 'node:test';

import { analisisNumerado, cambiarAnalisis, lugarEnElAnalisis, soloLosPosibles, textoDelAnalisis, type PartesDelAnalisis } from '../../supabase/functions/_shared/analisis-en-renglones';
import { aplicarCambio, comienzos, deshacerCambio, numerarSegun, prepararCambios, puntoDe, type Cambio, type CambioCrudo } from '../../supabase/functions/_shared/dialogo';
import { bloqueDelPunto, datosParaGuardar, mensajeQueSigue, resumenDeLaCharla, sigueLaCharla, type SalidaDialogo } from '../../supabase/functions/_shared/dialogo-pedido';

// Caso inventado.
const ESCRITO = ['III. HECHOS', 'Uno.', 'Dos.', 'IV. DEFENSAS', '1. El pago', 'Se pagó el 4 de diciembre.', 'Así consta.', 'V. PETITORIO', 'Se rechace.'].join('\n\n');
const crudo = (parrafo: string, texto: string, accion: CambioCrudo['accion'] = 'reemplazar'): CambioCrudo => ({ parrafo, texto, accion, motivo: 'Prueba.' });

test('los números de la charla no se corren cuando el abogado cambia, agrega o saca párrafos', () => {
  const ahora = ESCRITO.replace('Uno.', 'Uno corregido.\n\nUno bis.').replace('Así consta.\n\n', '');
  const { parrafos, cambiados, sacados } = numerarSegun(ESCRITO, ahora);
  assert.deepEqual(cambiados.map((p) => [p.numero, p.texto]), [['2', 'Uno corregido.'], ['2.1', 'Uno bis.']]);
  assert.deepEqual(sacados, ['7']);
  assert.equal(parrafos.find((p) => p.texto === 'Se rechace.')?.numero, '9');
  const [c] = prepararCambios(ahora, [crudo('P9', 'Se rechace con costas.')], parrafos);
  assert.match(aplicarCambio(ahora, c)!, /Se rechace con costas\.$/);
  assert.equal(prepararCambios(ahora, [crudo('[P2.1]', 'Otro.')], parrafos)[0].antes, 'Uno bis.');
  assert.equal(prepararCambios(ahora, [crudo('P7', 'Ya no está.')], parrafos).length, 0);
});

test('deshacer deja el escrito como estaba', () => {
  for (const x of [crudo('P2', 'Uno nuevo.'), crudo('P2', 'Uno a.\nUno b.'), crudo('P2', 'Uno bis.', 'insertar_despues'), crudo('P2', '', 'borrar')]) {
    const [c] = prepararCambios(ESCRITO, [x]);
    const con = aplicarCambio(ESCRITO, c)!;
    assert.notEqual(con, ESCRITO);
    assert.equal(deshacerCambio(con, c), ESCRITO, x.accion);
  }
  const [c] = prepararCambios(ESCRITO, [crudo('P2', 'Uno nuevo.')]);
  assert.equal(deshacerCambio(ESCRITO, c), null);
});

test('el punto va de su título al siguiente', () => {
  const lineaDe = (t: string) => ESCRITO.split('\n').indexOf(t);
  const p = puntoDe(ESCRITO, lineaDe('Así consta.'))!;
  assert.equal(p.titulo, '1. El pago');
  assert.deepEqual(p.parrafos.map((x) => x.numero), ['5', '6', '7']);
  // Tocar el capítulo trae el capítulo con su primer punto.
  assert.deepEqual(puntoDe(ESCRITO, lineaDe('IV. DEFENSAS'))!.parrafos.map((x) => x.numero), ['4', '5', '6', '7']);
  assert.equal(puntoDe(ESCRITO, 1), null);
  const bloque = bloqueDelPunto(numerarSegun(ESCRITO, ESCRITO).parrafos, p.parrafos);
  assert.match(bloque, /P8 V\. PETITORIO[\s\S]*<punto_marcado>\n\[P5\] 1\. El pago/);
  const largo = Array.from({ length: 80 }, (_, i) => `Párrafo ${i}.`).join('\n');
  assert.ok(puntoDe(largo, 40)!.parrafos.length <= 24);
});

const turno = { pedido: 'Sumá el pago.', respuesta: 'Listo.', cambios: prepararCambios(ESCRITO, [crudo('P2', 'A.'), crudo('P3', 'B.'), crudo('P6', 'C.')]), decisiones: { '0': 'aceptado', '1': 'descartado' } };

test('un subtítulo con punto final también es un punto, y los renglones del petitorio no', () => {
  const partes = ['V. DEFENSAS', '14. Prescripción.', 'Está prescripto.', '15. Pluspetición.', 'Pide de más.', 'VIII. PETITORIO', '1. Me tenga por presentado.', '2. Rechace la demanda.', 'Será justicia.'];
  assert.deepEqual(comienzos(partes).flatMap((x, i) => (x ? [i] : [])).slice(0, 4), [0, 1, 3, 5]);
  assert.equal(comienzos(partes)[6], false);
  assert.equal(puntoDe(partes.join('\n'), 4)!.titulo, '15. Pluspetición.');
});

test('al seguir la charla se cuenta qué aceptó y cómo quedó, y al empezar otra, un resumen', () => {
  const { cambiados, sacados } = numerarSegun(ESCRITO, ESCRITO.replace('Uno.', 'A.'));
  const m = mensajeQueSigue({ pedido: 'Y ahora esto.', anterior: turno, aparte: [], cambiados, sacados });
  assert.match(m, /Aceptó: P2\. Descartó: P3\. Todavía no decidió, y no están en el texto: P6\./);
  assert.match(m, /\[P2\] A\./);
  assert.match(m, /\n\nY ahora esto\.$/);
  assert.match(resumenDeLaCharla([turno]), /Abogado: Sumá el pago\.\nVos: Listo\.\nAceptó: «Prueba\.»/);
  assert.equal(resumenDeLaCharla([]), '');
});

test('se vuelve a leer el caso si pasó el tiempo, si la charla es larga o si cambió mucho', () => {
  const base = { ultimoPedido: '2027-01-02T10:00:00Z', ahora: Date.parse('2027-01-02T10:04:00Z'), turnos: 2, cambiado: 0.1 };
  assert.equal(sigueLaCharla(base), true);
  assert.equal(sigueLaCharla({ ...base, ahora: Date.parse('2027-01-02T10:05:00Z') }), false);
  assert.equal(sigueLaCharla({ ...base, turnos: 8 }), false);
  assert.equal(sigueLaCharla({ ...base, cambiado: 0.5 }), false);
});

test('guarda los datos nuevos una sola vez, y no los que contradicen un documento y no se usaron', () => {
  const s: SalidaDialogo = { respuesta: '', datos: ['Pagó el 23/12.', 'pagó  el 23/12.', 'Ya estaba.'], contradicciones: [], alcance: 'puntual', cambios: [crudo('P2', 'A.')] };
  assert.deepEqual(datosParaGuardar(s, ['Ya estaba.']), ['Pagó el 23/12.']);
  assert.deepEqual(datosParaGuardar({ ...s, alcance: 'consulta' }, []), []);
  assert.deepEqual(datosParaGuardar({ ...s, contradicciones: ['El inventario dice otra cosa.'], cambios: [] }, []), []);
  assert.equal(datosParaGuardar({ ...s, alcance: 'rehacer', contradicciones: ['x'], cambios: [] }, []).length, 2);
});

const ANALISIS: PartesDelAnalisis = {
  estrategia: [
    'Paso viejo sin detalle',
    { paso: 'Contestar la demanda', detalle: 'En diez días.', defensas: [{ titulo: 'Pago', rol: 'principal', sostiene: 'Que se pagó.', requiere: 'El comprobante.', en_contra: '' }], opciones: [{ titulo: 'Conciliar', requiere: 'Acuerdo.', a_favor: 'Rápido.', en_contra: 'Cuesta.', detalle: '' }] },
  ],
  contraargumentos: [{ argumento: 'No hubo pago.', respuesta: 'Hay comprobante.' }],
  riesgos: ['Las costas.', 'La mora.'],
};

test('el análisis va en renglones, con los títulos sin número', () => {
  const t = analisisNumerado(ANALISIS);
  assert.match(t, /## Paso: Paso viejo sin detalle\n\n## Paso: Contestar la demanda\n\[P1\] \(detalle\) En diez días\.\n\n## Defensa principal: Pago\n\[P2\] \(qué sostiene\) Que se pagó\./);
  assert.match(t, /## Riesgos\n\[P9\] \(riesgo\) Las costas\.\n\[P10\] \(riesgo\) La mora\./);
});

test('los cambios del análisis se hacen y se deshacen sin tocar los títulos', () => {
  const texto = textoDelAnalisis(ANALISIS);
  const cambios = soloLosPosibles(ANALISIS, prepararCambios(texto, [crudo('P2', '(qué sostiene) Que se pagó dos veces.'), crudo('P7', 'No va.', 'insertar_despues'), crudo('P9', 'Los intereses.', 'insertar_despues'), crudo('P10', '', 'borrar')]));
  assert.deepEqual(cambios.map((c) => c.texto), ['Que se pagó dos veces.', 'Los intereses.', '']);
  assert.equal(lugarEnElAnalisis(ANALISIS, cambios[0]), 'Defensa principal: Pago, qué sostiene');
  const uno = cambiarAnalisis(ANALISIS, cambios[0])!;
  assert.match(JSON.stringify(uno.estrategia), /"titulo":"Pago","rol":"principal","sostiene":"Que se pagó dos veces\."/);
  assert.deepEqual(cambiarAnalisis(uno, cambios[0], true), ANALISIS);
  assert.equal(cambiarAnalisis(uno, cambios[0]), null);
  assert.deepEqual(cambiarAnalisis(ANALISIS, cambios[1])!.riesgos, ['Las costas.', 'Los intereses.', 'La mora.']);
  assert.deepEqual(cambiarAnalisis(ANALISIS, cambios[2])!.riesgos, ['Las costas.']);
  assert.deepEqual(cambiarAnalisis(cambiarAnalisis(ANALISIS, cambios[2])!, cambios[2] as Cambio, true), ANALISIS);
});
