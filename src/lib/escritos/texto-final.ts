// El texto de un escrito tal como se baja: con las citas cortas, lo de la ficha y
// lo que ya se completó en otro escrito del caso.
import { acortarCitas } from '../citas-cortas';
import type { EscritoProblema, FuenteProblema } from '../tipos';

import { comoLlamaAlCliente, completarDatos, type Completado, type DatosDelEscrito } from './completar';
import { ponerLoGuardado, type DatosGuardados } from './datos-guardados';

export function completarEscrito(e: Pick<EscritoProblema, 'tipo' | 'titulo'>, texto: string, cargados: DatosDelEscrito, guardados: DatosGuardados): Completado & { puestos: number } {
  const deLaFicha = completarDatos(texto, cargados, comoLlamaAlCliente(e));
  return { ...deLaFicha, ...ponerLoGuardado(deLaFicha.texto, guardados) };
}

/** Lo presentado va tal como salió. */
export function textoParaBajar(e: Pick<EscritoProblema, 'tipo' | 'titulo' | 'texto' | 'fuentes_ids' | 'presentado_el'>, fuentes: FuenteProblema[], cargados: DatosDelEscrito, guardados: DatosGuardados): string {
  if (e.presentado_el) return e.texto ?? '';
  return completarEscrito(e, acortarCitas(e.texto ?? '', fuentes.filter((f) => e.fuentes_ids.includes(f.id))), cargados, guardados).texto;
}
