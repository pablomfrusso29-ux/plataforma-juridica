// Cuando un problema reúne varios reclamos, su estrategia se muestra separada:
// lo de cada uno en su recuadro, lo compartido una sola vez y cómo combinarlos.
import { leerReclamos, type Reclamo, type ReclamosDelProblema } from '../../supabase/functions/_shared/reclamos';

import { AL_REVES } from '../../supabase/functions/_shared/demanda-de-familia';
import { queReclama } from '../../supabase/functions/_shared/normas-de-base';
import { tiposDeDemanda, type DelCaso as DatosDelTipo } from '../../supabase/functions/_shared/tipos-de-demanda';

import { eleccionGuardada, llevaReclamos, type Eleccion, type RepartoDeReclamos } from './como-se-hace';
import { dejaLosAlimentos, type Monto } from './estimado';
import { loQueSigue, ordenarQueHacer, pasosEnOrden, type PasoAMostrar } from './que-hacer';
import type { Cuando, EscritoProblema, Problema } from './tipos';

export const COMO_SE_COMBINAN: ['junto' | 'aparte' | 'orden', string][] = [
  ['junto', 'Va junto'],
  ['aparte', 'Va aparte'],
  ['orden', 'En qué orden'],
];

type ConEstrategia = Pick<Problema, 'estrategia' | 'decisiones' | 'plazo_sugerido' | 'reclamos'>;
export type PasoConCuando = { paso: PasoAMostrar; cuando: Cuando | null };

export type EstrategiaDeReclamo = Reclamo & {
  /** Los suyos, primero el más urgente. */
  pasos: PasoConCuando[];
  /** Los que comparte con otro: se explican una sola vez, aparte. */
  compartidos: PasoConCuando[];
  /** Algún paso suyo termina en un escrito, o una de sus opciones. */
  tieneEscrito: boolean;
};

export type EstrategiaPorReclamo = {
  combinar: ReclamosDelProblema;
  compartidos: PasoConCuando[];
  reclamos: EstrategiaDeReclamo[];
  /** El único reclamo al que le corre el plazo del análisis, si se sabe cuál es. */
  delPlazo: string | null;
};

/** Null si hay un solo reclamo o el análisis es anterior: se muestra como siempre. */
export function estrategiaPorReclamo(p: ConEstrategia, hoy: string): EstrategiaPorReclamo | null {
  const combinar = leerReclamos(p.reclamos);
  if (!combinar) return null;
  const pasos = pasosEnOrden(ordenarQueHacer(p, hoy));
  // Un paso sin reclamo conocido va con los comunes: nunca queda oculto.
  const conocidos = (x: PasoAMostrar) => combinar.lista.map((r) => r.nombre).filter((n) => x.reclamos.includes(n));
  const comun = ({ paso }: PasoConCuando) => conocidos(paso).length !== 1;
  const vence = pasos.find((x) => x.paso.vence);
  return {
    combinar,
    compartidos: pasos.filter(comun),
    reclamos: combinar.lista.map((r) => {
      const suyos = pasos.filter((x) => x.paso.reclamos.includes(r.nombre));
      return {
        ...r,
        pasos: suyos.filter((x) => !comun(x)),
        compartidos: suyos.filter(comun),
        tieneEscrito: suyos.some(({ paso: x }) => !!loQueSigue(x).escrito || (!x.elegida && x.opciones.some((o) => o.escrito))),
      };
    }),
    delPlazo: vence && !comun(vence) ? conocidos(vence.paso)[0] : null,
  };
}

/** Con qué escrito se pide un reclamo si ningún paso lo dijo. Null si no se puede suponer. */
export function escritoDelReclamo(p: Pick<Problema, 'lado' | 'camino'>): string | null {
  return p.lado === 'administracion' || p.camino === 'contestacion_demanda' || p.camino === 'tramite_administrativo' ? null : 'demanda';
}

/**
 * Qué reclamos lleva un escrito: los que tildó el abogado o, si no tocó nada, los
 * del paso que lo pide. Si no sale de un paso, todos. Null si no hay que repartir.
 */
