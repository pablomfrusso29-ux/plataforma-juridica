import assert from 'node:assert/strict';
import { test } from 'node:test';

import { adaptar, armarPedido, AUMENTO_CUOTA, avisosDelPedido, BLOQUES, CAMPOS, NORMAS, seleccionPropuesta, type Seleccion } from './aumento-cuota';
import type { Valores } from './bloques';
import { ESCRITOS_POR_BLOQUES } from './por-bloques';

const HOY = '2026-12-28';
/** Caso inventado. */
const CASO: Valores = {
  caratula: 'Progenitora A c/ Progenitor B s/ alimentos', numero: '000/2023', cliente: 'Progenitora A', documento: '10.000.001', domicilio_real: 'Calle Uno 100',
  otra_parte: 'Progenitor B', letrado: 'Letrada C', matricula: '000', domicilio: 'Calle Tres 300', hijos: 'Niña Ejemplo, DNI 50.000.001, de 7 años', hijos_como: 'la hija',
  cuota_actual: '200000', vig_origen: 'sentencia', vig_fecha: '10/03/2023', vig_actualiza: 'No', vig_como: 'una vez por año', edad_antes: '4', gastos_antes: '350000', cuota: '500000', actualizacion: 'cada tres meses por el índice de precios al consumidor',
  mediacion_fecha: '05/10/2026', mediacion_fin: 'sin acuerdo el 02/11/2026', edad_ahora: '7', cambio: 'empezó la escuela primaria', gastos_ahora: '900000', prueba_cre: 'las facturas',
  inf_porcentaje: 'un 48%', prueba_inf: 'el informe del INDEC que se acompaña', inf_cubre: 'la quinta parte de los gastos', ingresos_antes: '900000', ingresos: '2600000', trabajo: 'su empleo en un comercio', prueba_ing: 'el informe del empleador',
  tie_antes: 'tres días por semana', tie_desde: 'marzo de 2026', tie_ahora: 'un sábado por medio', tareas: 'los traslados a la escuela', prueba_tie: 'los mensajes', cuota_provisoria: '350000', urgencia: 'se deben dos meses de alquiler', prueba_pro: 'la intimación del locador',
  oficio_a: 'el empleador', oficio_sobre: 'los ingresos de Progenitor B', testigos: 'Testigo D', testigos_sobre: 'la rutina de la hija',
};
const COMBINACIONES = Array.from({ length: 2 ** BLOQUES.length }, (_, n) => Object.fromEntries(BLOQUES.map((b, i) => [b.id, !!(n & (1 << i))])) as Seleccion);
const NADA = COMBINACIONES[0];
const TODO = COMBINACIONES.at(-1)!;
const textos = (v: Valores, s: Seleccion) => avisosDelPedido(v, s, HOY).map((a) => a.texto).join('\n');

test('con todos los datos no queda nada por completar ni restos de la plantilla', () => {
  for (const s of COMBINACIONES)
    for (const hijos_como of ['el hijo', 'los hijos'])
      for (const extra of [{}, { hubo_mediacion: 'Sí', vig_actualiza: 'Sí', vig_origen: 'convenio homologado' }] as Valores[]) {
        const r = armarPedido({ ...CASO, ...extra, hijos_como }, s);
        assert.deepEqual(r.faltan, []);
        assert.doesNotMatch(r.cuerpo, /[{}[\]|]|undefined|completar|\b(de|a) el |\.\.|,,| {2}/);
      }
});

test('todo campo obligatorio se usa, y todo faltante tiene su campo', () => {
  const usados = new Set<string>();
  for (const s of COMBINACIONES)
    for (const v of [{}, { hubo_mediacion: 'Sí', vig_actualiza: 'Sí', oficio_a: 'x', testigos: 'x' }] as Valores[]) for (const f of armarPedido(v, s).faltan) usados.add(f);
  assert.deepEqual([...usados].filter((f) => !CAMPOS.some((c) => c.clave === f)), []);
  assert.deepEqual(CAMPOS.filter((c) => !/opcional|Cómo te presentás/.test(c.etiqueta) && !usados.has(c.clave)).map((c) => c.clave), ['hubo_mediacion']);
});

