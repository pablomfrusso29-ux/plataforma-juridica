// Une cada dato que falta con su lugar en el escrito: qué preguntas
// corresponden a lo que se está leyendo y cuál sigue después de completar una.

/** Una marca «[completar: …]» y dónde está ahora en la ventana. */
export type LugarDeMarca = { pendiente: string; arriba: number; abajo: number };

/** Las preguntas de lo que se ve entre dos alturas, y por cuál tiene que ir la lista. */
export function preguntasDeLoQueSeLee(lugares: LugarDeMarca[], desde: number, hasta: number): { aLaVista: string[]; primera: string | null } {
  const enOrden = [...lugares].sort((a, b) => a.arriba - b.arriba);
  const aLaVista = [...new Set(enOrden.filter((l) => l.abajo > desde && l.arriba < hasta).map((l) => l.pendiente))];
  // Sin ninguna a la vista, la que viene; al final del escrito, la última.
  const primera = aLaVista[0] ?? enOrden.find((l) => l.arriba >= hasta)?.pendiente ?? enOrden[enOrden.length - 1]?.pendiente ?? null;
  return { aLaVista, primera };
}

/** El dato que sigue en el orden del escrito; después del último, vuelve al primero que quedó. */
export function datoSiguiente(faltan: string[], actual: string): string | null {
  const i = faltan.indexOf(actual);
  const otros = [...faltan.slice(i + 1), ...faltan.slice(0, Math.max(0, i))];
  return otros.find((x) => x !== actual) ?? null;
}