export function reclamosDelEscrito(p: ConEstrategia & DatosDelTipo & Pick<Problema, 'hechos' | 'pretension'>, camino: { escrito: string; paso: string; reclamos?: string[] }, hoy: string): RepartoDeReclamos | null {
  const lista = leerReclamos(p.reclamos)?.lista.map((r) => r.nombre);
  if (!lista || !llevaReclamos(camino.escrito)) return null;
  const paso = pasosEnOrden(ordenarQueHacer(p, hoy)).find((x) => loQueSigue(x.paso).paso === camino.paso)?.paso;
  // Por un despido se demanda todo junto: la sentencia no da lo que no se pidió, y lo demás sigue prescribiendo.
  const delPaso = camino.escrito === 'demanda' && tiposDeDemanda(p).includes('despido') ? lista : paso?.reclamos;
  const pedidos = lista.filter((n) => (camino.reclamos ?? delPaso ?? lista).includes(n));
  const todos = pedidos.length ? pedidos : lista;
  // Lo que el cliente no quiere discutir queda afuera, salvo que el abogado lo tilde.
  const sinAlimentos = !camino.reclamos && dejaLosAlimentos(p) ? todos.filter((n) => !esAlimentos(n)) : todos;
  const van = sinAlimentos.length ? sinAlimentos : todos;
  return { van, no: lista.filter((n) => !van.includes(n)) };
}

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esReembolso = (n: string) => /\breembols/.test(llano(n));
const esAlimentos = (n: string) => /\baliment|litis ?expensas/.test(llano(n)) && !esReembolso(n);
const esCompensacion = (n: string) => /compensacion/.test(llano(n));
export const REEMBOLSO = 'Reembolso de lo gastado en el hijo';

type Camino = { escrito: string; paso: string; reclamos?: string[]; unoSolo?: boolean };
type DelCaso = ConEstrategia & Pick<Problema, 'titulo' | 'materia' | 'pretension' | 'hechos' | 'lado' | 'camino'>;

/**
 * Qué lleva el escrito si sale uno solo. Si los alimentos van en uno y el caso
 * tiene otros reclamos, el reembolso queda con esos otros (ver demandasDelCaso).
 */
export function repartoDelEscrito(p: DelCaso, camino: Camino, hoy: string): RepartoDeReclamos | null {
  const r = reclamosDelEscrito(p, camino, hoy);
  if (!r || camino.escrito !== 'demanda' || [...r.van, ...r.no].some(esReembolso) || (r.no.some(esAlimentos) && dejaLosAlimentos(p))) return r;
  const q = queReclama({ materia: p.materia ?? '', reclama: [...r.van, ...r.no].join('\n'), hechos: [p.titulo, p.hechos].filter(Boolean).join('\n'), ccyc: [] });
  if (!q?.hijo || AL_REVES.test(q.pide)) return r;
  const van = { alimentos: r.van.some(esAlimentos), otros: r.van.some((n) => !esAlimentos(n)) };
  const no = { alimentos: r.no.some(esAlimentos), otros: r.no.some((n) => !esAlimentos(n)) };
  if (van.alimentos && !van.otros && no.otros) return { van: r.van, no: [...r.no, REEMBOLSO] };
  if (!van.alimentos && no.alimentos) {
    // Va con la compensación, que también es plata; si esa queda para otro escrito, la sigue.
    return r.no.some(esCompensacion) ? { van: r.van, no: [...r.no, REEMBOLSO] } : { van: [...r.van, REEMBOLSO], no: r.no };
  }
  return r;
}

/**
 * Las dos demandas de un caso con alimentos: no se acumulan a otra pretensión
 * (CCyC, art. 543), así que van solos. El reembolso de lo ya gastado es un crédito
 * de quien pagó, por derecho propio (art. 669), y va con los demás. Null si sale
 * un solo escrito. `pideReembolso`: el abogado eligió un monto para eso.
 */
