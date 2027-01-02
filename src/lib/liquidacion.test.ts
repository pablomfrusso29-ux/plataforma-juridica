import assert from 'node:assert/strict';
import test from 'node:test';

import {
  aniosSinContar,
  antiguedad,
  conComercio,
  desdeLaIA,
  diasDeVacaciones,
  faltaParaLiquidar,
  guardarComoTexto,
  horasExtra,
  leerDeTexto,
  leerNumero,
  liquidar,
  masHabiles,
  LIQUIDACION_VACIA,
  llevaLiquidacion,
  textoDeLiquidacion,
  type DatosLiquidacion,
} from './liquidacion';

const HOY = '2026-12-29';
const caso: DatosLiquidacion = {
  ...LIQUIDACION_VACIA,
  ingreso: '2019-03-04',
  egreso: '2026-11-27',
  registrado: 780000,
  sin_registrar: 450000,
  pagado: 600000,
  horas_dia: 9,
  horas_sabado: 9,
  horas_sabado_tarde: 5,
};
const monto = (d: DatosLiquidacion, nombre: string, hoy = HOY) => liquidar(d, hoy)!.rubros.find((r) => r.nombre.startsWith(nombre))?.monto;

test('despido con ocho períodos, a mano', () => {
  assert.equal(monto(caso, 'Indemnización'), 9_840_000);
  assert.equal(monto(caso, 'Preaviso'), 2_460_000);
  assert.equal(monto(caso, 'Integración'), 123_000);
  assert.equal(monto(caso, 'Días trabajados'), 1_107_000);
  assert.equal(monto(caso, 'Aguinaldo'), 502_250);
  assert.equal(monto(caso, 'Vacaciones'), 936_956.71);
  const l = liquidar(caso, HOY)!;
  assert.equal(l.desde, '2024-12-29');
  // 699 días son 99 semanas; 5 h a $9.225 y 1 h a $12.300.
  assert.equal(monto(caso, 'Horas extra'), 99 * (5 * 9225 + 12300));
  assert.equal(l.total, Math.round((l.subtotal - 600_000) * 100) / 100);
  assert.ok(l.rubros.every((r) => /LCT/.test(r.norma)));
});

test('la fracción cuenta como un año solo si pasa de tres meses', () => {
  assert.deepEqual([antiguedad('2020-01-01', '2026-03-31').anios, antiguedad('2020-01-01', '2026-03-31').fraccion], [6, false]);
  assert.equal(antiguedad('2020-01-01', '2026-04-01').fraccion, true);
  assert.equal(antiguedad('2020-01-01', '2025-12-31').anios, 6);
});

test('preaviso de un mes hasta cinco años justos', () => {
  const d = { ...caso, registrado: 1_000_000, sin_registrar: 0 };
  assert.equal(monto({ ...d, ingreso: '2021-07-01', egreso: '2026-06-30' }, 'Preaviso'), 1_000_000);
  assert.equal(monto({ ...d, ingreso: '2021-06-30', egreso: '2026-06-30' }, 'Preaviso'), 2_000_000);
  // El despido del último día del mes no lleva integración.
  assert.equal(monto({ ...d, egreso: '2026-06-30' }, 'Integración'), undefined);
  assert.equal(monto({ ...d, egreso: '2026-06-30' }, 'Días trabajados'), 1_000_000);
  assert.equal(monto({ ...d, egreso: '2026-06-30' }, 'Aguinaldo'), 500_000);
});

test('el tope del convenio no baja la base del 67%', () => {
  assert.equal(monto({ ...caso, promedio_convenio: 100_000 }, 'Indemnización'), Math.round(1_230_000 * 0.67) * 8);
  assert.equal(monto({ ...caso, promedio_convenio: 300_000 }, 'Indemnización'), 900_000 * 8);
  assert.equal(monto({ ...caso, promedio_convenio: 900_000 }, 'Indemnización'), 9_840_000);
});

test('período de prueba, renuncia y preaviso dado', () => {
  const corto = liquidar({ ...caso, ingreso: '2026-08-01' }, HOY)!;
  assert.ok(!corto.rubros.some((r) => /Indemnización|Preaviso|Integración/.test(r.nombre)));
  assert.ok(corto.avisos.some((x) => x.includes('92 bis')));
  assert.equal(liquidar({ ...caso, despido: false }, HOY)!.rubros[0].nombre.startsWith('Días trabajados'), true);
  assert.equal(monto({ ...caso, preaviso: true }, 'Preaviso'), undefined);
});

