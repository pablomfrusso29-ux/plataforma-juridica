// Liquidación por despido en el empleo privado (Ley de Contrato de Trabajo).
// La cuenta la hace la app con reglas fijas, cada una con su norma: la IA solo
// lee los datos del caso, y el abogado los corrige. Usa el texto que regía el día
// del despido: el de la Ley 27.802 desde el 6/3/2026 y el anterior desde el
// 9/7/2024. Lo que no se puede saber con los datos cargados se dice; no se estima.
import { formatoCorto, leerFecha } from './fechas';
import type { Problema, RespuestaProblema } from './tipos';

export type DatosLiquidacion = {
  ingreso: string;
  egreso: string;
  /** Sueldo mensual del recibo y lo que se pagaba aparte. */
  registrado: number;
  sin_registrar: number;
  /** Lo que ya se pagó al terminar. */
  pagado: number;
  horas_dia: number;
  horas_sabado: number;
  /** De las del sábado, las posteriores a las 13. */
  horas_sabado_tarde: number;
  horas_domingo: number;
  /** Promedio mensual de las remuneraciones del convenio, para el tope del art. 245. */
  promedio_convenio: number;
  despido: boolean;
  preaviso: boolean;
};

export const LIQUIDACION_VACIA: DatosLiquidacion = {
  ingreso: '',
  egreso: '',
  registrado: 0,
  sin_registrar: 0,
  pagado: 0,
  horas_dia: 0,
  horas_sabado: 0,
  horas_sabado_tarde: 0,
  horas_domingo: 0,
  promedio_convenio: 0,
  despido: true,
  preaviso: false,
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
  const sumar = (nombre: string, cuenta: string, norma: string, monto: number) => monto > 0 && rubros.push({ nombre, cuenta, norma, monto: centavos(monto) });
  const reformada = d.egreso >= REFORMA;
  const mesesAPrueba = d.ingreso < LEY_BASES ? 3 : 6;
  const aPrueba = masMeses(d.ingreso, mesesAPrueba) > d.egreso;

  if (d.despido && aPrueba) avisos.push(mesesAPrueba === 3 ? 'No llega a tres meses, el período de prueba que regía cuando ingresó: no corresponde indemnización por despido ni integración (LCT, art. 92 bis, texto de la Ley 25.877). Ese texto obligaba a dar quince días de preaviso y no están en la cuenta.' : 'No llega a seis meses: está en período de prueba y no corresponde indemnización por despido, preaviso ni integración (LCT, art. 92 bis), salvo que el empleador haya perdido ese período.');
  if (d.despido && !aPrueba) {
    const tope = d.promedio_convenio * 3;
    const base = tope > 0 ? Math.min(sueldo, Math.max(tope, sueldo * 0.67)) : sueldo;
    const periodos = Math.max(1, anios + (fraccion ? 1 : 0));
    sumar('Indemnización por antigüedad', `${pesos(base)} × ${periodos} ${periodos === 1 ? 'período' : 'períodos'}`, reformada ? 'LCT, art. 245' : 'LCT, art. 245, texto de la Ley 25.877', base * periodos);
    avisos.push(
      tope > 0
        ? base < sueldo
          ? `Se aplicó el tope del convenio, que baja la base de ${pesos(sueldo)} a ${pesos(base)} (LCT, art. 245).${reformada ? '' : ` ${LIMITE_VIZZOTI}`}`
          : 'El tope del convenio no baja la base.'
        : `Falta controlar el tope del convenio (LCT, art. 245). ${reformada ? 'Aunque se aplique, la base no baja del 67% del sueldo.' : LIMITE_VIZZOTI}`,
    );
    if (!d.preaviso) {
      const n = anios > 5 || (anios === 5 && masMeses(d.ingreso, 60) < diaSiguiente(d.egreso)) ? 2 : 1;
      sumar('Preaviso omitido', `${pesos(sueldo)} × ${n} ${n === 1 ? 'mes' : 'meses'}`, 'LCT, arts. 231 y 232', sueldo * n);
      sumar('Integración del mes de despido', `${pesos(sueldo)} ÷ 30 × ${ultimo - dia} días`, 'LCT, art. 233', (sueldo / 30) * Math.min(30, ultimo - dia));
    }
  }

  // El mes entero vale 30 días.
  const primero = d.ingreso > `${d.egreso.slice(0, 7)}-01` ? partes(d.ingreso)[2] : 1;
  const trabajados = dia === ultimo && primero === 1 ? 30 : Math.min(30, dia - primero + 1);
  sumar(`Días trabajados de ${formatoCorto(d.egreso).slice(3)}`, `${pesos(sueldo)} ÷ 30 × ${trabajados}`, 'LCT, art. 74', (sueldo / 30) * trabajados);

  const semestre = `${a}-${m <= 6 ? '01' : '07'}-01`;
  const inicio = d.ingreso > semestre ? d.ingreso : semestre;
  const [ai, mi, di] = partes(inicio);
  const meses = (a - ai) * 12 + (m - mi);
  const enMeses = meses === 0 ? trabajados / 30 : (di === 1 ? 1 : (diasDelMes(ai, mi) - di + 1) / 30) + meses - 1 + trabajados / 30;
  sumar('Aguinaldo proporcional', `${pesos(sueldo)} × ${numero(enMeses)} meses ÷ 12`, 'LCT, arts. 121 y 123', (sueldo * enMeses) / 12);

  const desdeAnio = d.ingreso > `${a}-01-01` ? d.ingreso : `${a}-01-01`;
  const delAnio = dias(desdeAnio, d.egreso) + 1;
  const largo = dias(`${a}-01-01`, `${a + 1}-01-01`);
  const corresponden = diasDeVacaciones(d.ingreso, a);
  const vacaciones = (corresponden * delAnio) / largo;
  sumar('Vacaciones no gozadas', `${corresponden} días × ${delAnio} ÷ ${largo} = ${numero(vacaciones)} días, a ${pesos(sueldo / 25)} por día`, 'LCT, arts. 150, 155 y 156', vacaciones * (sueldo / 25));

  // Lo mensual prescribe a los dos años (LCT, art. 256).
  const corte = masMeses(hoy, -24);
  const desde = d.ingreso > corte ? d.ingreso : corte;
  const { al50, al100 } = horasExtra(d);
  if (al50 + al100 > 0 && desde <= d.egreso) {
    const semanas = Math.floor((dias(desde, d.egreso) + 1) / 7);
    const hora = sueldo / 200;
    const detalle = [al50 > 0 && `${numero(al50)} h al 50%`, al100 > 0 && `${numero(al100)} h al 100%`].filter(Boolean).join(' y ');
    sumar('Horas extra', `${detalle} por semana × ${semanas} semanas, desde el ${formatoCorto(desde)}, a ${pesos(hora)} la hora simple`, 'LCT, art. 201, y Ley 11.544, art. 1', semanas * hora * (al50 * 1.5 + al100 * 2));
    const alDoble = Math.min(al50, Math.max(0, d.horas_sabado_tarde - al100));
    if (alDoble > 0) aparte.push(`Diferencia por pagar al 100% ${numero(alDoble)} h por semana del sábado después de las 13, que la cuenta toma al 50%: ${numero(alDoble)} × ${semanas} semanas × ${pesos(hora)} × 50% = ${pesos(centavos(alDoble * semanas * hora * 0.5))} (LCT, art. 201)`);
    avisos.push('Las horas extra están calculadas sobre el último sueldo dividido 200 horas. Ese divisor es de uso habitual y no surge de una norma cargada: controlalo con el convenio y ajustá los meses con los recibos. No descuenta vacaciones ni licencias.');
  }
  if (d.ingreso < corte) avisos.push(`No se reclaman sueldos, diferencias ni horas extra anteriores al ${formatoCorto(corte)}: pasaron más de dos años (LCT, art. 256). Se cuenta desde hoy, sin sumar suspensiones ni interrupciones.`);
  if (!reformada && d.despido) avisos.push('El despido es anterior al 6/3/2026: la indemnización usa el texto del art. 245 que regía ese día, no el de la Ley 27.802.');
  if (d.sin_registrar > 0) avisos.push(`La base suma lo que figura en el recibo (${pesos(d.registrado)}) y lo pagado sin registrar (${pesos(d.sin_registrar)}).`);
  doceava('el preaviso', 'Preaviso omitido', 'LCT, arts. 121 y 232');
  doceava('la integración del mes de despido', 'Integración del mes de despido', 'LCT, arts. 121 y 233');
  doceava('las horas extra', 'Horas extra', 'LCT, art. 121');
  avisos.push(...aparte.map((x) => `${x}. No está sumado al total: decidí si lo reclamás.`));
  avisos.push('No incluye diferencias con el sueldo del convenio, vacaciones de años anteriores ni actualización e intereses (LCT, art. 276, o Ley 27.802, art. 55, si el juicio ya estaba en trámite el 6/3/2026).');

  const subtotal = centavos(rubros.reduce((n, r) => n + r.monto, 0));
  const pagado = Math.max(0, d.pagado);
  return { rubros, subtotal, pagado, total: Math.max(0, centavos(subtotal - pagado)), desde, avisos };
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
  ['egreso', 'Egreso'],
  ['registrado', 'Sueldo en el recibo'],
  ['sin_registrar', 'Pagado sin registrar por mes'],
  ['pagado', 'Ya pagado al terminar'],
  ['horas_dia', 'Horas por día, de lunes a viernes'],
  ['horas_sabado', 'Horas del sábado'],
  ['horas_sabado_tarde', 'De esas, después de las 13'],
  ['horas_domingo', 'Horas del domingo'],
  ['promedio_convenio', 'Sueldo promedio del convenio'],
  ['despido', 'Reclama indemnización por despido'],
  ['preaviso', 'Le dieron el preaviso'],
];

