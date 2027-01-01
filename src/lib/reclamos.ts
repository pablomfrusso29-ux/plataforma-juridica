// Cuando un problema reúne varios reclamos, su estrategia se muestra separada:
// lo de cada uno en su recuadro, lo compartido una sola vez y cómo combinarlos.
import { leerReclamos, type Reclamo, type ReclamosDelProblema } from '../../supabase/functions/_shared/reclamos';

import { llevaReclamos, type Eleccion, type RepartoDeReclamos } from './como-se-hace';
import { loQueSigue, ordenarQueHacer, pasosEnOrden, type PasoAMostrar } from './que-hacer';
import type { Cuando, Problema } from './tipos';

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
export function reclamosDelEscrito(p: ConEstrategia, camino: { escrito: string; paso: string; reclamos?: string[] }, hoy: string): RepartoDeReclamos | null {
  const lista = leerReclamos(p.reclamos)?.lista.map((r) => r.nombre);
  if (!lista || !llevaReclamos(camino.escrito)) return null;
  const paso = pasosEnOrden(ordenarQueHacer(p, hoy)).find((x) => loQueSigue(x.paso).paso === camino.paso)?.paso;
  const pedidos = lista.filter((n) => (camino.reclamos ?? paso?.reclamos ?? lista).includes(n));
  const van = pedidos.length ? pedidos : lista;
  return { van, no: lista.filter((n) => !van.includes(n)) };
}

/** Lo elegido para el escrito, con los reclamos que lleva. */
export const conReclamos = (e: Eleccion, reclamos: RepartoDeReclamos | null): Eleccion => (reclamos ? { ...e, reclamos } : e);

/** Los plazos de fondo de un reclamo. Con null, los que no son de ninguno de la lista: van en el recuadro general para que no se pierdan. */
export function plazosDelReclamo<T extends { reclamo: string }>(plazos: T[], nombre: string | null, todos: string[]): T[] {
  const min = (t: string) => t.toLocaleLowerCase('es');
  const de = (x: T) => todos.find((n) => min(n).includes(min(x.reclamo))) ?? null;
  return plazos.filter((x) => de(x) === nombre);
}
