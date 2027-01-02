// Los documentos de un problema: cuáles tiene el cliente y cuáles hay que pedirle.
// Lo usan la app y la función hoja-cliente.

export type DocumentosDelProblema = {
  /** Los que el cliente dice tener, como los contó el análisis. */
  tiene: string | null;
  /** Los que hay que pedirle, uno por renglón. */
  aPedir: string[];
  /** Aclaraciones que no son un documento. */
  nota: string | null;
};

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const limpio = (t: string) => t.trim().replace(/^(?:y|e)\s+/i, '').replace(/[.;,\s]+$/, '').trim();

/** Corta por «;», y si no hay, por renglones o por comas; nunca adentro de un paréntesis. */
function separar(texto: string): string[] {
  const corte = texto.includes(';') ? ';' : texto.includes('\n') ? '\n' : ',';
  const partes: string[] = [];
  let hondo = 0;
  let actual = '';
  for (const letra of texto) {
    if (letra === '(') hondo++;
    if (letra === ')') hondo = Math.max(0, hondo - 1);
    if (letra === corte && hondo === 0) {
      partes.push(actual);
      actual = '';
    } else actual += letra;
  }
  partes.push(actual);
  return partes.map((x) => limpio(x.replace(/^\s*[-•*]\s*/, ''))).filter(Boolean).map(mayuscula);
}

/**
 * El análisis escribe los documentos en un párrafo: «Tiene: … Hay que pedirle:
 * a; b; c. Conviene…». Si no se reconoce la lista de lo que hay que pedir, todo
 * queda como nota y no se inventa ningún renglón.
 */
export function documentosDelProblema(texto: string | null): DocumentosDelProblema {
  const t = texto?.trim();
  if (!t) return { tiene: null, aPedir: [], nota: null };
  const pedir = /(?:hay que pedir(?:le|les)?|(?:a|para) pedir(?:le|les)?|pedir(?:le|les)?|faltan?)(?:\s+(?:al cliente|a la clienta))?\s*:/i.exec(t);
  if (!pedir) return { tiene: null, aPedir: [], nota: t };
  const antes = limpio(t.slice(0, pedir.index).replace(/^[^:.]{0,30}\b(?:tienen?|tener)\b[^:.]{0,20}:\s*/i, ''));
  const resto = t.slice(pedir.index + pedir[0].length);
  // La lista termina en el primer punto seguido de una oración nueva.
  const fin = /\.\s+(?=\p{Lu})/u.exec(resto);
  const lista = fin ? resto.slice(0, fin.index) : resto;
  const cola = fin ? resto.slice(fin.index + 1).trim() : '';
  return { tiene: antes ? mayuscula(antes) : null, aPedir: [...new Set(separar(lista))], nota: cola || null };
}

/**
 * Quién lo consigue: lo que sale de una oficina o de un expediente lo pide el
 * abogado; el resto lo trae el cliente. Es solo para ordenar la lista.
 */
export function loConsigueElAbogado(documento: string): boolean {
  return /\b(?:vista (?:del|de)|expediente|oficio|informes? (?:de|del|a)\b|legajo|sumario administrativo|registro (?:de|del) |dominio|normativa|reglamento|convenio colectivo)/i.test(documento);
}