test('un despido anterior al 6/3/2026 usa el texto que regía', () => {
  const antes = liquidar({ ...caso, egreso: '2026-03-05', promedio_convenio: 100_000 }, HOY)!;
  const despues = liquidar({ ...caso, egreso: '2026-03-06', promedio_convenio: 100_000 }, HOY)!;
  assert.equal(antes.rubros[0].norma, 'LCT, art. 245, texto de la Ley 25.877');
  assert.equal(despues.rubros[0].norma, 'LCT, art. 245');
  // Del 4/3/2019 al 5/3/2026, siete años; el piso del 67% salía de «Vizzoti».
  assert.equal(antes.rubros[0].monto, 824_100 * 7);
  assert.ok(antes.avisos.some((x) => x.includes('Vizzoti')) && !despues.avisos.some((x) => x.includes('Vizzoti')));
  // Quien ingresó antes del 9/7/2024 tenía tres meses de prueba.
  const corto = (ingreso: string, egreso: string) => liquidar({ ...caso, ingreso, egreso }, HOY)!.rubros[0].nombre;
  assert.equal(corto('2024-07-01', '2024-10-15'), 'Indemnización por antigüedad');
  assert.match(corto('2024-07-10', '2024-10-15'), /^Días trabajados/);
});

test('horas extra: solo lo que pasa de 48 por semana', () => {
  const h = (a: number, b: number, c = 0, d = 0) => horasExtra({ horas_dia: a, horas_sabado: b, horas_sabado_tarde: c, horas_domingo: d });
  assert.deepEqual(h(8, 8), { al50: 0, al100: 0 });
  assert.deepEqual(h(9, 3), { al50: 0, al100: 0 });
  assert.deepEqual(h(9, 9, 5), { al50: 5, al100: 1 });
  assert.deepEqual(h(8, 8, 0, 4), { al50: 0, al100: 4 });
});

test('vacaciones por antigüedad al 31 de diciembre', () => {
  assert.deepEqual([diasDeVacaciones('2022-01-10', 2026), diasDeVacaciones('2021-12-31', 2026), diasDeVacaciones('2015-05-01', 2026), diasDeVacaciones('2005-01-01', 2026)], [14, 21, 28, 35]);
});

test('no calcula sin los datos ni con una ley que no regía', () => {
  assert.deepEqual(faltaParaLiquidar(LIQUIDACION_VACIA, HOY).length, 3);
  assert.equal(liquidar({ ...caso, egreso: '2024-07-08' }, HOY), null);
  assert.match(faltaParaLiquidar({ ...caso, egreso: '2024-07-08' }, HOY)[0], /9\/7\/2024/);
  assert.equal(liquidar({ ...caso, egreso: '2018-05-05' }, HOY), null);
});

test('lo guardado vuelve igual', () => {
  assert.deepEqual(leerDeTexto(guardarComoTexto(caso)), caso);
  assert.deepEqual(leerDeTexto('cualquier cosa'), LIQUIDACION_VACIA);
  assert.deepEqual([leerNumero('$1.230.000,50'), leerNumero('780000'), leerNumero('8,5'), leerNumero(''), leerNumero('mucho')], [1230000.5, 780000, 8.5, 0, null]);
});

test('lo que la IA no encontró queda vacío', () => {
  const d = desdeLaIA({ ingreso: 'marzo', egreso: '2026-11-27', registrado: -1, horas_sabado: 4, horas_sabado_tarde: 9, despido: true });
  assert.deepEqual([d.ingreso, d.egreso, d.registrado, d.horas_sabado_tarde, d.preaviso], ['', '2026-11-27', 0, 4, false]);
});

