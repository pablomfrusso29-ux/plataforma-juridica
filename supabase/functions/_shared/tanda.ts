// Dos demandas del mismo caso que se piden juntas leen casi lo mismo. Si lo que
// comparten va primero y se guarda en la caché, la segunda paga esa parte a la
// vigésima. Guardarla cuesta un 25% más, así que solo conviene cuando se sabe que
// viene otra: un escrito suelto va como siempre.

/** Cuál es de las que se pidieron juntas. Null: salió sola. */
export type Tanda = 'primera' | 'segunda' | null;
export const leerTanda = (v: unknown): Tanda => (v === 'primera' || v === 'segunda' ? v : null);

/** Una parte del pedido. `comun`: dice lo mismo en todos los escritos del caso. */
export type Parte = { texto: string | false | null | undefined; comun?: boolean };

/** Lo que lee la IA: en orden si sale sola; con lo común adelante si va en una tanda. */
export function armarPedido(partes: Parte[], tanda: Tanda): { comun: string; propio: string } {
  const juntar = (xs: Parte[]) => xs.map((x) => x.texto).filter(Boolean).join('\n\n');
  return tanda ? { comun: juntar(partes.filter((x) => x.comun)), propio: juntar(partes.filter((x) => !x.comun)) } : { comun: '', propio: juntar(partes) };
}

/** Lo guardado se puede leer recién cuando la primera empieza a contestar. */
const ESPERA_DE_LA_SEGUNDA = 10_000;

/** Cuánto espera la segunda, contando desde que se pidió la primera. */
export const esperaDeLaTanda = (tanda: Tanda, primera: string | null | undefined, ahora: number): number =>
  tanda === 'segunda' && primera ? Math.min(ESPERA_DE_LA_SEGUNDA, Math.max(0, Date.parse(primera) + ESPERA_DE_LA_SEGUNDA - ahora)) : 0;
