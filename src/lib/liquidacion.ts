// Liquidación por despido en el empleo privado (Ley de Contrato de Trabajo).
// La cuenta la hace la app con reglas fijas, cada una con su norma: la IA solo
// lee los datos del caso, y el abogado los corrige. Usa el texto que regía el día
// del despido: el de la Ley 27.802 desde el 6/3/2026 y el anterior desde el
// 9/7/2024. Lo que no se puede saber con los datos cargados se dice; no se estima.
import { formatoCorto, leerFecha } from './fechas';
import type { Problema, RespuestaProblema } from './tipos';
import { promedioDeComercio, quePromedioEs, ULTIMO_TOPE } from './topes-comercio';

export type DatosLiquidacion = {
  ingreso: string;
  /** La fecha que figura en el recibo, si es posterior a la real. */
  ingreso_registrado: string;
  egreso: string;
  /** Sueldo mensual del recibo y lo que se pagaba aparte. */
  registrado: number;
  sin_registrar: number;
  /** Lo que ya se pagó al terminar; null si no se sabe, que no es lo mismo que nada. */
  pagado: number | null;
  horas_dia: number;
  horas_sabado: number;
  /** De las del sábado, las posteriores a las 13. */
  horas_sabado_tarde: number;
  horas_domingo: number;
  /** Promedio mensual de las remuneraciones del convenio, para el tope del art. 245. */
  promedio_convenio: number;
  /** Básico de la categoría y lo que suma el convenio por cada año, en %. */
  basico: number;
  adicional_antiguedad: number;
  /** Convenio 130/75: la app completa sola el promedio del tope y el adicional. */
  comercio: boolean;
  despido: boolean;
  preaviso: boolean;
  /** Pequeña empresa de la Ley 24.467: lo confirma el abogado, la IA no lo decide. */
  pequena: boolean;
};

export const LIQUIDACION_VACIA: DatosLiquidacion = {
  ingreso: '',
  ingreso_registrado: '',
  egreso: '',
  registrado: 0,
  sin_registrar: 0,
  pagado: null,
  horas_dia: 0,
  horas_sabado: 0,
  horas_sabado_tarde: 0,
  horas_domingo: 0,
  promedio_convenio: 0,
  basico: 0,
  adicional_antiguedad: 0,
  comercio: false,
  despido: true,
  preaviso: false,
  pequena: false,
};

export type Rubro = { nombre: string; cuenta: string; norma: string; monto: number };
export type Liquidacion = {
  rubros: Rubro[];
  subtotal: number;
  pagado: number;
  total: number;
  /** Desde qué día se puede reclamar lo mensual. */
  desde: string;
  /** Supuestos de la cuenta y lo que no incluye. */
  avisos: string[];
  /** Lo que tiene que controlar el abogado y no va en el escrito. */
  reservados: string[];
};

/** Ley 27.802, art. 217: cambió, entre otros, el art. 245 de la LCT. */
export const REFORMA = '2026-03-06';
/** Ley 27.742: derogó las multas (arts. 99 y 100) y llevó el período de prueba de tres a seis meses (art. 91). */
export const LEY_BASES = '2024-07-09';
export const REGIMEN_SIN_CARGAR = 'el régimen anterior al 9/7/2024, que la app todavía no calcula porque tenía otras multas y otro período de prueba';

/** El texto anterior no tenía piso: lo puso la Corte. */
export const LIMITE_VIZZOTI = 'El tope no puede bajar la base más de un 33%, según la Corte Suprema en «Vizzoti», 14/9/2004.';

