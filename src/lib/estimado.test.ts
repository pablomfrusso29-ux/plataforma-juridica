import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PREGUNTA_ESTIMADO as CLAVE } from '../../supabase/functions/_shared/estimado';
import { puntosDeRevision } from '../../supabase/functions/_shared/revision';
import {
  cuotaQueYaPaga,
  avisoDeCambios, avisosDeMontos, claveDeMontos, constanciaDeAviso, estimadoDeLaIA, estimar, ESTIMADO_VACIO, guardarEstimado, leerEdades, leerEstimado,
  mensajeDeMontos, mesesEntre, montosDe, montosSinElegir, gastosParaLaDemanda, queSeEstima, SIN_ELEGIR, sinDetallar, textoDeMontos, type DatosEstimado, type Estimado, type Monto,
} from './estimado';
import { esPreguntaDeGastos, partirGastos, totalDelMes, unirGastos } from './gastos-del-hijo';

// Caso inventado, el de la maqueta.
const HOY = '2027-01-01';
const c = { hoy: HOY, jurisdiccion: 'tdf' };
const TODO = { alimentos: true, compensacion: true };
const caso: DatosEstimado = {
  ...ESTIMADO_VACIO, edades: [6], trabaja: 'sueldo', ingreso_otro: 8_000_000, ingreso_cliente: 800_000, gastos: 1_240_000, comprobantes: 2_900_000, pagado: 300_000,
  union: 'convivencia', inicio: '2018-03-01', cese: '2026-08-20', interpelacion: '2026-12-01', puesto: 1_300_000,
};
const de = (e: Estimado, m: Monto) => e.estimaciones.find((x) => x.monto === m)!;
const elegir = (d: DatosEstimado, m: Partial<DatosEstimado['elegidos']> = {}) => {
  const e = estimar(d, TODO, c);
  return { ...d, elegidos: { ...montosDe(e, SIN_ELEGIR), ...m } };
};

test('con el sueldo, las dos cuotas arrancan en el 20%', () => {
  const e = estimar(caso, TODO, c);
  assert.deepEqual(de(e, 'cuota').rango, [1_600_000, 2_400_000]);
  assert.equal(de(e, 'cuota').propuesto, 1_600_000);
  assert.deepEqual(de(e, 'provisorios').rango, [1_200_000, 2_000_000]);
  assert.equal(de(e, 'provisorios').propuesto, 1_600_000);
  assert.equal(de(e, 'provisorios').cuentas[1].filas[0].monto, 306_288);
  assert.deepEqual(de(estimar({ ...caso, edades: [6, 14] }, TODO, c), 'cuota').rango, [1_600_000, 3_200_000]);
});

test('sin el ingreso parte de la canasta, con zona solo en Tierra del Fuego, y dice qué falta', () => {
  const d = { ...caso, ingreso_otro: null, gastos: null };
  assert.equal(de(estimar(d, TODO, c), 'cuota').propuesto, 497_719);
  assert.equal(de(estimar(d, TODO, { ...c, jurisdiccion: 'mza' }), 'cuota').propuesto, 382_861);
  assert.deepEqual(de(estimar(d, TODO, c), 'cuota').falta, ['cuánto gana la otra parte']);
  assert.deepEqual(estimar(ESTIMADO_VACIO, TODO, c).estimaciones.map((x) => [x.rango, x.propuesto]), [[null, null], [null, null], [null, null], [null, null]]);
});

test('el reembolso va del cese a la intimación, por la parte de la otra persona', () => {
  const r = de(estimar(caso, TODO, c), 'reembolso');
  assert.deepEqual(r.rango, [2_339_000, 3_498_947]);
  assert.equal(r.propuesto, 2_339_000);
  assert.match(r.norma, /hasta el 01\/06\/2027/);
  // Más de seis meses después, la intimación no sirve: se cuenta hasta la demanda.
  const tarde = de(estimar(caso, TODO, { ...c, inicioJuicio: '2027-07-01', hoy: '2027-08-01' }), 'reembolso');
  assert.match(tarde.norma, /al 01\/07\/2027\. Desde la demanda/);
  assert.match(de(estimar({ ...caso, pagado: null }, TODO, c), 'reembolso').norma, /se tomó cero/);
});

