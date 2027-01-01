// La canasta de crianza del INDEC, para comparar lo que se gasta en los hijos.
import { pesos } from './liquidacion';

/** Canasta de crianza del INDEC: bienes, servicios y cuidado. Para el Gran Buenos Aires y hasta los 12 años. */
export const CANASTA = { mes: 'noviembre de 2026', desde: '2026-11-01', tramos: [[0, 602_230], [3, 716_786], [5, 608_989], [12, 765_721]] as [number, number][] };
export const CANASTA_MAS_ALTA = Math.max(...CANASTA.tramos.map(([, n]) => n));

/** La comida es una parte de la canasta: si sola la supera, suele ser un error de carga. */
export const comidaDeMas = (comida: number, canasta: number): string | null =>
  comida > canasta ? `La comida que se denuncia (${pesos(comida)} por mes) supera sola la canasta de crianza entera (${pesos(canasta)}, ${CANASTA.mes}): fijate si es un error de carga. Si está bien, explicalo y juntá los comprobantes.` : null;
