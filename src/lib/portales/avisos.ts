// Qué expedientes nombra un aviso del PJN o de la MEV. Un mismo correo puede
// traer novedades de varios. Es una propuesta: el abogado elige y confirma.
// Sin dependencias de Supabase, para probarlo con node.

export type ClaseDeAviso = 'nacion' | 'pba' | 'verificacion';

export type AvisoPortal = {
  id: string;
  portal: ClaseDeAviso;
  asunto: string;
  texto: string;
  recibido_el: string;
};

type Numero = { numero: string; anio: string; resto: string };

const NUMERO = /(\d{1,3}(?:\.\d{3})+|\d+)\s*[/-]\s*(\d{4}|\d{2})(?!\d)((?:\s?\/\s?[a-z]{0,3}\d{1,3}(?!\d))*)/gi;

/**
 * Números con año: «CIV 012.345/2026/1» → 12345, 2026, «1». Descarta las fechas.
 * Lo que sigue al año es el incidente, que es otro expediente.
 */
export function numerosDe(texto: string): Numero[] {
  const sinFechas = texto.replace(/(?<![\d/.-])\d{1,2}([/-])\d{1,2}\1(?:\d{4}|\d{2})(?![\d/-])/g, ' ');
  return [...sinFechas.matchAll(NUMERO)].map((m) => ({
    numero: String(Number(m[1].replace(/\./g, ''))),
    anio: m[2].length === 2 ? `20${m[2]}` : m[2],
    resto: m[3].replace(/\s/g, '').toLowerCase(),
  }));
}

/** El fuero de un expediente nacional: «CIV 12345/2026» → «CIV». Distingue números iguales. */
const CAMARA = /\b([A-Z]{3})\s*(?:N[°ºo.]*\s*)?\d[\d.]*\s*\/\s*\d{2,4}/;

/** Los expedientes cuyo número, con su año, figura en el texto. */
export function nombradosEn<T extends { numero: string | null }>(texto: string, expedientes: T[]): T[] {
  const nombrados = numerosDe(texto);
  return expedientes.filter((e) => {
    if (!e.numero) return false;
    const [mio] = numerosDe(e.numero);
    if (!mio) return false;
    if (!nombrados.some((n) => n.numero === mio.numero && n.anio === mio.anio && n.resto === mio.resto)) return false;
    const camara = CAMARA.exec(e.numero.toUpperCase())?.[1];
    if (!camara) return true;
    // Si el texto trae ese número con fuero, tiene que ser el mismo.
    const conFuero = [...texto.toUpperCase().matchAll(new RegExp(CAMARA, 'g'))]
      .filter((m) => numerosDe(m[0]).some((n) => n.numero === mio.numero && n.anio === mio.anio))
      .map((m) => m[1]);
    return conFuero.length === 0 || conFuero.includes(camara);
  });
}

export function expedientesNombrados<T extends { numero: string | null; jurisdiccion: string }>(
  aviso: Pick<AvisoPortal, 'portal' | 'asunto' | 'texto'>,
  expedientes: T[],
): T[] {
  return nombradosEn(
    `${aviso.asunto}\n${aviso.texto}`,
    expedientes.filter((e) => e.jurisdiccion === aviso.portal),
  );
}

/** Código que manda Gmail para autorizar el reenvío. */
export function codigoDeGmail(aviso: Pick<AvisoPortal, 'asunto' | 'texto'>): string | null {
  return /\(#(\d{6,12})\)/.exec(aviso.asunto)?.[1] ?? /(?:c[oó]digo|code)[^\d]{0,60}(\d{6,12})/i.exec(aviso.texto)?.[1] ?? null;
}