const partes = (iso: string) => iso.split('-').map(Number) as [number, number, number];
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const dias = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86_400_000);
const diasDelMes = (a: number, m: number) => new Date(Date.UTC(a, m, 0)).getUTCDate();
export const masMeses = (iso: string, n: number) => {
  const [a, m, d] = partes(iso);
  const total = a * 12 + (m - 1) + n;
  const [aa, mm] = [Math.floor(total / 12), (total % 12) + 1];
  return `${aa}-${String(mm).padStart(2, '0')}-${String(Math.min(d, diasDelMes(aa, mm))).padStart(2, '0')}`;
};
export const diaSiguiente = (iso: string) => new Date(utc(iso) + 86_400_000).toISOString().slice(0, 10);
const pesos = (n: number) => `$${(Math.round(n * 100) / 100).toLocaleString('es-AR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export { pesos };
export const numero = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 });
export const centavos = (n: number) => Math.round(n * 100) / 100;

/** Años cumplidos y si lo que sobra pasa de tres meses. El último día trabajado cuenta. */
export function antiguedad(ingreso: string, egreso: string) {
  const fin = diaSiguiente(egreso);
  let anios = 0;
  while (masMeses(ingreso, (anios + 1) * 12) <= fin) anios++;
  const aniversario = masMeses(ingreso, anios * 12);
  return { anios, fraccion: masMeses(aniversario, 3) < fin, resto: dias(aniversario, fin) };
}

export function diasDeVacaciones(ingreso: string, anio: number): number {
  const { anios, resto } = antiguedad(ingreso, `${anio}-12-31`);
  const masDe = (n: number) => anios > n || (anios === n && resto > 0);
  return masDe(20) ? 35 : masDe(10) ? 28 : masDe(5) ? 21 : 14;
}

/** Qué falta para poder calcular; vacío si alcanza. */
export function faltaParaLiquidar(d: DatosLiquidacion, hoy: string): string[] {
  const falta: string[] = [];
  if (!d.ingreso) falta.push('la fecha real de ingreso');
  if (!d.egreso) falta.push('la fecha en que terminó');
  if (!(d.registrado + d.sin_registrar > 0)) falta.push('el sueldo mensual');
  if (falta.length) return falta;
  if (d.egreso < d.ingreso) return ['una fecha de egreso posterior al ingreso'];
  if (d.egreso > hoy) return ['una fecha de egreso que ya haya pasado'];
  if (d.egreso < LEY_BASES) return [REGIMEN_SIN_CARGAR];
  return [];
}

/**
 * Meses que se deben por cada año de antigüedad que el recibo no cuenta: si en un
 * mes faltaban dos años, suma 2. El año se cumple el primer día del mes, como dice
 * el convenio de Comercio (art. 33); el primer mes y el último van por sus días.
 */
export function aniosSinContar(ingreso: string, registrado: string, desde: string, hasta: string): number {
  const mes = (iso: string) => partes(iso)[0] * 12 + partes(iso)[1] - 1;
  const cumplidos = (alta: string, m: number) => Math.max(0, Math.floor((m - mes(alta)) / 12));
  let suma = 0;
  for (let m = mes(desde); m <= mes(hasta); m++) {
    const largo = diasDelMes(Math.floor(m / 12), (m % 12) + 1);
    const primero = m === mes(desde) ? partes(desde)[2] : 1;
    const ultimo = m === mes(hasta) ? partes(hasta)[2] : largo;
    suma += ((cumplidos(ingreso, m) - cumplidos(registrado, m)) * (ultimo - primero + 1)) / largo;
  }
  return suma;
}

/** Cuándo se cumplen `n` días hábiles sin contar feriados: el vencimiento real nunca es anterior. */
export function masHabiles(iso: string, n: number): string {
  let dia = iso;
  for (let faltan = n; faltan > 0; ) {
    dia = diaSiguiente(dia);
    if (new Date(utc(dia)).getUTCDay() % 6 !== 0) faltan--;
  }
  return dia;
}

/** Horas que pasan de 48 por semana, y cuáles van al doble. */
export function horasExtra(d: Pick<DatosLiquidacion, 'horas_dia' | 'horas_sabado' | 'horas_sabado_tarde' | 'horas_domingo'>) {
  const total = Math.max(0, d.horas_dia * 5 + d.horas_sabado + d.horas_domingo - 48);
  const tarde = Math.min(d.horas_sabado_tarde, Math.max(0, d.horas_sabado - 8));
  const al100 = Math.min(total, tarde + d.horas_domingo);
  return { al50: total - al100, al100 };
}

export function liquidar(d: DatosLiquidacion, hoy: string): Liquidacion | null {
  return faltaParaLiquidar(d, hoy).length ? null : hacerCuenta(d, hoy);
}

/** La cuenta sin controlar los datos ni la fecha de la ley: eso lo hace quien la llama. */
export function hacerCuenta(d: DatosLiquidacion, hoy: string): Liquidacion {
  const sueldo = d.registrado + d.sin_registrar;
  const { anios, fraccion } = antiguedad(d.ingreso, d.egreso);
  const [a, m, dia] = partes(d.egreso);
  const ultimo = diasDelMes(a, m);
  const rubros: Rubro[] = [];
  /** Lo que se suele sumar y decide el abogado: va con su monto, fuera del total. */
  const aparte: string[] = [];
  const doceava = (sobre: string, nombre: string, norma: string) => {
    const r = rubros.find((x) => x.nombre === nombre);
    if (r) aparte.push(`Aguinaldo sobre ${sobre}: ${pesos(r.monto)} ÷ 12 = ${pesos(centavos(r.monto / 12))} (${norma})`);
  };
  const avisos: string[] = [];
  const reservados: string[] = [];
  const sumar = (nombre: string, cuenta: string, norma: string, monto: number) => monto > 0 && rubros.push({ nombre, cuenta, norma, monto: centavos(monto) });
  const reformada = d.egreso >= REFORMA;
  const mesesAPrueba = d.ingreso < LEY_BASES ? 3 : 6;
  const aPrueba = masMeses(d.ingreso, mesesAPrueba) > d.egreso;
  const hora = sueldo / 200;
  const { al50, al100 } = horasExtra(d);
  const extraSemanal = hora * (al50 * 1.5 + al100 * 2);
  /** Promedio mensual de las horas extra, con el mismo horario todo el año. */
  const extraMensual = centavos((extraSemanal * 52) / 12);
  const cuentaExtra = `${pesos(extraSemanal)} por semana × 52 ÷ 12 = ${pesos(extraMensual)} por mes`;

  if (d.despido && aPrueba) avisos.push(mesesAPrueba === 3 ? 'No llega a tres meses, el período de prueba que regía cuando ingresó: no corresponde indemnización por despido ni integración (LCT, art. 92 bis, texto de la Ley 25.877). Ese texto obligaba a dar quince días de preaviso y no están en la cuenta.' : 'No llega a seis meses: está en período de prueba y no corresponde indemnización por despido, preaviso ni integración (LCT, art. 92 bis), salvo que el empleador haya perdido ese período.');
  if (d.despido && !aPrueba) {
    const tope = d.promedio_convenio * 3;
    const conTope = (x: number) => (tope > 0 ? Math.min(x, Math.max(tope, x * 0.67)) : x);
    const base = conTope(sueldo);
    const fuente = quePromedioEs(d.promedio_convenio);
    const deDonde = fuente ? ` El promedio de ${pesos(d.promedio_convenio)} es el de Comercio desde el ${formatoCorto(fuente.desde)} (${fuente.norma}).` : '';
    const periodos = Math.max(1, anios + (fraccion ? 1 : 0));
    sumar('Indemnización por antigüedad', `${pesos(base)} × ${periodos} ${periodos === 1 ? 'período' : 'períodos'}`, reformada ? 'LCT, art. 245' : 'LCT, art. 245, texto de la Ley 25.877', base * periodos);
    avisos.push(
      tope > 0
        ? base < sueldo
          ? `Se aplicó el tope del convenio, que baja la base de ${pesos(sueldo)} a ${pesos(base)} (LCT, art. 245).${reformada ? '' : ` ${LIMITE_VIZZOTI}`}${deDonde}`
          : `El tope del convenio, de ${pesos(tope)}, no baja la base.${deDonde}`
        : `Falta controlar el tope del convenio (LCT, art. 245). ${reformada ? 'Aunque se aplique, la base no baja del 67% del sueldo.' : LIMITE_VIZZOTI}`,
    );
    if (fuente && fuente.desde === ULTIMO_TOPE.desde && d.egreso > masMeses(ULTIMO_TOPE.desde, 1)) reservados.push(`El tope de Comercio usado rige desde el ${formatoCorto(fuente.desde)} y es el último que tiene la app. Confirmá si se publicó otro antes del despido.`);
    // El texto de la Ley 27.802 nombra las horas extra y fija cómo se promedian.
    const mas = conTope(sueldo + extraMensual) - base;
    if (reformada && mas > 0) {
      aparte.push(`Horas extra habituales en la base de la indemnización por antigüedad: ${cuentaExtra}, × ${periodos} = ${pesos(centavos(mas * periodos))} (LCT, art. 245)`);
      reservados.push('Sumar las horas extra a la base supone que se hicieron al menos en seis meses del último año. La empresa puede objetar que el art. 245 habla de lo «devengado y pagado» y que estas horas no se pagaron.');
    }
    if (!d.preaviso) {
      const larga = anios > 5 || (anios === 5 && masMeses(d.ingreso, 60) < diaSiguiente(d.egreso));
      const n = larga && !d.pequena ? 2 : 1;
      sumar('Preaviso omitido', `${pesos(sueldo)} × ${n} ${n === 1 ? 'mes' : 'meses'}`, larga && d.pequena ? 'LCT, art. 232, y Ley 24.467, art. 95' : 'LCT, arts. 231 y 232', sueldo * n);
      if (n === 2) reservados.push(`Preguntá cuántas personas trabajan en la empresa. Si es una pequeña empresa, de hasta 40 trabajadores y con una facturación menor al límite de su actividad, el preaviso es de un mes y no de dos: serían ${pesos(sueldo)} menos (Ley 24.467, arts. 83 y 95).`);
      sumar('Integración del mes de despido', `${pesos(sueldo)} ÷ ${ultimo} × ${ultimo - dia} días`, 'LCT, art. 233', (sueldo / ultimo) * (ultimo - dia));
      if (extraMensual > 0) {
        const suma = extraMensual * (n + (ultimo - dia) / ultimo);
        aparte.push(`Horas extra habituales en el preaviso${ultimo > dia ? ' y la integración' : ''}: ${cuentaExtra}, × ${n}${ultimo > dia ? ` más ${ultimo - dia} días de ${ultimo}` : ''} = ${pesos(centavos(suma))} (LCT, arts. 232 y 233)`);
      }
    }
  }

  // El sueldo se divide por los días que tiene ese mes: así lo trabajado más la
  // integración da justo un sueldo. El 25 del art. 155 es solo para las vacaciones.
  const primero = d.ingreso > `${d.egreso.slice(0, 7)}-01` ? partes(d.ingreso)[2] : 1;
  const trabajados = dia - primero + 1;
  sumar(`Días trabajados de ${formatoCorto(d.egreso).slice(3)}`, `${pesos(sueldo)} ÷ ${ultimo} × ${trabajados} ${trabajados === 1 ? 'día' : 'días'}`, 'LCT, art. 74', (sueldo / ultimo) * trabajados);

  const semestre = `${a}-${m <= 6 ? '01' : '07'}-01`;
  const inicio = d.ingreso > semestre ? d.ingreso : semestre;
  const [ai, mi, di] = partes(inicio);
  const meses = (a - ai) * 12 + (m - mi);
  const enMeses = meses === 0 ? trabajados / ultimo : (diasDelMes(ai, mi) - di + 1) / diasDelMes(ai, mi) + meses - 1 + trabajados / ultimo;
  sumar('Aguinaldo proporcional', `${pesos(sueldo)} × ${numero(enMeses)} meses ÷ 12`, 'LCT, arts. 121 y 123', (sueldo * enMeses) / 12);

  const desdeAnio = d.ingreso > `${a}-01-01` ? d.ingreso : `${a}-01-01`;
  const delAnio = dias(desdeAnio, d.egreso) + 1;
  const largo = dias(`${a}-01-01`, `${a + 1}-01-01`);
  const corresponden = diasDeVacaciones(d.ingreso, a);
  const vacaciones = (corresponden * delAnio) / largo;
  sumar('Vacaciones no gozadas', `${corresponden} días × ${delAnio} ÷ ${largo} = ${numero(vacaciones)} días, a ${pesos(sueldo / 25)} por día`, 'LCT, arts. 150, 155 y 156', vacaciones * (sueldo / 25));
  if (extraMensual > 0) aparte.push(`Horas extra habituales en las vacaciones no gozadas: ${cuentaExtra}, ÷ 25 × ${numero(vacaciones)} días = ${pesos(centavos((extraMensual / 25) * vacaciones))} (LCT, arts. 155 y 156)`);

  // Lo mensual prescribe a los dos años (LCT, art. 256).
  const corte = masMeses(hoy, -24);
  const desde = d.ingreso > corte ? d.ingreso : corte;
  if (al50 + al100 > 0 && desde <= d.egreso) {
    const semanas = Math.floor((dias(desde, d.egreso) + 1) / 7);
    const detalle = [al50 > 0 && `${numero(al50)} h al 50%`, al100 > 0 && `${numero(al100)} h al 100%`].filter(Boolean).join(' y ');
    sumar('Horas extra', `${detalle} por semana × ${semanas} semanas, desde el ${formatoCorto(desde)}, a ${pesos(hora)} la hora simple`, 'LCT, art. 201, y Ley 11.544, art. 1', semanas * extraSemanal);
    const alDoble = Math.min(al50, Math.max(0, d.horas_sabado_tarde - al100));
    if (alDoble > 0) aparte.push(`Diferencia por pagar al 100% ${numero(alDoble)} h por semana del sábado después de las 13, que la cuenta toma al 50%: ${numero(alDoble)} × ${semanas} semanas × ${pesos(hora)} × 50% = ${pesos(centavos(alDoble * semanas * hora * 0.5))} (LCT, art. 201)`);
    avisos.push('Las horas extra están calculadas sobre el último sueldo dividido 200 horas. Ese divisor es de uso habitual y no surge de una norma cargada: controlalo con el convenio y ajustá los meses con los recibos. No descuenta vacaciones ni licencias.');
  }
  if (d.ingreso_registrado > d.ingreso && desde <= d.egreso) {
    const alta = formatoCorto(d.ingreso_registrado);
    if (d.basico > 0 && d.adicional_antiguedad > 0) {
      const faltan = aniosSinContar(d.ingreso, d.ingreso_registrado, desde, d.egreso);
      const porAnio = (d.basico * d.adicional_antiguedad) / 100;
      sumar('Diferencia en el adicional por antigüedad', `${numero(d.adicional_antiguedad)}% de ${pesos(d.basico)} = ${pesos(porAnio)} por año de antigüedad, × ${numero(faltan)} meses por los años que el recibo no cuenta, desde el ${formatoCorto(desde)}`, d.comercio ? 'Convenio 130/75, art. 24, y LCT, art. 256' : 'el convenio aplicable y LCT, art. 256', porAnio * faltan);
      avisos.push(`La diferencia del adicional por antigüedad compara el ingreso real con el del recibo (${alta}). Toma el último básico para todos los meses: ajustala con los recibos.`);
    } else {
      avisos.push(`Diferencia en el adicional por antigüedad: el recibo la cuenta desde el ${alta} y no desde el ingreso real. ${d.comercio ? `El convenio de Comercio paga ${numero(d.adicional_antiguedad || ADICIONAL_COMERCIO)}% del básico por año (convenio 130/75, art. 24, y escalas de la Disposición 602/2024): corresponde` : 'Si el convenio paga ese adicional, corresponde'} reclamarla mes por mes desde el ${formatoCorto(desde)} (LCT, arts. 55 y 256). Falta el monto: se calcula con el básico de la categoría.`);
    }
  }
  // Los 45 días hábiles son del texto de la Ley 27.802.
  const certificado = masHabiles(d.egreso, 45);
  if (reformada && hoy <= certificado) reservados.push(`El plazo para entregar el certificado de trabajo todavía no venció: son 45 días hábiles desde el ${formatoCorto(d.egreso)} y terminan el ${formatoCorto(certificado)}, o después si hubo feriados. Pedilo para cuando venza, y fijate antes si está disponible en la página de ARCA (LCT, art. 80).`);
  if (d.ingreso < corte) avisos.push(`No se reclaman sueldos, diferencias ni horas extra anteriores al ${formatoCorto(corte)}: pasaron más de dos años (LCT, art. 256). Se cuenta desde hoy, sin sumar suspensiones ni interrupciones.`);
  if (!reformada && d.despido) avisos.push('El despido es anterior al 6/3/2026: la indemnización usa el texto del art. 245 que regía ese día, no el de la Ley 27.802.');
  if (d.sin_registrar > 0) avisos.push(`La base suma lo que figura en el recibo (${pesos(d.registrado)}) y lo pagado sin registrar (${pesos(d.sin_registrar)}).`);
  doceava('el preaviso', 'Preaviso omitido', 'LCT, arts. 121 y 232');
  doceava('la integración del mes de despido', 'Integración del mes de despido', 'LCT, arts. 121 y 233');
  doceava('las horas extra', 'Horas extra', 'LCT, art. 121');
  doceava('la diferencia del adicional por antigüedad', 'Diferencia en el adicional por antigüedad', 'LCT, art. 121');
  avisos.push(...aparte.map((x) => `${x}. No está sumado al total: decidí si lo reclamás.`));
  avisos.push('No incluye otras diferencias con el sueldo del convenio, vacaciones de años anteriores ni actualización e intereses (LCT, art. 276, o Ley 27.802, art. 55, si el juicio ya estaba en trámite el 6/3/2026).');

  const subtotal = centavos(rubros.reduce((n, r) => n + r.monto, 0));
  if (d.pagado === null) reservados.push('No consta si la empresa pagó algo al terminar, y la cuenta no descuenta nada. Preguntáselo al cliente y cargalo en «Ya pagado al terminar»; si no pagó nada, poné 0.');
  const pagado = Math.max(0, d.pagado ?? 0);
  return { rubros, subtotal, pagado, total: Math.max(0, centavos(subtotal - pagado)), desde, avisos, reservados };
}

/** La cuenta como la lee quien redacta. */
export function textoDeLiquidacion(l: Liquidacion): string {
  return [
    ...l.rubros.map((r) => `- ${r.nombre}: ${r.cuenta} = ${pesos(r.monto)} (${r.norma})`),
    `Subtotal: ${pesos(l.subtotal)}`,
    l.pagado > 0 && `Menos lo ya pagado, a cuenta (LCT, art. 260): ${pesos(l.pagado)}`,
    `Total: ${pesos(l.total)}`,
    'Supuestos:',
    ...l.avisos.map((x) => `- ${x}`),
    l.reservados.length > 0 && 'Solo para el abogado. Nada de esto va en el escrito, ni como aclaración: va en faltantes, con «Confirmá: »:',
    ...l.reservados.map((x) => `- ${x}`),
  ]
    .filter(Boolean)
    .join('\n');
}

// --- Dónde se guarda ------------------------------------------------------------
// Es un dato más del caso, en renglones que se leen solos: así lo usan también el
// análisis y quien redacta, sin una tabla aparte.

export const PREGUNTA_LIQUIDACION = 'Datos para la liquidación';
export const SIN_REVISAR = 'Los leyó la IA del caso; falta que el abogado los revise.';

const RENGLONES: [keyof DatosLiquidacion, string][] = [
  ['ingreso', 'Ingreso real'],
  ['ingreso_registrado', 'Ingreso según el recibo'],
  ['egreso', 'Egreso'],
  ['registrado', 'Sueldo en el recibo'],
  ['sin_registrar', 'Pagado sin registrar por mes'],
  ['pagado', 'Ya pagado al terminar'],
  ['horas_dia', 'Horas por día, de lunes a viernes'],
  ['horas_sabado', 'Horas del sábado'],
  ['horas_sabado_tarde', 'De esas, después de las 13'],
  ['horas_domingo', 'Horas del domingo'],
  ['promedio_convenio', 'Sueldo promedio del convenio'],
  ['basico', 'Básico de la categoría'],
  ['adicional_antiguedad', 'Adicional del convenio por año de antigüedad, en %'],
  ['comercio', 'Convenio de Comercio (130/75)'],
  ['pequena', 'Pequeña empresa (Ley 24.467)'],
  ['despido', 'Reclama indemnización por despido'],
  ['preaviso', 'Le dieron el preaviso'],
];

/** El cero va en palabras: los textos de antes decían «0» también cuando no se sabía. */
const NO_PAGO = 'nada';

export function guardarComoTexto(d: DatosLiquidacion): string {
  return RENGLONES.flatMap(([k, nombre]) => {
    const v = d[k];
    // Un «no» acá querría decir «no se sabe», y este texto también lo lee la IA.
    if ((k === 'comercio' || k === 'pequena') && !v) return [];
    if (typeof v === 'boolean') return `${nombre}: ${v ? 'sí' : 'no'}`;
    if (typeof v === 'string') return v ? `${nombre}: ${formatoCorto(v)}` : [];
    if (v === 0 && k === 'pagado') return `${nombre}: ${NO_PAGO}`;
    return v ? `${nombre}: ${numero(v)}` : [];
  }).join('\n');
}

/** «1.230.000,50» → 1230000.5; null si no es un número. */
export function leerNumero(t: string): number | null {
  const x = t.replace(/[$\s]/g, '');
  if (!x) return 0;
  if (!/^\d{1,3}(\.\d{3})+(,\d+)?$|^\d+([.,]\d{1,2})?$/.test(x)) return null;
  return Number(/^\d{1,3}(\.\d{3})+/.test(x) ? x.replace(/\./g, '').replace(',', '.') : x.replace(',', '.'));
}

export function leerDeTexto(t: string): DatosLiquidacion {
  const d: Record<string, string | number | boolean | null> = { ...LIQUIDACION_VACIA };
  const porNombre = new Map(t.split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  for (const [k, nombre] of RENGLONES) {
    const v = porNombre.get(nombre);
    if (v === undefined) continue;
    if (k === 'pagado') {
      d[k] = v === NO_PAGO ? 0 : leerNumero(v) || null;
      continue;
    }
    const vacio = LIQUIDACION_VACIA[k];
    d[k] = typeof vacio === 'boolean' ? v === 'sí' : typeof vacio === 'string' ? (leerFecha(v) ?? '') : (leerNumero(v) ?? 0);
  }
  return d as DatosLiquidacion;
}

/** Lo que devolvió la IA, con lo que no surge en cero o vacío, y lo ya pagado en null. */
export function desdeLaIA(x: Record<string, unknown>, jurisdiccion = ''): DatosLiquidacion {
  const fecha = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(utc(v)) ? v : '');
  const n = (v: unknown, max = Infinity) => (typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= max ? v : 0);
  return conComercio({
    ingreso: fecha(x.ingreso),
    ingreso_registrado: fecha(x.ingreso_registrado),
    egreso: fecha(x.egreso),
    registrado: n(x.registrado),
    sin_registrar: n(x.sin_registrar),
    pagado: x.pagado === 0 ? 0 : n(x.pagado) || null,
    horas_dia: n(x.horas_dia, 24),
    horas_sabado: n(x.horas_sabado, 24),
    horas_sabado_tarde: Math.min(n(x.horas_sabado_tarde, 24), n(x.horas_sabado, 24)),
    horas_domingo: n(x.horas_domingo, 24),
    promedio_convenio: 0,
    basico: n(x.basico),
    adicional_antiguedad: 0,
    comercio: x.comercio === true,
    despido: x.despido !== false,
    preaviso: x.preaviso === true,
    pequena: false,
  }, jurisdiccion);
}

/** El convenio de Comercio paga 1% del básico por año (anexo de la Disposición 602/2024). */
const ADICIONAL_COMERCIO = 1;

/** Completa lo que la app ya sabe del convenio de Comercio. Lo que cargó el abogado no se toca. */
export function conComercio(d: DatosLiquidacion, jurisdiccion: string): DatosLiquidacion {
  const propio = d.promedio_convenio > 0 && !quePromedioEs(d.promedio_convenio);
  if (!d.comercio) return d;
  return {
    ...d,
    promedio_convenio: propio ? d.promedio_convenio : promedioDeComercio(d.egreso, jurisdiccion),
    adicional_antiguedad: d.adicional_antiguedad || ADICIONAL_COMERCIO,
  };
}

export const respuestaDeLiquidacion = (problemaId: string, respuestas: RespuestaProblema[] | null | undefined) =>
  (respuestas ?? []).find((r) => r.problema_id === problemaId && r.pregunta === PREGUNTA_LIQUIDACION) ?? null;

const llano = (t: string | null | undefined) => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** El empleo público tiene otro régimen. */
export function esLaboralPrivado(materia: string | null | undefined): boolean {
  const m = llano(materia);
  return /laboral|contrato de trabajo|derecho del trabajo/.test(m) && !/public/.test(m);
}

/** Un problema laboral privado en el que terminó la relación. */
export function llevaLiquidacion(p: Pick<Problema, 'materia' | 'titulo' | 'hechos'>): boolean {
  return esLaboralPrivado(p.materia) && /despid|despedid|renunci|extincion|desvincul|echaron/.test(llano(`${p.titulo} ${p.hechos}`));
}