test('solo cita normas de la lista cotejada, y cita todas', () => {
  const vistas = new Set<string>();
  for (const p of COMBINACIONES.flatMap((s) => armarPedido({ ...CASO, hubo_mediacion: 'Sí', presentacion: 'Como apoderado' }, s).renglones.flatMap((r) => r.partes))) {
    if (p.tipo === 'texto') assert.doesNotMatch(p.texto, /\barts?\./);
    if (p.tipo !== 'norma') continue;
    vistas.add(p.norma);
    const n = NORMAS[p.norma];
    assert.ok(p.texto.startsWith(`art. ${n.ccyc ?? Number(n.ley!.articulo.slice(-3))}`), `${p.texto} no es ${p.norma}`);
  }
  assert.deepEqual([...vistas].sort(), Object.keys(NORMAS).sort());
});

test('la mediación es optativa y el escrito se arma igual sin ella', () => {
  const sin = armarPedido(CASO, TODO).cuerpo;
  assert.doesNotMatch(sin, /mediación/i);
  assert.match(textos(CASO, TODO), /Depende del juzgado/);
  const con = { ...CASO, hubo_mediacion: 'Sí' };
  assert.match(armarPedido(con, TODO).cuerpo, /III\. MEDIACIÓN\nEl formulario se presentó el 05\/10\/2026[\s\S]*constancia de mediación/);
  assert.doesNotMatch(textos(con, TODO), /Depende/);
});

test('compara lo de antes con lo de hoy', () => {
  const t = armarPedido({ ...CASO, hijos_como: 'los hijos', edad_antes: '4 y 6', edad_ahora: '7 y 9' }, TODO).cuerpo;
  assert.match(t, /de \$ 200\.000 a \$ 500\.000, y que se actualice cada tres meses/);
  assert.match(t, /los hijos tenían 4 y 6 años y sus gastos eran \$ 350\.000/);
  assert.match(t, /1\. Los hijos crecieron\nDesde entonces los hijos pasaron de 4 y 6 a 7 y 9 años/);
  assert.match(armarPedido({ ...CASO, edad_antes: '1' }, TODO).cuerpo, /tenía un año y/);
});

test('sacar el aumento provisorio lo saca de todo el escrito', () => {
  const r = armarPedido(CASO, { ...TODO, pro: false });
  assert.doesNotMatch(`${r.sumilla} ${r.cuerpo}`, /provisori|locador/i);
});

test('propone y avisa según la cuota', () => {
  assert.equal(seleccionPropuesta(CASO).inf, true);
  assert.equal(seleccionPropuesta({ ...CASO, cuota_actual: '20% de sus ingresos' }).inf, false);
  assert.equal(seleccionPropuesta({ ...CASO, vig_actualiza: 'Sí' }).inf, false);
  assert.match(textos({ ...CASO, vig_actualiza: 'Sí' }, TODO), /pierde fuerza/);
  assert.match(textos(CASO, NADA), /al menos un motivo/);
  assert.match(textos({ ...CASO, cuota: '200000' }, TODO), /No es mayor/);
  assert.match(textos({ ...CASO, vig_fecha: '01/01/2027' }, TODO), /posterior a hoy/);
  assert.match(textos({ ...CASO, testigos: 'A\nB\nC\nD\nE\nF' }, TODO), /cinco testigos/);
  assert.equal(textos({ ...CASO, hubo_mediacion: 'Sí' }, TODO), '');
});

test('de la demanda de alimentos toma los hijos y el punto de comparación, no la cuota pedida', () => {
  const t = adaptar({ hijo: 'Niña Ejemplo', hijo_dni: '50.000.001', hijo_como: 'la niña', nacimiento: '14/08/2019', gasto_comida: '220000', gasto_salud: '40000', ingresos: '900000', cuota: '540000' });
  assert.match(t.hijos, /^Niña Ejemplo, DNI 50\.000\.001, de \d+ años$/);
  assert.equal(t.hijos_como, 'la hija');
  assert.equal(t.gastos_antes, '$ 260.000');
  assert.equal(t.ingresos_antes, '900000');
  assert.equal(t.cuota, undefined);
  assert.equal(adaptar({ hijos: 'X', hijos_como: 'el hijo' }).hijos, 'X');
});

test('está en la lista de escritos y se ofrece en los casos de alimentos', () => {
  const e = ESCRITOS_POR_BLOQUES.find((x) => x.modelo === AUMENTO_CUOTA.modelo)!;
  assert.ok(e.corresponde({ titulo: 'Aumento de cuota alimentaria', materia: 'Familia' }));
  assert.ok(e.enExpediente);
});
