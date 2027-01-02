// Los avisos de «Antes de firmar»: cuáles se arreglan en el texto, cuáles son
// para confirmar afuera, y cuáles ya dio por resueltos el abogado.
import type { EscritoProblema } from './tipos';

/** De qué redacción son, y el texto de cada aviso resuelto. */
export type AvisosResueltos = NonNullable<EscritoProblema['avisos_resueltos']>;

type ConResueltos = Pick<EscritoProblema, 'redactado_at' | 'avisos_resueltos'>;

/** Los de la redacción de ahora: si la IA lo redactó de nuevo, hay que mirarlos otra vez. */
export function resueltosDe(e: ConResueltos): string[] {
  const g = e.avisos_resueltos;
  return g && Array.isArray(g.textos) && (g.de ?? null) === e.redactado_at ? g.textos : [];
}

export function conResuelto(e: ConResueltos, aviso: string, resuelto: boolean): AvisosResueltos {
  const otros = resueltosDe(e).filter((x) => x !== aviso);
  return { de: e.redactado_at, textos: resuelto ? [...otros, aviso] : otros };
}

const CONFIRMAR = /^confirm[aá]:\s*/i;
const BUSCA_LA_MARCA = ' Buscá la marca y completala antes de presentar.';

/** Cómo se lee. Sin marcas en el texto, «Buscá la marca» mandaría a buscar algo que no está. */
export function textoDelAviso(aviso: string, quedanMarcas: boolean): string {
  const t = aviso.replace(CONFIRMAR, '');
  if (!quedanMarcas && t.startsWith('Falta definir: ') && t.endsWith(BUSCA_LA_MARCA)) {
    return `${t.slice(0, -BUSCA_LA_MARCA.length).replace(/ El escrito no debería afirmarlo ni negarlo\.$/, '')} Ya no quedan marcas: fijate que el texto diga lo correcto.`;
  }
  return t.charAt(0).toLocaleUpperCase('es') + t.slice(1);
}

/** Los pendientes, en el orden en que vinieron, que es del más grave al menos grave. */
export function repartirAvisos(avisos: string[], resueltos: string[]): { enElTexto: string[]; paraConfirmar: string[]; resueltos: string[] } {
  const ya = new Set(resueltos);
  const unicos = [...new Set(avisos)];
  const faltan = unicos.filter((x) => !ya.has(x));
  return {
    enElTexto: faltan.filter((x) => !CONFIRMAR.test(x)),
    paraConfirmar: faltan.filter((x) => CONFIRMAR.test(x)),
    resueltos: unicos.filter((x) => ya.has(x)),
  };
}
