// Cuánto arriesga la empresa en un juicio por despido: el mejor caso, el
// intermedio y el peor. Es solo para el abogado: se guarda entre las decisiones
// del problema, bajo una clave que ni el análisis ni quien redacta leen, para que
// la contestación no le haga la cuenta al actor.
// Las cuentas son las de la liquidación. No pone probabilidades ni estima lo que
// falta: lo dice.
import { formatoCorto } from './fechas';
import { centavos, diaSiguiente, hacerCuenta, LEY_BASES, LIMITE_VIZZOTI, LIQUIDACION_VACIA, llevaLiquidacion, masMeses, pesos, REFORMA, REGIMEN_SIN_CARGAR, type DatosLiquidacion, type Rubro } from './liquidacion';
import type { Problema } from './tipos';

export type DatosEscenarios = {
  /** El día del despido, según la demanda. */
  egreso: string;
  /** Si la empresa sostiene que venció un plazo fijo, cuándo. */
  vencimiento: string;
  /** Hay constancia del aviso del art. 94. */
  aviso_vencimiento: boolean;
  preaviso: boolean;
  ingreso_demanda: string;
  ingreso_empresa: string;
  sueldo_demanda: number;
  sueldo_empresa: number;
  promedio_convenio: number;
  /** Diferencias y otros rubros mensuales: lo que se reclama y lo que podría prosperar. */
  diferencias: number;
  diferencias_probables: number;
  pagado: number;
  /** Cuándo empezó el juicio: de eso depende cómo se actualiza. */
  inicio_juicio: string;
  /** Un porcentaje cargado a mano, que reemplaza a la cuenta con los índices. */
  actualizacion: number;
  /** El abogado ya miró los datos que leyó la IA. */
  revisado: boolean;
  dudas: string[];
};

export const ESCENARIOS_VACIO: DatosEscenarios = {
  egreso: '',
  vencimiento: '',
  aviso_vencimiento: false,
  preaviso: false,
  ingreso_demanda: '',
  ingreso_empresa: '',
  sueldo_demanda: 0,
  sueldo_empresa: 0,
  promedio_convenio: 0,
  diferencias: 0,
  diferencias_probables: 0,
  pagado: 0,
  inicio_juicio: '',
  actualizacion: 0,
  revisado: false,
  dudas: [],
};

/** `sumas`: cada parte del rubro con el día en que se debía pagar. */
export type RubroConFecha = Rubro & { sumas: Suma[] };
export type Suma = { monto: number; debida: string };
/** Cuánto valen hoy esas sumas; null si faltan índices. */
export type Actualizar = (sumas: Suma[]) => number | null;

export type Escenario = {
  id: 'mejor' | 'intermedio' | 'peor';
  nombre: string;
  /** Qué tiene que pasar en el juicio para llegar acá. */
  si: string;
  rubros: RubroConFecha[];
  subtotal: number;
  actualizacion: number;
  total: number;
  /** Lo que hace tambalear este escenario con los datos cargados. */
  alerta: string | null;
};
export type Escenarios = { lista: [Escenario, Escenario, Escenario]; avisos: string[] };

export function faltaParaEscenarios(d: DatosEscenarios, hoy: string): string[] {
  const falta: string[] = [];
  if (!d.egreso) falta.push('la fecha del despido');
  if (!d.ingreso_demanda && !d.ingreso_empresa) falta.push('la fecha de ingreso');
  if (!(d.sueldo_demanda > 0) && !(d.sueldo_empresa > 0)) falta.push('el sueldo mensual');
  if (falta.length) return falta;
  const ultimo = [d.ingreso_demanda, d.ingreso_empresa].sort()[1];
  if (d.egreso < ultimo) return ['una fecha de despido posterior al ingreso'];
  if (d.egreso > hoy) return ['una fecha de despido que ya haya pasado'];
  if (d.inicio_juicio && (d.inicio_juicio < d.egreso || d.inicio_juicio > hoy)) return ['una fecha de inicio del juicio posterior al despido y que ya haya pasado'];
  if (d.egreso < LEY_BASES) return [REGIMEN_SIN_CARGAR];
  if (d.vencimiento && (d.vencimiento > d.egreso || d.vencimiento < ultimo)) return ['un vencimiento del contrato entre el ingreso y el despido'];
  return [];
}

const mes = (iso: string) => iso.slice(0, 7);
const cuantosMeses = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
const finDeMes = (iso: string, mas: number) => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) + mas, 0)).toISOString().slice(0, 10);
const finDelSemestre = (iso: string) => (iso.slice(5, 7) <= '06' ? `${iso.slice(0, 4)}-06-30` : `${iso.slice(0, 4)}-12-31`);

