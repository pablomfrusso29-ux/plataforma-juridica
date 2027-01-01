// Qué fuentes leyó la IA. De algunas la app tiene solo el enlace, como el
// comentario de cada artículo en el Código comentado: se muestran para que las
// lea el abogado, pero no sostienen nada en el análisis ni se citan en un escrito.

type ConTexto = { texto?: string | null; regla?: string | null; pasaje?: string | null };

/** La app guarda algo de lo que dice: su texto, su resumen o un pasaje. */
export const fueLeida = (f: ConTexto): boolean => [f.texto, f.regla, f.pasaje].some((x) => !!x?.trim());

export const SIN_LEER = 'La IA no la leyó: la app tiene solo el enlace. Leela antes de citarla.';