export function guardarComoTexto(d: DatosLiquidacion): string {
  return RENGLONES.flatMap(([k, nombre]) => {
    const v = d[k];
    if (typeof v === 'boolean') return `${nombre}: ${v ? 'sí' : 'no'}`;
    if (typeof v === 'string') return v ? `${nombre}: ${formatoCorto(v)}` : [];
    return v > 0 || k === 'pagado' ? `${nombre}: ${numero(v)}` : [];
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
  const d: Record<string, string | number | boolean> = { ...LIQUIDACION_VACIA };
  const porNombre = new Map(t.split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  for (const [k, nombre] of RENGLONES) {
    const v = porNombre.get(nombre);
    if (v === undefined) continue;
    const vacio = LIQUIDACION_VACIA[k];
    d[k] = typeof vacio === 'boolean' ? v === 'sí' : typeof vacio === 'string' ? (leerFecha(v) ?? '') : (leerNumero(v) ?? 0);
  }
  return d as DatosLiquidacion;
}

/** Lo que devolvió la IA, con lo que no surge en cero o vacío. */
export function desdeLaIA(x: Record<string, unknown>): DatosLiquidacion {
  const fecha = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(utc(v)) ? v : '');
  const n = (v: unknown, max = Infinity) => (typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= max ? v : 0);
  return {
    ingreso: fecha(x.ingreso),
    egreso: fecha(x.egreso),
    registrado: n(x.registrado),
    sin_registrar: n(x.sin_registrar),
    pagado: n(x.pagado),
    horas_dia: n(x.horas_dia, 24),
    horas_sabado: n(x.horas_sabado, 24),
    horas_sabado_tarde: Math.min(n(x.horas_sabado_tarde, 24), n(x.horas_sabado, 24)),
    horas_domingo: n(x.horas_domingo, 24),
    promedio_convenio: 0,
    despido: x.despido !== false,
    preaviso: x.preaviso === true,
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
