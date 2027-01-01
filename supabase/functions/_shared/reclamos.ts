// Un mismo problema puede reunir varios reclamos (por ejemplo, alimentos y el
// uso de la vivienda). Se analizan juntos, pero cada uno tiene su estrategia: acá
// queda qué reclamos son, cómo se combinan y de cuáles es cada paso. Lo usan la
// app y el servidor. Con un solo reclamo no hay nada que separar.

export type Reclamo = {
  /** Corto, como para un título: «Alimentos». */
  nombre: string;
  /** La estrategia de ese reclamo, en una o dos oraciones. */
  conviene: string;
  /** Qué plazo le corre, con su norma. Vacío si ninguno. */
  plazo: string;
};

export type ReclamosDelProblema = {
  lista: Reclamo[];
  /** Qué conviene llevar junto, qué aparte y en qué orden. */
  junto: string;
  aparte: string;
  orden: string;
};

const MAXIMO = 6;
const LARGO_NOMBRE = 50;

const cadena = (x: unknown) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '');
/** Los nombres viajan separados por «;» en las indicaciones del escrito. */
const nombreLimpio = (x: unknown) => cadena(x).replace(/[;«»]/g, '').replace(/\.$/, '').slice(0, LARGO_NOMBRE).trim();
const igual = (a: string, b: string) => a.toLocaleLowerCase('es') === b.toLocaleLowerCase('es');

/** Lo que devolvió la IA o quedó guardado, o null si no hay al menos dos reclamos distintos. */
export function leerReclamos(x: unknown): ReclamosDelProblema | null {
  const y = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const lista: Reclamo[] = [];
  for (const r of Array.isArray(y.lista) ? y.lista : []) {
    const nombre = nombreLimpio(r?.nombre);
    if (nombre && !lista.some((z) => igual(z.nombre, nombre))) lista.push({ nombre, conviene: cadena(r.conviene), plazo: cadena(r.plazo) });
  }
  if (lista.length < 2) return null;
  return { lista: lista.slice(0, MAXIMO), junto: cadena(y.junto), aparte: cadena(y.aparte), orden: cadena(y.orden) };
}

/**
 * De qué reclamos es un paso, con los nombres y el orden de la lista. Si el
 * análisis no lo dijo, es de todos: es mejor mostrarlo como común que perderlo.
 */
export function reclamosDelPaso(reclamos: ReclamosDelProblema | null, x: unknown): string[] {
  if (!reclamos) return [];
  const todos = reclamos.lista.map((r) => r.nombre);
  const dichos = (Array.isArray(x) ? x : []).map(nombreLimpio);
  const suyos = todos.filter((n) => dichos.some((d) => igual(d, n)));
  return suyos.length ? suyos : todos;
}
