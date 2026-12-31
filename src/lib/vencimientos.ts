// De dónde sale cada vencimiento y qué plazos se ofrecen para un expediente.
// Sin acceso a la base, para poder probarlo con node.
import { procesoDe, type Proceso } from './cedula/flujo';
import {
  calcularPlazo,
  normaDelRegimen,
  regimenesDe,
  sumar,
  tienePlazos,
  type JurisdiccionConPlazos,
  type Regimen,
  type ReglaRegimen,
  type ResultadoPlazo,
} from './plazos';
import type { Expediente, Vencimiento } from './tipos';

export type ExpedienteConRegimen = Pick<Expediente, 'tipo' | 'tipo_proceso' | 'fuero' | 'organismo' | 'jurisdiccion'>;

const FUERO_TDF: Record<Proceso, string> = {
  civil: 'civil',
  ejecutivo: 'civil',
  laboral: 'civil',
  contencioso: 'contencioso',
  administrativo: 'administrativo',
};

/** Con qué ley se cuenta cada proceso en Tierra del Fuego. */
export const regimenDeTdf = (p: Proceso): Regimen => regimenesDe('tdf').find((r) => r.id === FUERO_TDF[p])!;

/** El régimen que corresponde a lo que ya dice el expediente. Null si su jurisdicción no tiene plazos cargados. */
export function regimenDelExpediente(e: ExpedienteConRegimen): Regimen | null {
  if (!tienePlazos(e.jurisdiccion)) return null;
  const lista = regimenesDe(e.jurisdiccion);
  const proceso = procesoDe(e);
  if (e.jurisdiccion === 'tdf') return lista.find((r) => r.id === FUERO_TDF[proceso]) ?? lista[0];
  const familia = /familia/i.test(e.fuero || e.organismo || '');
  const consumo = /consumo/i.test(e.fuero || e.organismo || '');
  const final = familia ? 'familia' : consumo ? 'consumo' : proceso;
  // Sin un régimen propio cargado rige el civil y comercial, que va primero.
  return lista.find((r) => r.id.endsWith(`-${final}`)) ?? lista[0];
}

/** Los más comunes de cada proceso en Tierra del Fuego; en las demás van los primeros de su régimen. */
const COMUNES: Record<Proceso, string[]> = {
  civil: ['civ-contestacion-ordinario', 'civ-contestacion-sumario', 'civ-traslado', 'civ-reposicion', 'civ-apelacion-definitiva', 'civ-apelacion-interlocutoria'],
  ejecutivo: ['eje-excepciones', 'eje-traslado-excepciones', 'civ-traslado', 'civ-traslado-liquidacion'],
  laboral: ['lab-apelacion-definitiva', 'lab-ofrecer-prueba', 'civ-traslado', 'civ-traslado-liquidacion'],
  contencioso: ['ca-contestacion', 'ca-excepciones', 'ca-traslado', 'ca-demanda'],
  administrativo: ['adm-reconsideracion', 'adm-jerarquico', 'adm-alzada', 'adm-aclaratoria', 'adm-supletorio'],
};
/** Con el tipo de proceso cargado, el plazo para contestar es uno solo. */
const DE_CONTESTAR: Partial<Record<string, string>> = {
  ordinario: 'civ-contestacion-ordinario',
  sumario: 'civ-contestacion-sumario',
  sumarisimo: 'civ-contestacion-sumarisimo',
  contencioso_sumario: 'ca-contestacion-sumario',
};
const A_LA_VISTA = 6;

export function plazosComunes(e: ExpedienteConRegimen | null, regimen: Regimen): ReglaRegimen[] {
  if (!e || regimen.jurisdiccion !== 'tdf') return regimen.reglas.slice(0, A_LA_VISTA);
  let ids = COMUNES[procesoDe(e)];
  const propio = e.tipo_proceso ? DE_CONTESTAR[e.tipo_proceso] : undefined;
  if (propio) ids = [propio, ...ids.filter((id) => !id.includes('-contestacion'))];
  // Si se eligió otro régimen que el del expediente, los comunes no le sirven.
  const suyas = ids.flatMap((id) => regimen.reglas.find((r) => r.id === id) ?? []);
  return suyas.length ? suyas : regimen.reglas.slice(0, A_LA_VISTA);
}

