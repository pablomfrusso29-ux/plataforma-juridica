// «Falta saber» en tres grupos: lo que sabe el cliente, lo que sale de un papel
// y lo que controla el abogado. Ninguna pregunta se pierde: la que no tiene
// clase (casos viejos, las que escribió el abogado) va con las del cliente.
import { claseDe, MAXIMO_DECISIVAS, separarPreguntas, type ClaseGuardada } from '../../supabase/functions/_shared/preguntas';
import type { EstadoFaltaSaber } from './respuestas';
import type { Problema } from './tipos';

export type QuienContesta = ClaseGuardada['quien'];
export type PreguntaDeGrupo = { pregunta: string; clave: boolean };
export type GruposDePreguntas = Record<QuienContesta, PreguntaDeGrupo[]>;

const GRUPOS: QuienContesta[] = ['cliente', 'papel', 'abogado'];

/** Las claves van primero en cada grupo; el resto conserva el orden del análisis. */
export function gruposDePreguntas(p: Pick<Problema, 'preguntas' | 'clases_preguntas'>): GruposDePreguntas {
  const grupos: GruposDePreguntas = { cliente: [], papel: [], abogado: [] };
  for (const pregunta of separarPreguntas(p.preguntas)) {
    // «¿Cobró? ¿Cuánto?» son dos renglones de una misma pregunta del análisis.
    const c = claseDe(p.clases_preguntas ?? [], pregunta);
    grupos[c && GRUPOS.includes(c.quien) ? c.quien : 'cliente'].push({ pregunta, clave: !!c?.clave });
  }
  for (const g of GRUPOS) grupos[g] = [...grupos[g].filter((x) => x.clave), ...grupos[g].filter((x) => !x.clave)];
  return grupos;
}

export type PreguntaDecisiva = {
  pregunta: string;
  quien: QuienContesta;
  /** Qué cambia según la respuesta; null en los análisis anteriores, que solo decían si era clave. */
  decide: string | null;
};

/** Sin contestar, o contestada y todavía sin usar: se puede corregir antes de actualizar. */
const sigueAbierta = (estado: Pick<EstadoFaltaSaber, 'pendientes' | 'respondidas'>) => (q: string) =>
  estado.pendientes.includes(q) || estado.respondidas.some((r) => r.pregunta === q && r.respuesta && !r.respuesta.usada_el);

/**
 * Las que pueden cambiar la decisión: las que marcó el análisis o, si es de
 * antes, las primeras claves. Una contestada sigue a la vista hasta que la
 * conclusión la tenga en cuenta.
 */
export function preguntasDecisivas(p: Pick<Problema, 'preguntas' | 'clases_preguntas'>, estado: Pick<EstadoFaltaSaber, 'pendientes' | 'respondidas'>): PreguntaDecisiva[] {
  const clases = p.clases_preguntas ?? [];
  const marcadas = clases.some((c) => c.decide !== undefined);
  const abierta = sigueAbierta(estado);
  return separarPreguntas(p.preguntas)
    .flatMap((pregunta) => {
      const c = claseDe(clases, pregunta);
      if (!c || !(marcadas ? c.decide : c.clave) || !abierta(pregunta)) return [];
      return [{ pregunta, quien: c.quien, decide: c.decide ?? null }];
    })
    .slice(0, MAXIMO_DECISIVAS);
}

/** Todo lo que se puede contestar en Evaluar de una sola vez: las decisivas y el resto, en el orden del análisis. */
export function preguntasPorContestar(p: Pick<Problema, 'preguntas' | 'clases_preguntas'>, estado: Pick<EstadoFaltaSaber, 'pendientes' | 'respondidas'>): { decisivas: PreguntaDecisiva[]; otras: PreguntaDecisiva[] } {
  const decisivas = preguntasDecisivas(p, estado);
  const abierta = sigueAbierta(estado);
  const otras = separarPreguntas(p.preguntas)
    .filter((q) => abierta(q) && !decisivas.some((d) => d.pregunta === q))
    .map((pregunta) => ({ pregunta, quien: claseDe(p.clases_preguntas ?? [], pregunta)?.quien ?? 'cliente', decide: null }));
  return { decisivas, otras };
}
