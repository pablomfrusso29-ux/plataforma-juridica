// Respuestas a «Falta saber»: qué queda pendiente, qué no usó todavía el
// análisis y en qué anda cada texto o audio que se está repartiendo.
import { separarPreguntas } from './caso';
import { PREGUNTA_LIQUIDACION } from './liquidacion';
import { PREGUNTA_ESTIMADO } from '../../supabase/functions/_shared/estimado';
import { avisoDeLectura, avisoDePaginas } from '../../supabase/functions/_shared/lectura';
import type { CargaRespuestas, DocumentoConsulta, ItemDeCarga, Problema, RespuestaProblema } from './tipos';

export type EstadoFaltaSaber = {
  /** Sin responder ni tildar. */
  pendientes: string[];
  /** Con respuesta, o tildadas sin escribirla (respuesta null). */
  respondidas: { pregunta: string; respuesta: RespuestaProblema | null }[];
  /** Datos que no responden a ninguna pregunta de la lista. */
  sueltas: RespuestaProblema[];
  total: number;
  /** Respuestas que el último análisis no tuvo en cuenta. «No se sabe» no cuenta: no le agrega nada a la conclusión. */
  sinUsar: number;
};

/** Tiene un dato que la conclusión todavía no usó. */
export const esperaALaConclusion = (r: Pick<RespuestaProblema, 'respuesta' | 'sin_dato' | 'usada_el'>) => !r.usada_el && !r.sin_dato && !!r.respuesta.trim();

export function estadoDeFaltaSaber(
  p: Pick<Problema, 'id' | 'preguntas' | 'preguntas_averiguadas'>,
  respuestas: RespuestaProblema[],
): EstadoFaltaSaber {
  const preguntas = separarPreguntas(p.preguntas);
  const mias = respuestas.filter((r) => r.problema_id === p.id && r.pregunta !== PREGUNTA_LIQUIDACION && r.pregunta !== PREGUNTA_ESTIMADO);
  const de = new Map(mias.map((r) => [r.pregunta, r]));
  const tildadas = new Set(p.preguntas_averiguadas ?? []);
  const lista = new Set(preguntas);
  return {
    pendientes: preguntas.filter((q) => !de.has(q) && !tildadas.has(q)),
    respondidas: preguntas.filter((q) => de.has(q) || tildadas.has(q)).map((q) => ({ pregunta: q, respuesta: de.get(q) ?? null })),
    sueltas: mias.filter((r) => !r.pregunta || !lista.has(r.pregunta)),
    total: preguntas.length,
    sinUsar: mias.filter(esperaALaConclusion).length,
  };
}

/** Un reparto que lleva más que esto se da por cortado (igual que en el servidor). */
const SEGUNDOS_DEL_REPARTO = 420;

export type PasoDeCarga =
  /** Hay que pedirle al servidor el próximo paso. */
  | { tipo: 'pendiente'; mensaje: string }
  | { tipo: 'trabajando'; mensaje: string }
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'revisar'; cantidad: number };

/** Las digitales se leen todas juntas; las escaneadas, de a tandas. */
function avanceDeLectura(d: Pick<DocumentoConsulta, 'paginas_total' | 'por_leer'>): string {
  if (!d.paginas_total) return 'Leyendo el documento…';
  if (!d.por_leer.length) return `Leyendo el documento: ${d.paginas_total} ${d.paginas_total === 1 ? 'página' : 'páginas'}…`;
  return `Leyendo páginas escaneadas: ${d.por_leer.length === 1 ? 'falta 1' : `faltan ${d.por_leer.length}`} de ${d.paginas_total}…`;
}

export function pasoDeCarga(c: CargaRespuestas, ahora: number): PasoDeCarga {
  if (c.estado === 'lista' || c.estado === 'revisada') return { tipo: 'revisar', cantidad: c.items.length };
  if (c.estado === 'error') return { tipo: 'error', mensaje: c.error ?? 'No se pudieron repartir las respuestas.' };
  const audio = c.entrevistas?.estado;
  if (audio === 'error') return { tipo: 'error', mensaje: c.entrevistas?.error_mensaje ?? 'No se pudo pasar el audio a texto.' };
  if (audio && audio !== 'lista') {
    return { tipo: audio === 'pendiente' ? 'pendiente' : 'trabajando', mensaje: 'Pasando el audio a texto…' };
  }
  const leyendo = c.consulta_documentos?.estado === 'pendiente' ? avanceDeLectura(c.consulta_documentos) : null;
  if (leyendo && c.estado === 'pendiente') return { tipo: 'pendiente', mensaje: leyendo };
  if (c.estado === 'pendiente') return { tipo: 'pendiente', mensaje: 'Ubicando cada dato en su pregunta…' };
  if (c.iniciado_at && ahora - Date.parse(c.iniciado_at) > SEGUNDOS_DEL_REPARTO * 1000) {
    return { tipo: 'error', mensaje: 'Se cortó el reparto de las respuestas.' };
  }
  return { tipo: 'trabajando', mensaje: leyendo ?? 'Ubicando cada dato en su pregunta…' };
}

/** Lo que no se leyó de un documento; la misma frase que usa el servidor en los escritos. */
export { avisoDeLectura };

/** «No se pudo leer la página 7 de Pliego.pdf.»; null si se leyó entero. */
export function avisoSinLeer(d: Pick<DocumentoConsulta, 'nombre' | 'sin_leer'> | null): string | null {
  return d ? avisoDePaginas(d) : null;
}

/** Las preguntas que el documento no respondió y siguen pendientes. */
export function sinRespuestaEnCarga(c: Pick<CargaRespuestas, 'items'>, pendientes: string[]): string[] {
  const encontradas = new Set(c.items.map((x) => x.pregunta));
  return pendientes.filter((q) => !encontradas.has(q));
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