export type OrigenDelVencimiento = {
  regla: ReglaRegimen | null;
  regimen: Regimen;
  /** Desde qué día corre; null si no quedó guardado. */
  inicio: string | null;
  /** Null sin la fecha de inicio. */
  resultado: ResultadoPlazo | null;
};

type Calculado = Pick<Vencimiento, 'fecha' | 'plazo_dias' | 'tipo_dias' | 'norma'> & { cuenta_desde?: string | null };

/** La regla que se usó, por la norma y los días guardados. Con varias iguales, la cuenta es la misma. */
function buscarPorNorma(v: Calculado, regimenes: Regimen[]) {
  for (const regimen of regimenes) {
    const iguales = regimen.reglas.filter(
      (r) => r.dias === v.plazo_dias && r.tipoDias === v.tipo_dias && (v.norma === r.fuente.norma || v.norma === normaDelRegimen(regimen, r)),
    );
    if (iguales.length) return { regimen, regla: iguales.length === 1 ? iguales[0] : null, fuente: iguales[0].fuente };
  }
  return null;
}

/**
 * Rehace la cuenta de un vencimiento calculado. La fecha del movimiento (la
 * cédula) se usa solo si da el mismo día: hay plazos que corren desde otra cosa.
 * Null si se cargó a mano.
 */
export function origenDelVencimiento(
  v: Calculado,
  expediente: ExpedienteConRegimen | null,
  porDefecto: JurisdiccionConPlazos,
  fechaMovimiento: string | null,
): (OrigenDelVencimiento & { fuente: ReglaRegimen['fuente'] | null }) | null {
  const { plazo_dias: dias, tipo_dias: tipoDias } = v;
  if (!dias || !tipoDias) return null;
  const j = expediente && tienePlazos(expediente.jurisdiccion) ? expediente.jurisdiccion : porDefecto;
  const suyo = expediente ? regimenDelExpediente(expediente) : null;
  const lista = [...(suyo ? [suyo] : []), ...regimenesDe(j), ...TODOS];
  const hallado = buscarPorNorma(v, lista);
  const regimen = hallado?.regimen ?? suyo ?? regimenesDe(j).find((r) => r.tipoDias === tipoDias) ?? regimenesDe(j)[0];
  const contar = (inicio: string) => {
    try {
      return calcularPlazo({ notificacion: inicio, dias, regimen, tipoDias });
    } catch {
      return null;
    }
  };
  let inicio = v.cuenta_desde ?? null;
  let resultado = inicio ? contar(inicio) : null;
  if (!inicio && fechaMovimiento) {
    const r = contar(fechaMovimiento);
    if (r?.vencimiento === v.fecha) {
      inicio = fechaMovimiento;
      resultado = r;
    }
  }
  return { regla: hallado?.regla ?? null, fuente: hallado?.fuente ?? null, regimen, inicio, resultado };
}

/** Un caso sin expediente puede tener un plazo de cualquier jurisdicción. */
const TODOS: Regimen[] = (['tdf', 'nacion', 'caba', 'pba', 'cordoba', 'mendoza'] as const).flatMap((j) => regimenesDe(j));

export type ClaseEnCalendario = 'vence' | 'audiencia' | 'tarea' | 'caducidad';

/** Las audiencias se guardan como vencimientos sin plazo. */
export function claseDelVencimiento(v: Pick<Vencimiento, 'titulo' | 'plazo_dias'>): ClaseEnCalendario {
  return !v.plazo_dias && /audiencia/i.test(v.titulo) ? 'audiencia' : 'vence';
}

/** «2027-02» más o menos unos meses. */
export function sumarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** Los días que se ven en el mes, de lunes a domingo, en semanas enteras. */
export function semanasDelMes(mes: string): string[][] {
  const primero = `${mes}-01`;
  const siguiente = `${sumarMeses(mes, 1)}-01`;
  const [a, m] = mes.split('-').map(Number);
  let d = sumar(primero, -((new Date(a, m - 1, 1).getDay() + 6) % 7));
  const semanas: string[][] = [];
  while (d < siguiente) {
    semanas.push(Array.from({ length: 7 }, (_, i) => sumar(d, i)));
    d = sumar(d, 7);
  }
  return semanas;
}