export function calcularEscenarios(d: DatosEscenarios, hoy: string, actualizar?: Actualizar): Escenarios | null {
  if (faltaParaEscenarios(d, hoy).length) return null;
  const empresa = { ingreso: d.ingreso_empresa || d.ingreso_demanda, sueldo: d.sueldo_empresa || d.sueldo_demanda };
  const demanda = { ingreso: d.ingreso_demanda || d.ingreso_empresa, sueldo: d.sueldo_demanda || d.sueldo_empresa };
  const reformada = d.egreso >= REFORMA;

  const cuenta = (parte: typeof empresa, x: Partial<DatosLiquidacion>): RubroConFecha[] =>
    hacerCuenta({ ...LIQUIDACION_VACIA, ingreso: parte.ingreso, registrado: parte.sueldo, promedio_convenio: d.promedio_convenio, preaviso: d.preaviso, egreso: d.egreso, ...x }, hoy).rubros.map((r) => ({
      ...r,
      sumas: [{ monto: r.monto, debida: x.egreso ?? d.egreso }],
    }));
  const uno = (rubros: RubroConFecha[], nombre: string) => rubros.find((r) => r.nombre.startsWith(nombre));

  /** Si el contrato siguió después del vencimiento, lo que se devengó en el medio. */
  function hastaElDespido(parte: typeof empresa): RubroConFecha[] {
    if (!d.vencimiento) return [];
    const salida: RubroConFecha[] = [];
    const meses = cuantosMeses(d.vencimiento, d.egreso);
    if (meses > 0) {
      salida.push({
        nombre: 'Sueldos hasta el mes anterior al despido',
        cuenta: `${pesos(parte.sueldo)} × ${meses} ${meses === 1 ? 'mes' : 'meses'}, desde el mes en que la empresa dio por vencido el contrato`,
        norma: 'LCT, arts. 78 y 103',
        monto: centavos(parte.sueldo * meses),
        sumas: Array.from({ length: meses }, (_, i) => ({ monto: parte.sueldo, debida: finDeMes(d.vencimiento, i) })),
      });
    }
    for (let fin = finDelSemestre(d.vencimiento); fin < d.egreso && mes(fin) !== mes(d.egreso); fin = finDelSemestre(diaSiguiente(fin))) {
      const r = uno(cuenta(parte, { egreso: fin, despido: false }), 'Aguinaldo');
      if (r) salida.push({ ...r, nombre: `Aguinaldo del ${fin.slice(5, 7) === '06' ? 'primer' : 'segundo'} semestre de ${fin.slice(0, 4)}`, norma: 'LCT, arts. 121 y 122', sumas: [{ monto: r.monto, debida: fin.endsWith('12-31') ? `${fin.slice(0, 4)}-12-18` : fin }] });
    }
    const anio = Number(d.vencimiento.slice(0, 4));
    // Las del año anterior se pueden tomar hasta el 31 de mayo.
    if (Number(d.egreso.slice(0, 4)) === anio + 1 && d.egreso <= `${anio + 1}-05-31`) {
      const r = uno(cuenta(parte, { egreso: `${anio}-12-31`, despido: false }), 'Vacaciones');
      if (r) salida.push({ ...r, nombre: `Vacaciones de ${anio}, si no las tomó`, norma: 'LCT, arts. 154, 156 y 157', sumas: [{ monto: r.monto, debida: d.egreso }] });
    }
    return salida;
  }

  let sinActualizar = false;
  const armar = (id: Escenario['id'], nombre: string, si: string, rubros: RubroConFecha[], alerta: string | null = null): Escenario => {
    const bruto = rubros.reduce((n, r) => n + r.monto, 0);
    const subtotal = centavos(Math.max(0, bruto - Math.max(0, d.pagado)));
    // Lo ya pagado se descuenta en proporción: no se sabe a qué rubro fue ni cuándo.
    const impaga = d.pagado > 0 && bruto > 0 ? subtotal / bruto : 1;
    const hoyVale = d.actualizacion > 0 ? (subtotal * (100 + d.actualizacion)) / 100 : (actualizar?.(rubros.flatMap((r) => r.sumas.map((x) => ({ ...x, monto: x.monto * impaga })))) ?? null);
    sinActualizar ||= hoyVale === null;
    const actualizacion = hoyVale === null ? 0 : centavos(hoyVale - subtotal);
    return { id, nombre, si, rubros, subtotal, actualizacion, total: centavos(subtotal + actualizacion), alerta };
  };
  const diferencias = (monto: number, cuentaDe: string): RubroConFecha[] => (monto > 0 ? [{ sumas: [{ monto, debida: d.egreso }], nombre: 'Diferencias salariales y otros rubros', cuenta: cuentaDe, norma: 'LCT, art. 256: dos años', monto: centavos(monto) }] : []);

  // Mejor: no hubo despido. Lo final se debe igual y, si venció un plazo fijo, media indemnización.
  const mejor = cuenta(empresa, { egreso: d.vencimiento || d.egreso, despido: false });
  let alerta: string | null = null;
  if (d.vencimiento) {
    const unAnio = masMeses(empresa.ingreso, 12) <= diaSiguiente(d.vencimiento);
    const entera = unAnio ? uno(cuenta(empresa, { egreso: d.vencimiento, despido: true }), 'Indemnización') : undefined;
    if (entera) mejor.unshift({ nombre: 'Media indemnización por vencimiento del plazo', cuenta: `${entera.cuenta} ÷ 2`, norma: 'LCT, arts. 95, 247 y 250', monto: centavos(entera.monto / 2), sumas: [{ monto: entera.monto / 2, debida: d.vencimiento }] });
    if (!d.aviso_vencimiento) alerta = 'No consta el aviso del vencimiento. Sin ese aviso, dado entre uno y dos meses antes, el contrato pasa a ser por tiempo indeterminado, salvo renovación expresa (LCT, art. 94), y este caso no se sostiene.';
  }

  const intermedio = [...cuenta(empresa, { despido: true }), ...hastaElDespido(empresa), ...diferencias(d.diferencias_probables, 'Lo que cargaste como probable')];

  const peor = [...cuenta(demanda, { despido: true }), ...hastaElDespido(demanda)];
  const sobre = ['Preaviso', 'Integración'].flatMap((n) => uno(peor, n) ?? []);
  if (sobre.length) {
    const base = sobre.reduce((n, r) => n + r.monto, 0);
    peor.push({ nombre: 'Aguinaldo sobre preaviso e integración', cuenta: `${pesos(base)} ÷ 12. Es discutible: va solo en el peor caso`, norma: 'LCT, arts. 121 y 232', monto: centavos(base / 12), sumas: [{ monto: base / 12, debida: d.egreso }] });
  }
  peor.push(...diferencias(d.diferencias, 'Lo que reclama la demanda, sin descontar lo prescripto'));

  const lista: Escenarios['lista'] = [
    armar(
      'mejor',
      'El mejor caso',
      d.vencimiento ? `El juez acepta que el contrato venció el ${formatoCorto(d.vencimiento)} y rechaza el despido.` : 'El juez rechaza el despido. Se paga solo lo que se debe por cualquier final del contrato.',
      mejor,
      alerta,
    ),
    armar('intermedio', 'El intermedio', 'El juez acepta el despido, pero toma la antigüedad y el sueldo de la empresa.', intermedio),
    armar('peor', 'El peor caso', 'El juez le da la razón en todo a la demanda: despido, antigüedad, sueldo y diferencias.', peor),
  ];

  const avisos: string[] = [];
  if (lista[0].total > lista[1].total || lista[1].total > lista[2].total) avisos.push('Los montos no van de menor a mayor: revisá si los datos de la empresa y los de la demanda están cruzados.');
  if (!d.ingreso_empresa || !d.ingreso_demanda) avisos.push(`Falta la fecha de ingreso que ${d.ingreso_empresa ? 'pide la demanda' : 'sostiene la empresa'}: se usó la misma en los tres.`);
  if (!d.sueldo_empresa || !d.sueldo_demanda) avisos.push(`Falta el sueldo que ${d.sueldo_empresa ? 'toma la demanda' : 'sostiene la empresa'}: se usó el mismo en los tres.`);
  if (d.diferencias > 0 && !(d.diferencias_probables > 0)) avisos.push('Las diferencias salariales están solo en el peor caso. Si una parte puede prosperar, cargala.');
  if (!(d.diferencias > 0)) avisos.push('No hay un monto cargado por diferencias salariales. Si la demanda las reclama, el peor caso es más alto.');
  if (d.vencimiento) avisos.push('El intermedio y el peor dan por impagos los sueldos desde el mes del vencimiento. Si la empresa pagó algo, cargalo en «Ya pagado».');
  if (d.vencimiento) avisos.push('Si el último contrato duró menos de un año, se puede discutir que no corresponde la media indemnización (LCT, art. 250). Si hubo contratos sucesivos sin una causa que los justifique, se los toma como uno por tiempo indeterminado (art. 90).');
  avisos.push(
    d.promedio_convenio > 0
      ? `Se controló el tope del convenio. ${reformada ? 'La base no baja del 67% del sueldo (LCT, art. 245).' : LIMITE_VIZZOTI}`
      : 'Falta controlar el tope del convenio (LCT, art. 245): puede bajar la indemnización por antigüedad.',
  );
  if (uno(intermedio, 'Preaviso')?.cuenta.endsWith('2 meses') || uno(peor, 'Preaviso')?.cuenta.endsWith('2 meses')) avisos.push('El preaviso está calculado en dos meses. Si la empresa tiene hasta 40 trabajadores y factura menos que el límite de su actividad, es de uno (Ley 24.467, arts. 83 y 95): preguntale.');
  if (!reformada) avisos.push('El despido es anterior al 6/3/2026: la indemnización usa el texto que regía ese día, no el de la Ley 27.802.');
  avisos.push(
    d.actualizacion > 0
      ? `Se sumó un ${d.actualizacion.toLocaleString('es-AR')}% de actualización e intereses, el que cargaste.`
      : sinActualizar
        ? 'Los montos están sin actualizar.'
        : 'La actualización corre desde que se debía pagar cada suma, con cuatro días hábiles para pagar y sin contar feriados. Las diferencias salariales se cuentan desde el despido, aunque algunas se debían antes: el peor caso puede ser más alto.',
  );
  avisos.push(
    `No incluye costas ni los honorarios de tu parte. Si la empresa pierde con costas, las de primera instancia no pasan del 25% de la condena: hasta ${pesos(centavos(lista[1].total / 4))} en el intermedio y ${pesos(centavos(lista[2].total / 4))} en el peor (LCT, art. 277; según la prensa, hay cautelares que suspenden su texto actual).`,
  );
  avisos.push('Tampoco incluye multas por los certificados, aportes ni reclamos por enfermedad o discriminación.');
  return { lista, avisos };
}

