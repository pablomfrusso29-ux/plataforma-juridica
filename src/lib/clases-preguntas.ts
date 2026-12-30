// «Falta saber» en tres grupos: lo que sabe el cliente, lo que sale de un papel
// y lo que controla el abogado. Ninguna pregunta se pierde: la que no tiene
// clase (casos viejos, las que escribió el abogado) va con las del cliente.
import { separarPreguntas } from './caso';
import type { Problema } from './tipos';

export type QuienContesta = 'cliente' | 'papel' | 'abogado';
export type ClaseDePregunta = { pregunta: string; quien: QuienContesta; clave: boolean };
export type PreguntaDeGrupo = { pregunta: string; clave: boolean };
export type GruposDePreguntas = Record<QuienContesta, PreguntaDeGrupo[]>;

const GRUPOS: QuienContesta[] = ['cliente', 'papel', 'abogado'];

const igualar = (t: string) => t.replace(/\s+/g, ' ').trim();

/** Las claves van primero en cada grupo; el resto conserva el orden del análisis. */
export function gruposDePreguntas(p: Pick<Problema, 'preguntas' | 'clases_preguntas'>): GruposDePreguntas {
  const clases = (p.clases_preguntas ?? []).map((c) => ({ ...c, pregunta: igualar(c.pregunta) }));
  const grupos: GruposDePreguntas = { cliente: [], papel: [], abogado: [] };
  for (const pregunta of separarPreguntas(p.preguntas)) {
    const q = igualar(pregunta);
    // «¿Cobró? ¿Cuánto?» son dos renglones de una misma pregunta del análisis.
    const c = clases.find((x) => x.pregunta === q) ?? clases.find((x) => x.pregunta.includes(q));
    grupos[c && GRUPOS.includes(c.quien) ? c.quien : 'cliente'].push({ pregunta, clave: !!c?.clave });
  }
  for (const g of GRUPOS) grupos[g] = [...grupos[g].filter((x) => x.clave), ...grupos[g].filter((x) => !x.clave)];
  return grupos;
}