test('el reembolso se puede rehacer a mano con el porcentaje que se muestra', () => {
  for (const x of de(estimar(caso, TODO, c), 'reembolso').cuentas) {
    const [total, parte, pago, saldo] = x.filas;
    assert.equal(parte.monto, Math.round((total.monto! * Number(/(\d+)%/.exec(parte.nombre)![1])) / 100));
    assert.equal(saldo.monto, parte.monto! + pago.monto!);
  }
});

test('la compensación da dos referencias y no propone un monto', () => {
  const x = de(estimar(caso, TODO, c), 'compensacion');
  assert.deepEqual(x.rango, [18_000_000, 20_917_100]);
  assert.equal(x.propuesto, null);
  assert.equal(mesesEntre('2018-03-01', '2026-08-20'), 101);
});

test('avisa lo que no cierra', () => {
  const avisos = (m: Partial<DatosEstimado['elegidos']>) => {
    const d = elegir(caso, m);
    return avisosDeMontos(d, d.elegidos, estimar(d, TODO, c)).join('\n');
  };
  assert.match(avisos({}), /supera el gasto mensual/);
  assert.match(avisos({ cuota: 3_300_000 }), /supera el 40%/);
  assert.match(avisos({ provisorios: 2_000_000 }), /superan la cuota definitiva/);
  assert.match(avisos({ reembolso: 9_000_000, compensacion: 90_000_000 }), /El reembolso supera[\s\S]*La compensación supera/);
  assert.match(estimar({ ...caso, trabaja: 'independiente' }, TODO, c).avisos.join(), /son de empleados/);
});

test('se guarda y se vuelve a leer igual; un cero no es un dato que falta', () => {
  for (const d of [caso, ESTIMADO_VACIO, elegir(caso, { compensacion: 18_000_000 }), { ...caso, pagado: 0, ingreso_cliente: 0, edades: [0, 9], trabaja: 'independiente' as const }]) assert.deepEqual(leerEstimado(guardarEstimado(d)), d);
  assert.deepEqual(leerEdades('6 y 9 años'), [6, 9]);
  assert.equal(leerEdades('seis'), null);
  assert.equal(leerEdades('1240000'), null);
});

test('lo que la IA no encontró queda sin dato', () => {
  const d = estimadoDeLaIA({ edades: [6, -1], trabaja: 'taller', ingreso_otro: -1, pagado: 0, cese: '2026-02-31', inicio: '2018-03-01' });
  assert.deepEqual(d, { ...ESTIMADO_VACIO, edades: [6], pagado: 0, inicio: '2018-03-01' });
});

test('a la demanda va el porcentaje si cobra un sueldo, y pesos si trabaja por su cuenta', () => {
  const texto = (d: DatosEstimado) => textoDeMontos(d, estimar(d, TODO, c));
  assert.equal(texto(caso), null);
  const t = texto(elegir(caso, { compensacion: 18_000_000 }))!;
  assert.match(t, /Cuota alimentaria: el 20% de todos los ingresos.*hoy, \$1\.600\.000 por mes\. Mínimo.*\$306\.288/);
  assert.match(t, /Reembolso de gastos: \$2\.339\.000\. Cuenta: Comprobantes, \$2\.900\.000/);
  assert.match(t, /Compensación económica: \$18\.000\.000\. Cuenta:.*36 meses/);
  const i = texto(elegir({ ...caso, trabaja: 'independiente' }))!;
  assert.match(i, /Cuota alimentaria: el \d+% de la canasta de crianza del INDEC.*último valor publicado.*hoy, unos \$1\.600\.000/);
  // La canasta llega hasta los 12 años: con más edad, o sin saberla, va por el índice.
  for (const edades of [[14], [6, 14], []]) assert.match(texto(elegir({ ...caso, trabaja: 'independiente', edades }))!, /Cuota alimentaria: \$1\.600\.000 por mes, con actualización/);
  const separada = textoDeMontos(elegir(caso, { compensacion: 18_000_000 }), estimar(caso, TODO, c), ['compensacion'])!;
  assert.ok(separada.includes('Compensación económica') && !separada.includes('Cuota'));
  assert.equal(textoDeMontos(elegir(caso), estimar(caso, TODO, c), ['compensacion']), null);
  const incompleto = elegir({ ...caso, ingreso_cliente: null });
  assert.match(montosSinElegir(incompleto, estimar(incompleto, TODO, c)).join('; '), /reembolso \(falta cuánto gana tu cliente\)/);
  assert.deepEqual(montosSinElegir(incompleto, estimar(incompleto, TODO, c), ['cuota']), []);
  assert.match(i, /es una estimación/);
  assert.doesNotMatch(i, /20%|Compensación/);
});