// --- Dónde se guarda y dónde se muestra ------------------------------------------

/** No es el título de ningún paso ni de una defensa: el servidor no la pasa a la IA. */
export const CLAVE_ESCENARIOS = 'Cuánto se arriesga (solo para el abogado)';

const FECHAS = ['egreso', 'vencimiento', 'inicio_juicio', 'ingreso_demanda', 'ingreso_empresa'] as const;
const NUMEROS = ['sueldo_demanda', 'sueldo_empresa', 'promedio_convenio', 'diferencias', 'diferencias_probables', 'pagado', 'actualizacion'] as const;
const SI_NO = ['aviso_vencimiento', 'preaviso', 'revisado'] as const;

/** Deja solo lo que se entiende: sirve para lo guardado y para lo que leyó la IA. */
export function limpiarEscenarios(x: Record<string, unknown>): DatosEscenarios {
  const d: DatosEscenarios = { ...ESCENARIOS_VACIO };
  for (const k of FECHAS) {
    const v = x[k];
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))) d[k] = v;
  }
  for (const k of NUMEROS) {
    const v = x[k];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) d[k] = v;
  }
  for (const k of SI_NO) d[k] = x[k] === true;
  d.dudas = Array.isArray(x.dudas) ? x.dudas.filter((y): y is string => typeof y === 'string' && !!y.trim()).slice(0, 3) : [];
  return d;
}

