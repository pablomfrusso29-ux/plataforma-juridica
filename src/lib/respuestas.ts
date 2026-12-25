// Respuestas a «Falta saber»: qué queda pendiente, qué no usó todavía el
// análisis y en qué anda cada texto o audio que se está repartiendo.
import { separarPreguntas } from './caso';
import type { CargaRespuestas, ItemDeCarga, Problema, RespuestaProblema } from './tipos';

export type EstadoFaltaSaber = {
  /** Sin responder ni tildar. */
  pendientes: string[];
  /** Con respuesta, o tildadas sin escribirla (respuesta null). */
  respondidas: { pregunta: string; respuesta: RespuestaProblema | null }[];
  /** Datos que no responden a ninguna pregunta de la lista. */
  sueltas: RespuestaProblema[];
  total: number;
  /** Respuestas que el último análisis no tuvo en cuenta. */
  sinUsar: number;
};

export function estadoDeFaltaSaber(
  p: Pick<Problema, 'id' | 'preguntas' | 'preguntas_averiguadas'>,
  respuestas: RespuestaProblema[],
): EstadoFaltaSaber {
  const preguntas = separarPreguntas(p.preguntas);
  const mias = respuestas.filter((r) => r.problema_id === p.id);
  const de = new Map(mias.map((r) => [r.pregunta, r]));
  const tildadas = new Set(p.preguntas_averiguadas ?? []);
  const lista = new Set(preguntas);
  return {
    pendientes: preguntas.filter((q) => !de.has(q) && !tildadas.has(q)),
    respondidas: preguntas.filter((q) => de.has(q) || tildadas.has(q)).map((q) => ({ pregunta: q, respuesta: de.get(q) ?? null })),
    sueltas: mias.filter((r) => !r.pregunta || !lista.has(r.pregunta)),
    total: preguntas.length,
    sinUsar: mias.filter((r) => !r.usada_el).length,
  };
}

/** Un reparto que lleva más que esto se da por cortado (igual que en el servidor). */
const SEGUNDOS_DEL_REPARTO = 180;

export type PasoDeCarga =
  /** Hay que pedirle al servidor el próximo paso. */
  | { tipo: 'pendiente'; mensaje: string }
  | { tipo: 'trabajando'; mensaje: string }
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'revisar'; cantidad: number };

export function pasoDeCarga(c: CargaRespuestas, ahora: number): PasoDeCarga {
  if (c.estado === 'lista' || c.estado === 'revisada') return { tipo: 'revisar', cantidad: c.items.length };
  if (c.estado === 'error') return { tipo: 'error', mensaje: c.error ?? 'No se pudieron repartir las respuestas.' };
  const audio = c.entrevistas?.estado;
  if (audio === 'error') return { tipo: 'error', mensaje: c.entrevistas?.error_mensaje ?? 'No se pudo pasar el audio a texto.' };
  if (audio && audio !== 'lista') {
    return { tipo: audio === 'pendiente' ? 'pendiente' : 'trabajando', mensaje: 'Pasando el audio a texto…' };
  }
  if (c.estado === 'pendiente') return { tipo: 'pendiente', mensaje: 'Ubicando cada dato en su pregunta…' };
  if (c.iniciado_at && ahora - Date.parse(c.iniciado_at) > SEGUNDOS_DEL_REPARTO * 1000) {
    return { tipo: 'error', mensaje: 'Se cortó el reparto de las respuestas.' };
  }
  return { tipo: 'trabajando', mensaje: 'Ubicando cada dato en su pregunta…' };
}

/** La respuesta ya cargada que no coincide con lo que se encontró, si hay. */
export function choque(item: Pick<ItemDeCarga, 'pregunta' | 'respuesta'>, respuestas: RespuestaProblema[]): RespuestaProblema | null {
  if (!item.pregunta) return null;
  const ya = respuestas.find((r) => r.pregunta === item.pregunta);
  return ya && ya.respuesta.trim() !== item.respuesta.trim() ? ya : null;
}

/** «1 respuesta», «3 respuestas». */
export function contar(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}