test('el mensaje dice lo que se pide y no promete', () => {
  const t = mensajeDeMontos({ nombre: 'Ana Prueba', tipo: 'persona' }, elegir(caso));
  assert.match(t, /^Hola, Ana\. Te cuento/);
  assert.match(t, /20% del sueldo, hoy \$1\.600\.000 por mes/);
  assert.match(t, /no lo que vas a cobrar/);
  assert.doesNotMatch(t, /Compensación/);
});

test('la constancia dice cuándo, cómo y qué montos', () => {
  const m = elegir(caso).elegidos;
  assert.equal(
    constanciaDeAviso(m, 'persona', HOY, 'si'),
    'El 01/01/2027 le avisaste en persona los montos que se van a pedir: cuota, $1.600.000; provisorios, $1.600.000; reembolso, $2.339.000. Estuvo de acuerdo.',
  );
  assert.equal(claveDeMontos(m), 'montos-1600000-1600000-2339000-0');
});

test('se ofrece a quien reclama alimentos o compensación', () => {
  const p = { titulo: 'Alimentos para una hija', materia: 'Familia', pretension: null, reclamos: null, lado: null, camino: 'judicial' } as unknown as Parameters<typeof queSeEstima>[0];
  assert.deepEqual(queSeEstima(p), { alimentos: true, compensacion: false });
  assert.deepEqual(queSeEstima({ ...p, pretension: 'También pide compensación económica' }), TODO);
  assert.equal(queSeEstima({ ...p, titulo: 'Despido' }), null);
  assert.equal(queSeEstima({ ...p, titulo: 'Reducción de la cuota alimentaria' }), null);
  assert.equal(queSeEstima({ ...p, camino: 'contestacion_demanda' } as typeof p), null);
});

test('los datos del estimado no aparecen como algo para revisar', () => {
  assert.deepEqual(puntosDeRevision({ papeles: {}, clases: [], decisiones: null, respuestas: [{ pregunta: CLAVE, respuesta: 'Separación: 20/08/2026', origen: 'cliente', sin_dato: false, duda: 'x' }] }), []);
});

// --- Los gastos por rubro ---------------------------------------------------------------

const rubros = { gasto_comida: 400_000, gasto_salud: 150_000, gasto_ropa: 90_000 };

