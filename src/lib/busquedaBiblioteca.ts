// Cómo entiende el buscador de la Biblioteca lo que se escribe: «24.240»,
// «ley de consumidor» o «art. 1757 código civil». Sin acceso a la base.

import { normalizar } from './tesauro';

export const TITULO_CCYC = 'Código Civil y Comercial de la Nación — Ley 26.994';

const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'en', 'nro', 'num', 'no', 'n', 'a', 'al']);

const ABREVIATURAS: Record<string, string> = {
  ccyc: 'codigo civil comercial 26994',
  cccn: 'codigo civil comercial 26994',
  cpccn: 'codigo procesal civil comercial nacion',
  cppf: 'codigo procesal penal federal',
  cn: 'constitucion nacion argentina',
};

export type Busqueda = {
  palabras: string[];
  /** El artículo que se nombra: «art. 14 bis constitución» → «14 bis». */
  articulo: string | null;
};

/** Sin el punto de los miles, para que «24.240» y «24240» sean lo mismo. */
const sinPuntos = (t: string) => t.replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1');
const partes = (t: string) => sinPuntos(normalizar(t)).split(/[^a-z0-9]+/).filter(Boolean);

export function entender(texto: string): Busqueda {
  let t = sinPuntos(normalizar(texto));
  let articulo: string | null = null;
  const nombrado =
    t.match(/\bart(?:iculos?|s)?\b\W*(?:n[º°ro.]*\s*)?(\d{1,4})[º°]?(?:\s*(bis|ter|quater|quinquies))?(?![\d/])/) ??
    // «código civil 1757» también es un artículo, si no se nombra una ley.
    (/\b(?:codigo|ccyc|cccn|cpccn|cppf|constitucion|cn)\b/.test(t) && !/\b(?:ley|decreto)\b/.test(t)
      ? t.match(/(?<![\d/])\b(\d{1,4})(?:\s*(bis|ter|quater|quinquies))?(?![\d/])/)
      : null);
  if (nombrado) {
    articulo = [nombrado[1], nombrado[2]].filter(Boolean).join(' ');
    t = t.replace(nombrado[0], ' ');
  }
  const palabras = partes(t).flatMap((p) => (ABREVIATURAS[p] ?? p).split(' '));
  const utiles = palabras.filter((p) => !VACIAS.has(p));
  return { palabras: utiles, articulo };
}

/** Están todas las palabras: los números, enteros; las demás, por cómo empiezan. */
export function coincideCon(palabras: string[], textos: string[]): boolean {
  const hay = textos.flatMap(partes);
  return palabras.every((p) => (/^\d+$/.test(p) ? hay.includes(p) : hay.some((h) => h.startsWith(p))));
}
