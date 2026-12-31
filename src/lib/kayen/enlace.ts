// Enlaces a Kayen, el portal de expedientes del Poder Judicial de Tierra del
// Fuego. La app solo abre la dirección en el navegador del abogado, que
// ingresa con su propio usuario. Sin dependencias, para probarlo con node.

export const BUSCADOR_KAYEN = 'https://kayen.justierradelfuego.gov.ar/buscador';

const OFICIAL = /^https:\/\/kayen\.justierradelfuego\.gov\.ar\/[^\s]+$/;
/** Pantallas generales: no llevan a ningún expediente. */
const GENERALES = /^\/(login|buscador|cerrar|favoritos|registro|recuperar)([/?#]|$)/i;

/** Revisa el enlace que pegó el abogado. Vacío es válido (sin enlace). */
export function leerEnlaceKayen(texto: string): { enlace: string | null; error: string | null } {
  const t = texto.trim();
  if (!t) return { enlace: null, error: null };
  const enlace = t.replace(/^https?:\/\/kayen\.justierradelfuego\.gov\.ar(?=\/|$)/i, 'https://kayen.justierradelfuego.gov.ar');
  if (!OFICIAL.test(enlace)) {
    return { enlace: null, error: 'El enlace tiene que empezar con https://kayen.justierradelfuego.gov.ar/' };
  }
  if (GENERALES.test(enlace.slice('https://kayen.justierradelfuego.gov.ar'.length))) {
    return {
      enlace: null,
      error: 'Ese enlace no es el de un expediente. Abrí el expediente en Kayen y copiá la dirección, o dejá el campo vacío.',
    };
  }
  return { enlace, error: null };
}

export type ArchivoDeKayen = { url: string; clase: 'resolucion' | 'copia' };

/**
 * Los archivos que trae la cédula electrónica: no vienen adentro del PDF, son
 * enlaces a Kayen. Se leen del archivo, sin abrirlos: los abre el abogado.
 */
export function archivosDeLaCedula(pdf: ArrayBuffer): ArchivoDeKayen[] {
  const b = new Uint8Array(pdf);
  let texto = '';
  for (let i = 0; i < b.length; i += 8192) texto += String.fromCharCode(...b.subarray(i, i + 8192));
  if (!texto.startsWith('%PDF')) return [];
  const vistos = new Map<string, ArchivoDeKayen>();
  for (const [, url, carpeta] of texto.matchAll(/\/URI\s*\((https:\/\/kayen\.justierradelfuego\.gov\.ar\/(get_pdf|escrito-archivo)\/[^\s()<>\\]+)\)/g)) {
    vistos.set(url, { url, clase: carpeta === 'get_pdf' ? 'resolucion' : 'copia' });
  }
  return [...vistos.values()].slice(0, 20);
}