test('el detalle por rubro se guarda, va a la demanda y avisa lo que falta', () => {
  const todo = elegir({ ...caso, rubros, gastos: 640_000 });
  assert.deepEqual(leerEstimado(guardarEstimado(todo)), todo);
  assert.match(textoDeMontos(todo, estimar(todo, TODO, c))!, /comida, \$ ?400\.000; ropa, \$ ?90\.000; salud, \$ ?150\.000\. En total, \$ ?640\.000/);
  assert.doesNotMatch(estimar(todo, TODO, c).avisos.join(), /detalle por rubro/);
  const parte = { ...todo, gastos: 1_000_000 };
  assert.equal(sinDetallar(parte), 360_000);
  assert.match(textoDeMontos(parte, estimar(parte, TODO, c))!, /sin detallar, \$ ?360\.000 \[completar/);
  assert.match(estimar({ ...caso, rubros: {} }, TODO, c).avisos.join(), /Falta el detalle por rubro de los gastos/);
  // En la demanda que no lleva alimentos no se cuentan.
  assert.doesNotMatch(textoDeMontos({ ...todo, elegidos: { ...SIN_ELEGIR, compensacion: 18_000_000 } }, estimar(todo, TODO, c))!, /comida/);
});

test('lo que lee la IA por rubro no puede sumar más que el total', () => {
  const ia = (gastos: number, r: Record<string, number>) => estimadoDeLaIA({ gastos, rubros: { gasto_vivienda: -1, ...r } });
  assert.deepEqual([ia(-1, rubros).gastos, ia(-1, rubros).rubros], [640_000, rubros]);
  assert.equal(ia(1_000_000, rubros).gastos, 1_000_000);
  assert.deepEqual(estimadoDeLaIA({ gastos: 500_000 }).rubros, {});
});

test('la pregunta por los gastos se contesta por rubro, sin perder lo escrito', () => {
  for (const q of ['¿Cuánto se gasta por mes en los hijos?', '¿Cuánto gasta por mes en comida, escuela, salud, ropa y casa?', '¿Cuáles son los gastos mensuales de la niña?']) assert.ok(esPreguntaDeGastos(q), q);
  for (const q of ['¿Cuánto aporta el padre por mes a los gastos de los hijos?', '¿Quién paga los gastos de la escuela por mes?', '¿Tiene comprobantes de los gastos mensuales de los hijos?', '¿Cuánto gastó en la mudanza?']) assert.ok(!esPreguntaDeGastos(q), q);
  const t = unirGastos(rubros, 'La obra social la paga la abuela.');
  assert.deepEqual(partirGastos(t), { detalle: rubros, resto: 'La obra social la paga la abuela.' });
  assert.match(t, /Suma de los rubros, por mes: \$ ?640\.000/);
  assert.deepEqual(partirGastos('Gasta $ 1.800.000 en total'), { detalle: {}, resto: 'Gasta $ 1.800.000 en total' });
});

test('la demanda por bloques toma los gastos ya cargados', () => {
  const esperado = { gasto_comida: '$ 400.000', gasto_salud: '$ 150.000', gasto_ropa: '$ 90.000' };
  const pregunta = '¿Cuánto se gasta por mes en los hijos?';
  assert.deepEqual(gastosParaLaDemanda([{ pregunta, respuesta: unirGastos(rubros, '') }]), esperado);
  assert.deepEqual(gastosParaLaDemanda([{ pregunta, respuesta: unirGastos({ gasto_comida: 1 }, '') }, { pregunta: CLAVE, respuesta: guardarEstimado({ ...caso, rubros }) }]), esperado);
  assert.deepEqual(gastosParaLaDemanda([{ pregunta, respuesta: '1.800.000' }, { pregunta: null, respuesta: 'x' }]), {});
});

test('al corregir los datos avisa solo los montos elegidos cuya cuenta cambió', () => {
  const con = (x: Partial<DatosEstimado>, m: Partial<DatosEstimado['elegidos']>) => avisoDeCambios(estimar(caso, TODO, c), estimar({ ...caso, ...x }, TODO, c), { ...SIN_ELEGIR, ...m });
  // Repartir el mismo total en rubros no cambia ninguna cuenta.
  assert.equal(con({ rubros }, { cuota: 1_500_000, reembolso: 2_000_000 }), null);
  const t = con({ ingreso_otro: 6_000_000 }, { cuota: 1_500_000 })!;
  assert.match(t, /^Cuota: la cuenta ahora da \$ ?1\.200\.000 y antes, \$ ?1\.600\.000; elegiste \$ ?1\.500\.000\.$/);
  assert.match(con({ cese: '' }, { reembolso: 2_000_000 })!, /^Reembolso: la cuenta ya no se puede calcular/);
  // El reembolso con comprobantes propone lo mismo, pero cambia hasta dónde llega.
  assert.match(con({ gastos: 1_500_000 }, { reembolso: 2_000_000 })!, /^Reembolso: la cuenta cambió: va de/);
});

test('los rubros reparten el total cargado, no se le suman', () => {
  assert.deepEqual(totalDelMes(640_000, rubros), { total: 640_000, falta: 0, sobra: 0 });
  assert.deepEqual(totalDelMes(1_000_000, rubros), { total: 1_000_000, falta: 360_000, sobra: 0 });
  assert.deepEqual(totalDelMes(600_000, rubros), { total: 640_000, falta: 0, sobra: 40_000 });
  assert.deepEqual(totalDelMes(0, rubros), { total: 640_000, falta: 0, sobra: 0 });
});

test('con todos los rubros cargados se sabe si el gasto incluye la vivienda', () => {
  const t = (rubros: DatosEstimado['rubros'], gastos: number) => { const d = elegir({ ...caso, gastos, rubros }); return textoDeMontos(d, estimar(d, TODO, c))!; };
  assert.match(t({ gasto_comida: 300_000, gasto_salud: 100_000 }, 400_000), /No incluye la vivienda/);
  assert.doesNotMatch(t({ gasto_comida: 300_000, gasto_vivienda: 100_000 }, 400_000), /No incluye la vivienda/);
  // Falta detallar una parte: puede ser la vivienda.
  assert.doesNotMatch(t({ gasto_comida: 300_000 }, 400_000), /No incluye la vivienda/);
});

test('avisa si cuota y reembolso cargan partes distintas y si pagó más de lo que gana', () => {
  const d = elegir({ ...caso, gastos: 2_000_000, ingreso_cliente: 500_000, comprobantes: null, rubros: { ...caso.rubros, gasto_comida: 2_000_000 } }, { cuota: 1_500_000 });
  const e = estimar(d, TODO, c);
  const r = de(e, 'reembolso').cuentas[0].filas;
  const con = { ...d, elegidos: { ...d.elegidos, reembolso: r[r.length - 1].monto } };
  const avisos = avisosDeMontos(con, con.elegidos, e).join('\n');
  assert.match(avisos, /La cuota es el 75% .* el 94%.*\$1\.880\.000/);
  assert.match(avisos, /Preguntale con qué lo pagó/);
  const texto = textoDeMontos(con, e, ['reembolso'])!;
  assert.match(texto, /\[completar: con qué pagó el cliente/);
  assert.match(texto, /No incluye la vivienda/);
  const parejo = { ...con, ingreso_cliente: 3_000_000, elegidos: { ...con.elegidos, reembolso: null } };
  assert.doesNotMatch(avisosDeMontos(parejo, parejo.elegidos, estimar(parejo, TODO, c)).join('\n'), /misma proporción|con qué lo pagó/);
});

test('no se propone menos de lo que ya paga', () => {
  const hechos = 'Los hijos viven con la cliente. Desde que se fue, les pasa 500000 pesos por mes por transferencia. La cliente paga $ 300.000 por mes del crédito.';
  const p = { hechos };
  assert.equal(cuotaQueYaPaga(p, []), 500_000);
  assert.equal(cuotaQueYaPaga(p, [{ pregunta: '¿Cuánto le pasa por mes, en pesos?', respuesta: '450.000 pesos' }]), 450_000);
  assert.equal(cuotaQueYaPaga({ ...p, hechos: 'La cliente les pasa 200000 por mes.' }, null), null);
  assert.equal(cuotaQueYaPaga({ ...p, hechos: 'Les pasa 200000 por mes. Después dice que pasa 300000 por mes.' }, null), null);
  const con = (pagaHoy: number | null) => de(estimar({ ...caso, ingreso_otro: 1_400_000 }, TODO, { ...c, pagaHoy }), 'cuota');
  assert.equal(con(500_000).propuesto, 500_000);
  assert.equal(con(500_000).yaPaga, 500_000);
  assert.equal(con(100_000).propuesto, 280_000);
  assert.equal(con(null).propuesto, 280_000);
});
