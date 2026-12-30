// La IA separa el relato en un problema por reclamo. Si van contra la misma
// parte y son de la misma materia, se trabajan juntos: un solo análisis y un
// solo escrito, para no mandarle dos telegramas a la misma persona.
import { separarPreguntas } from './caso';
import { documentosDelProblema } from './recorrido';
import type { Problema } from './tipos';

const VACIAS = new Set(['para', 'como', 'desde', 'este', 'esta', 'quien', 'donde', 'cliente', 'parte', 'otra', 'otro', 'confirmar', 'verificar']);

const palabras = (t: string | null) =>
  (t ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .match(/[a-z]{4,}/g)
    ?.filter((x) => !VACIAS.has(x)) ?? [];

type ParaComparar = Pick<Problema, 'materia' | 'contraparte'>;

/** Misma materia y misma contraparte, por cómo las nombró el análisis. Ante la duda, no. */
export function mismaParte(a: ParaComparar, b: ParaComparar): boolean {
  const [ma, mb] = [palabras(a.materia), palabras(b.materia)];
  if (!ma.length || ma[0] !== mb[0]) return false;
  // Quién es va al principio; después el análisis suma aclaraciones sobre otras personas.
  const [ca, cb] = [a, b].map((x) => palabras((x.contraparte ?? '').split(/[.,;(]/)[0]));
  if (!ca.length || !cb.length) return false;
  const comunes = new Set(ca.filter((x) => cb.includes(x))).size;
  return comunes / Math.min(new Set(ca).size, new Set(cb).size) >= 0.5;
}

export function vanJuntos(ps: ParaComparar[]): boolean {
  return ps.length > 1 && ps.slice(1).every((x) => mismaParte(ps[0], x));
}

const sumar = (textos: (string | null)[]) => {
  const van: string[] = [];
  for (const t of textos.map((x) => x?.trim())) if (t && !van.some((v) => v.includes(t))) van.push(t);
  return van.join('\n\n') || null;
};

const unicos = (x: string[]) => [...new Set(x)];
const minuscula = (t: string) => (/^\p{Lu}\p{Ll}/u.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);

export type ProblemaJunto = Pick<
  Problema,
  'titulo' | 'hechos' | 'pretension' | 'plazos' | 'por_que_camino' | 'preguntas' | 'documentos' | 'preguntas_averiguadas' | 'documentos_recibidos' | 'urgencia' | 'clases_preguntas'
>;

/** El primero suma lo de los demás. Repetirlo no agrega nada dos veces. */
export function juntar(ps: Problema[]): ProblemaJunto {
  const [uno, ...otros] = ps;
  const titulo = [uno.titulo, ...otros.map((x) => x.titulo).filter((t) => !uno.titulo.includes(minuscula(t))).map(minuscula)].join('; ');
  const docs = ps.map((x) => documentosDelProblema(x.documentos));
  const tiene = unicos(docs.flatMap((d) => (d.tiene ? [d.tiene] : []))).join('; ');
  const aPedir = unicos(docs.flatMap((d) => d.aPedir)).join('; ');
  const notas = unicos(docs.flatMap((d) => (d.nota ? [d.nota] : []))).join(' ');
  return {
    titulo: titulo.length <= 180 ? titulo : uno.titulo,
    hechos: sumar(ps.map((x) => x.hechos)),
    pretension: sumar(ps.map((x) => x.pretension)),
    plazos: sumar(ps.map((x) => x.plazos)),
    por_que_camino: sumar(ps.map((x) => x.por_que_camino)),
    preguntas: unicos(ps.flatMap((x) => separarPreguntas(x.preguntas))).join('\n') || null,
    documentos: [tiene && `Tiene: ${tiene}.`, aPedir && `A pedir: ${aPedir}.`, notas].filter(Boolean).join(' ') || null,
    // Una base sin la migración no tiene la columna.
    ...(ps.some((x) => x.clases_preguntas) ? { clases_preguntas: ps.flatMap((x) => x.clases_preguntas ?? []) } : {}),
    preguntas_averiguadas: unicos(ps.flatMap((x) => x.preguntas_averiguadas ?? [])),
    documentos_recibidos: unicos(ps.flatMap((x) => x.documentos_recibidos ?? [])),
    urgencia: (['alta', 'media', 'baja'] as const).find((u) => ps.some((x) => x.urgencia === u)) ?? uno.urgencia,
  };
}
