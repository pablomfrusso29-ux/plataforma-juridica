// En qué párrafo del original empieza cada artículo de la Biblioteca. Se busca
// por el texto y no solo por el número, porque una ley que modifica a otra
// transcribe artículos ajenos con su propia numeración.

/**
 * Si el original se puede mostrar adentro con la copia del servidor. Son los
 * mismos sitios que acepta supabase/functions/norma-original/limpiar.ts.
 */
export function tieneCopia(url: string | null | undefined): boolean {
  return /^https:\/\/(www\.argentina|servicios\.infoleg)\.gob\.ar\//i.test(url?.trim() ?? '');
}

const ENCABEZADO = /^\W*art(?:[íi]culo|\.)?\s*(\d+)/i;
/** Letras y números que se comparan del comienzo del artículo. */
const LARGO = 60;

function plegar(t: string): string {
  return t.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Parecido entre dos comienzos, de 0 a 1, por pares de letras. */
function parecido(a: string, b: string): number {
  const pares = (t: string) => Array.from({ length: Math.max(0, t.length - 1) }, (_, i) => t.slice(i, i + 2));
  const [x, y] = [pares(a), pares(b)];
  if (!x.length || !y.length) return 0;
  const quedan = [...y];
  let iguales = 0;
  for (const p of x) {
    const i = quedan.indexOf(p);
    if (i < 0) continue;
    quedan.splice(i, 1);
    iguales++;
  }
  return (2 * iguales) / (x.length + y.length);
}

export type ArticuloAUbicar = { numero: string; texto_vigente: string | null };

/** Para cada artículo, el índice de su párrafo, o null si no está tal cual. */
export function ubicarArticulos(parrafos: string[], articulos: ArticuloAUbicar[]): (number | null)[] {
  const plegados = parrafos.map(plegar);
  const numeros = parrafos.map((p) => ENCABEZADO.exec(p)?.[1] ?? null);
  let desde = 0;
  return articulos.map((a) => {
    const clave = plegar(a.texto_vigente ?? '').slice(0, LARGO);
    const numero = /^\d+/.exec(a.numero)?.[0] ?? null;
    if (!clave) return null;
    const buscar = (cumple: (i: number) => boolean) => {
      for (let i = desde; i < parrafos.length; i++) if (cumple(i)) return i;
      return null;
    };
    const lugar =
      buscar((i) => numero !== null && numeros[i] === numero && plegados[i].includes(clave)) ??
      // El encabezado puede ir solo, con el texto en los párrafos que siguen.
      buscar((i) => numero !== null && numeros[i] === numero && plegados.slice(i, i + 4).join('').includes(clave)) ??
      // Hay páginas con letras dañadas, que en la Biblioteca se repusieron.
      buscar(
        (i) =>
          numero !== null &&
          numeros[i] === numero &&
          parecido(plegar(parrafos[i].replace(ENCABEZADO, '')).slice(0, clave.length), clave) >= 0.75,
      ) ??
      // Un texto corto («Comuníquese…») sin su número puede ser de otra parte.
      (clave.length >= 30 ? buscar((i) => plegados[i].includes(clave)) : null);
    if (lugar !== null) desde = lugar;
    return lugar;
  });
}