test('no saber si le pagaron algo no es lo mismo que nada', () => {
  const con = (pagado: number | null) => ({ ...caso, pagado });
  const avisa = (d: DatosLiquidacion) => liquidar(d, HOY)!.reservados.some((x) => x.startsWith('No consta si la empresa pagó'));
  assert.deepEqual([avisa(con(null)), avisa(con(0)), avisa(con(600_000))], [true, false, false]);
  assert.equal(liquidar(con(null), HOY)!.total, liquidar(con(0), HOY)!.total);
  assert.ok(!guardarComoTexto(con(null)).includes('Ya pagado'));
  assert.ok(guardarComoTexto(con(0)).includes('Ya pagado al terminar: nada'));
  for (const d of [con(null), con(0)]) assert.deepEqual(leerDeTexto(guardarComoTexto(d)), d);
  assert.equal(leerDeTexto('Ya pagado al terminar: 0').pagado, null, 'antes se guardaba 0 también cuando no se sabía');
  assert.deepEqual([-1, 0, 5000, undefined].map((pagado) => desdeLaIA({ pagado }).pagado), [null, 0, 5000, null]);
});

test('solo en lo laboral privado con la relación terminada', () => {
  const p = { titulo: 'Despido', materia: 'laboral', hechos: '' };
  assert.ok(llevaLiquidacion(p));
  assert.ok(!llevaLiquidacion({ ...p, materia: 'Administrativo (empleo público)' }));
  assert.ok(!llevaLiquidacion({ ...p, titulo: 'Diferencias de sueldo' }));
});

test('el texto lleva cada norma y el total', () => {
  const t = textoDeLiquidacion(liquidar(caso, HOY)!);
  assert.ok(t.includes('$9.840.000 (LCT, art. 245)') && /Total: \$/.test(t) && t.length < 6000, t);
});

test('lo que se suele sumar va con su monto, fuera del total', () => {
  const d = { ...LIQUIDACION_VACIA, ingreso: '2019-03-11', egreso: '2026-12-04', registrado: 1_450_000, sin_registrar: 400_000, pagado: 900_000, horas_dia: 9, horas_sabado: 5, horas_sabado_tarde: 1 };
  const l = liquidar(d, '2027-01-01')!;
  assert.equal(l.total, 24_454_772.39);
  const aparte = l.avisos.filter((x) => x.includes('No está sumado al total')).join('\n');
  // 3.700.000, 1.611.290,32 y 2.775.000 sobre 12; y 1 h × 100 semanas × 9.250 × 50%.
  for (const m of ['$308.333,33', '$134.274,19 ', '$231.250 ', '$462.500 ']) assert.ok(aparte.includes(m), `${m}\n${aparte}`);
  // Sin preaviso omitido ni horas extra no hay nada para sumar.
  assert.ok(!liquidar({ ...d, preaviso: true, horas_dia: 8, horas_sabado: 0, horas_sabado_tarde: 0 }, '2027-01-01')!.avisos.some((x) => x.includes('No está sumado')));
});

const DESPIDO: DatosLiquidacion = { ...LIQUIDACION_VACIA, ingreso: '2019-03-11', ingreso_registrado: '2020-09-01', egreso: '2026-12-04', registrado: 1_450_000, sin_registrar: 400_000, pagado: 900_000, horas_dia: 9, horas_sabado: 5, horas_sabado_tarde: 1 };
const EL_DIA = '2027-01-01';

test('lo trabajado y la integración suman justo un sueldo, tenga el mes 28, 30 o 31 días', () => {
  for (const egreso of ['2026-12-04', '2026-11-04', '2026-04-29', '2025-02-10']) {
    const d = { ...DESPIDO, egreso };
    const suma = monto(d, 'Días trabajados', EL_DIA)! + monto(d, 'Integración', EL_DIA)!;
    assert.ok(Math.abs(suma - 1_850_000) < 0.011, `${egreso}: ${suma}`);
  }
  assert.equal(monto(DESPIDO, 'Días trabajados', EL_DIA), 238_709.68);
  assert.equal(monto(DESPIDO, 'Integración', EL_DIA), 1_611_290.32);
  // Cinco meses y 238.709,68, sobre 12 (LCT, art. 123).
  assert.equal(monto(DESPIDO, 'Aguinaldo', EL_DIA), 790_725.81);
});