export function escenariosGuardados(p: Pick<Problema, 'decisiones'>): DatosEscenarios | null {
  const t = p.decisiones?.[CLAVE_ESCENARIOS];
  if (!t) return null;
  try {
    const x: unknown = JSON.parse(t);
    return x && typeof x === 'object' ? limpiarEscenarios(x as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const conEscenarios = (p: Pick<Problema, 'decisiones'>, d: DatosEscenarios): Record<string, string> => ({ ...p.decisiones, [CLAVE_ESCENARIOS]: JSON.stringify(d) });

/**
 * Suma lo que ya estaba cargado para la liquidación, así no se pide de nuevo. Si lo
 * revisó el abogado, vale más que lo que leyó la IA; si no, solo completa lo que falta.
 * El sueldo del recibo y el ingreso van del lado de la empresa, que es el cliente.
 */
export function conLiquidacion(d: DatosEscenarios, l: DatosLiquidacion | null, revisada: boolean): DatosEscenarios {
  if (!l) return d;
  const elegir = <T extends string | number>(leido: T, cargado: T): T => (revisada ? cargado || leido : leido || cargado);
  return {
    ...d,
    egreso: elegir(d.egreso, l.egreso),
    ingreso_empresa: elegir(d.ingreso_empresa, l.ingreso),
    sueldo_empresa: elegir(d.sueldo_empresa, l.registrado),
    sueldo_demanda: d.sueldo_demanda || (l.sin_registrar > 0 ? l.registrado + l.sin_registrar : 0),
    pagado: elegir(d.pagado, l.pagado ?? 0),
    promedio_convenio: elegir(d.promedio_convenio, l.promedio_convenio),
    preaviso: revisada ? l.preaviso : d.preaviso || l.preaviso,
  };
}

/** En un despido, cuando se contesta la demanda. Si se demanda, va la liquidación. */
export const llevaEscenarios = (p: Pick<Problema, 'materia' | 'titulo' | 'hechos' | 'camino'>, escrito: string | undefined) =>
  llevaLiquidacion(p) && (p.camino === 'contestacion_demanda' || escrito === 'contestacion-demanda');
