// Lo que se dijo en las entrevistas grabadas, para quien redacta. El resumen de
// los hechos deja afuera lo dicho al pasar (la ciudad, en qué trabaja cada uno),
// y sin la transcripción eso volvía como un dato por completar.

export type EntrevistaLeida = { tipo_audio: string | null; fecha_entrevista: string | null; transcripcion: string | null };

/** Una hora larga de charla. Se reparte entre las que haya. */
export const LARGO_ENTREVISTAS = 40_000;

const QUE_ES: Record<string, string> = { audio_cliente: 'audio que mandó el cliente', dictado: 'resumen dictado por el abogado' };

export function bloqueDeEntrevistas(audios: EntrevistaLeida[], tope = LARGO_ENTREVISTAS): { bloque: string; aviso: string | null } {
  const van = audios.flatMap((a) => (a.transcripcion?.trim() ? [{ ...a, texto: a.transcripcion.trim().replace(/<\/?entrevista\b[^>]*>/g, '') }] : []));
  if (!van.length) return { bloque: '', aviso: null };
  const cada = Math.floor(tope / van.length);
  return {
    bloque: van.map((a) => `<entrevista tipo="${QUE_ES[a.tipo_audio ?? ''] ?? 'grabación de la entrevista'}" fecha="${a.fecha_entrevista ?? 'sin fecha'}">\n${a.texto.length > cada ? `${a.texto.slice(0, cada)}…` : a.texto}\n</entrevista>`).join('\n\n'),
    aviso: van.some((a) => a.texto.length > cada) ? 'La entrevista es muy larga y para redactar se leyó solo el comienzo. Controlá que el escrito cuente lo que se dijo después.' : null,
  };
}
