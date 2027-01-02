// Un análisis que se cortó sigue donde quedó, aunque después se hayan cargado
// respuestas: buscar y elegir las fuentes de nuevo es la mitad del costo.

export const AVISO_AL_RETOMAR =
  'Respondiste preguntas después de la búsqueda de fuentes de este análisis, que se había cortado. La estrategia tiene en cuenta esas respuestas, pero no se volvieron a buscar normas ni fallos: si cambian el caso, analizalo de nuevo.';

type Datos = { respuestas_hasta?: string; huecos?: string[]; solo_elegidas?: boolean };

/**
 * Lo que hay que cambiar en lo que quedó a medias para que entren las respuestas
 * cargadas después, o null si no hay ninguna posterior. El paso «voces» todavía
 * no buscó nada, y el que usa solo las fuentes elegidas no busca: ahí no se avisa.
 */
export function datosAlRetomar<T extends Datos>(datos: T, paso: string, ultimaRespuesta: string | null | undefined, ahora: string): (T & Required<Pick<Datos, 'respuestas_hasta' | 'huecos'>>) | null {
  const { respuestas_hasta: hasta, huecos = [] } = datos;
  if (!ultimaRespuesta || (hasta && new Date(ultimaRespuesta) <= new Date(hasta))) return null;
  const avisar = paso !== 'voces' && !datos.solo_elegidas && !huecos.includes(AVISO_AL_RETOMAR);
  return { ...datos, respuestas_hasta: ahora, huecos: avisar ? [...huecos, AVISO_AL_RETOMAR] : huecos };
}