export function demandasDelCaso(
  p: DelCaso,
  camino: Camino,
  hoy: string,
  pideReembolso: boolean,
): RepartoDeReclamos[] | null {
  if (camino.escrito !== 'demanda' || p.lado === 'administracion' || p.camino === 'contestacion_demanda') return null;
  const reparto = reclamosDelEscrito(p, camino, hoy);
  const q = queReclama({ materia: p.materia ?? '', reclama: reparto?.van.join('\n') ?? [p.titulo, p.pretension].filter(Boolean).join('\n'), hechos: [p.titulo, p.hechos].filter(Boolean).join('\n'), ccyc: [] });
  if (!q || AL_REVES.test(q.pide)) return null;
  // En los análisis con un solo reclamo, o viejos, los nombres salen de lo que se pide.
  const van = reparto?.van ?? [
    ...(q.alimentos ? ['Alimentos'] : []),
    ...(q.compensacion ? ['Compensación económica'] : []),
    ...(q.vivienda ? ['Uso de la vivienda'] : []),
    ...(q.cuidado ? ['Cuidado personal y comunicación'] : []),
    ...(q.divorcio ? ['Divorcio'] : []),
    ...(q.reembolso ? [REEMBOLSO] : []),
  ];
  const alimentos = van.filter(esAlimentos);
  const otros = van.filter((n) => !esAlimentos(n));
  if (!alimentos.length) return null;
  const no = reparto?.no ?? [];
  // Si los otros reclamos quedan para después, el reembolso los espera: ver repartoDelEscrito.
  if (!otros.length && no.some((n) => !esAlimentos(n))) return null;
  if (q.hijo && !otros.some(esReembolso) && !no.some(esReembolso) && (otros.length || pideReembolso)) otros.push(REEMBOLSO);
  if (!otros.length) return null;
  return [
    { van: alimentos, no: [...otros, ...no] },
    { van: otros, no: [...alimentos, ...no] },
  ];
}

/**
 * El camino que propone la app, con las dos demandas ya elegidas si el caso lleva
 * alimentos y algo más. Solo suma los reclamos que el análisis también lleva a
 * una demanda, o que no dijo con qué escrito pedir: si propuso intimar primero, no.
 */
export function caminoConLasDos<C extends Camino>(p: DelCaso, camino: C, hoy: string): C {
  const deja = dejaLosAlimentos(p);
  const separada = camino.escrito === 'demanda' && !camino.reclamos ? estrategiaPorReclamo(p, hoy) : null;
  if (!separada) return camino;
  const suyos = reclamosDelEscrito(p, camino, hoy)?.van ?? [];
  const reclamos = separada.reclamos
    .filter((r) => suyos.includes(r.nombre) || !r.tieneEscrito || [...r.pasos, ...r.compartidos].some((x) => loQueSigue(x.paso).escrito === 'demanda'))
    .map((r) => r.nombre)
    .filter((n) => !deja || !esAlimentos(n));
  const conTodo = { ...camino, reclamos };
  return (deja && reclamos.length) || demandasDelCaso(p, conTodo, hoy, false) ? conTodo : camino;
}

/** Qué montos del estimado van en un escrito, según sus reclamos. Null si van todos. */
export function montosDelEscrito(r: RepartoDeReclamos | undefined): Monto[] | null {
  if (!r?.no.length) return null;
  const alimentos = r.van.some(esAlimentos);
  return [
    ...(alimentos ? (['cuota', 'provisorios'] as const) : []),
    ...(r.van.some(esReembolso) || (alimentos && !r.no.some(esReembolso)) ? (['reembolso'] as const) : []),
    ...(r.van.some(esCompensacion) ? (['compensacion'] as const) : []),
  ];
}

type Hecho = Pick<EscritoProblema, 'id' | 'tipo' | 'indicaciones' | 'presentado_el'>;
export const reclamosDe = (e: Pick<Hecho, 'indicaciones'>): string[] => eleccionGuardada(e.indicaciones).reclamos?.van ?? [];

/** Lo presentado, el elegido y el último de cada escrito: dos demandas con reclamos distintos no se tapan. Vienen del más nuevo al más viejo. */
export function escritosALaVista<E extends Hecho>(escritos: E[], elegido: string | null): E[] {
  const mismo = (a: E, b: E) => {
    const [x, y] = [reclamosDe(a), reclamosDe(b)];
    return a.tipo === b.tipo && (!x.length || !y.length || x.some((n) => y.includes(n)));
  };
  return escritos.filter((e, i) => !!e.presentado_el || e.id === elegido || !escritos.slice(0, i).some((y) => mismo(y, e)));
}

/** Lo elegido para el escrito, con los reclamos que lleva. */
export const conReclamos = (e: Eleccion, reclamos: RepartoDeReclamos | null): Eleccion => (reclamos ? { ...e, reclamos } : e);

/** Los plazos de fondo de un reclamo. Con null, los que no son de ninguno de la lista: van en el recuadro general para que no se pierdan. */
export function plazosDelReclamo<T extends { reclamo: string }>(plazos: T[], nombre: string | null, todos: string[]): T[] {
  const min = (t: string) => t.toLocaleLowerCase('es');
  const de = (x: T) => todos.find((n) => min(n).includes(min(x.reclamo))) ?? null;
  return plazos.filter((x) => de(x) === nombre);
}