test('la diferencia del adicional por antigüedad, a mano', () => {
  // De marzo a agosto faltan dos años; de septiembre a febrero, uno. Diciembre, 4 días de 31.
  const meses = 2 + 6 * 2 + 6 + 6 * 2 + 3 + 4 / 31;
  assert.ok(Math.abs(aniosSinContar('2019-03-11', '2020-09-01', '2025-01-01', '2026-12-04') - meses) < 1e-9);
  const d = { ...DESPIDO, basico: 1_000_000, adicional_antiguedad: 1 };
  assert.equal(monto(d, 'Diferencia en el adicional', EL_DIA), 351_290.32);
  // Sin el básico se avisa, para que se reclame igual.
  assert.ok(liquidar(DESPIDO, EL_DIA)!.avisos.some((x) => x.startsWith('Diferencia en el adicional') && x.includes('01/09/2020')));
  assert.ok(!liquidar({ ...DESPIDO, ingreso_registrado: '' }, EL_DIA)!.avisos.some((x) => x.includes('adicional por antigüedad')));
});

test('las horas extra habituales en la base, con su monto y sin pasar el tope', () => {
  const aparte = (d: DatosLiquidacion) => liquidar(d, EL_DIA)!.avisos.filter((x) => x.startsWith('Horas extra habituales')).join('\n');
  // 3 horas simples × 9.250 × 52 ÷ 12 = 120.250 por mes.
  for (const m of ['= $120.250 por mes', '$962.000 ', '$345.233,87 ', '$93.538,03 ']) assert.ok(aparte(DESPIDO).includes(m), `${m}\n${aparte(DESPIDO)}`);
  // Si el tope ya baja la base, sumarlas no cambia la antigüedad.
  assert.ok(!aparte({ ...DESPIDO, promedio_convenio: 600_000 }).includes('base de la indemnización'));
  assert.ok(!aparte({ ...DESPIDO, egreso: '2026-03-05' }).includes('base de la indemnización'));
});

test('en Comercio la app pone el tope y el adicional, según la provincia', () => {
  const d = conComercio({ ...DESPIDO, comercio: true }, 'tdf');
  assert.deepEqual([d.promedio_convenio, d.adicional_antiguedad], [1_538_615.43, 1]);
  assert.equal(conComercio({ ...DESPIDO, comercio: true }, 'mendoza').promedio_convenio, 1_282_179.53);
  assert.equal(conComercio({ ...DESPIDO, comercio: true }, 'otra').promedio_convenio, 0);
  // Lo que cargó el abogado queda; lo que puso la app sigue a la fecha.
  assert.equal(conComercio({ ...d, promedio_convenio: 2_000_000 }, 'tdf').promedio_convenio, 2_000_000);
  assert.equal(conComercio({ ...d, egreso: '2025-11-30' }, 'tdf').promedio_convenio, 1_447_326.65);
  const l = liquidar(d, EL_DIA)!;
  assert.ok(l.avisos.some((x) => x.includes('$4.615.846,29, no baja la base') && x.includes('Disposición 254/2026')), l.avisos.join('\n'));
  assert.ok(l.reservados.some((x) => x.includes('tope de Comercio')));
  assert.deepEqual(leerDeTexto(guardarComoTexto(d)), d);
});

test('pequeña empresa: un mes de preaviso solo si el abogado lo confirma', () => {
  assert.equal(monto(DESPIDO, 'Preaviso', EL_DIA), 3_700_000);
  assert.ok(liquidar(DESPIDO, EL_DIA)!.reservados.some((x) => x.includes('24.467')));
  const l = liquidar({ ...DESPIDO, pequena: true }, EL_DIA)!;
  assert.equal(l.rubros.find((r) => r.nombre === 'Preaviso omitido')?.monto, 1_850_000);
  assert.ok(!l.reservados.some((x) => x.includes('24.467')));
  assert.ok(!guardarComoTexto(DESPIDO).includes('Pequeña'));
});

test('el certificado todavía en plazo se avisa solo al abogado', () => {
  assert.equal(masHabiles('2026-12-04', 45), '2027-02-05');
  const l = liquidar(DESPIDO, EL_DIA)!;
  assert.ok(l.reservados.some((x) => x.includes('05/02/2027')) && !l.avisos.some((x) => x.includes('certificado')));
  assert.ok(!liquidar(DESPIDO, '2027-02-08')!.reservados.some((x) => x.includes('certificado')));
  const t = textoDeLiquidacion(liquidar(conComercio({ ...DESPIDO, comercio: true, basico: 1_000_000 }, 'tdf'), EL_DIA)!);
  assert.ok(t.indexOf('certificado') > t.indexOf('Solo para el abogado') && t.length < 6000, String(t.length));
});
