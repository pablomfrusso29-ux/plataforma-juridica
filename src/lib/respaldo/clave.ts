// La clave que cifra el respaldo. Se crea y se usa en este dispositivo: no se
// guarda ni se manda al servidor.

/** Sin letras ni números que se confunden al copiarlos a mano (0/O, 1/I/L). */
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const GRUPOS = 5;
const POR_GRUPO = 5;

/** Largo mínimo de una clave elegida por la persona. */
export const LARGO_MINIMO = 16;

/** Una clave al azar en cinco grupos, por ejemplo «K7QMR-…»: larga, pero fácil de anotar en papel. */
export function crearClave(): string {
  const letras: string[] = [];
  const total = GRUPOS * POR_GRUPO;
  // Se descartan los valores que harían salir unas letras más que otras.
  const tope = 256 - (256 % LETRAS.length);
  while (letras.length < total) {
    for (const n of crypto.getRandomValues(new Uint8Array(total))) {
      if (n < tope && letras.length < total) letras.push(LETRAS[n % LETRAS.length]);
    }
  }
  return Array.from({ length: GRUPOS }, (_, i) => letras.slice(i * POR_GRUPO, (i + 1) * POR_GRUPO).join('')).join('-');
}

/** Qué le falta a una clave escrita a mano, o null si sirve. */
export function problemaDeClave(clave: string): string | null {
  if (clave.length < LARGO_MINIMO) return `Usá al menos ${LARGO_MINIMO} caracteres: por ejemplo, cuatro o cinco palabras sueltas.`;
  if (clave !== clave.trim()) return 'La clave no puede empezar ni terminar con un espacio.';
  if (new Set(clave.toLowerCase()).size < 6) return 'La clave repite siempre los mismos caracteres. Elegí otra.';
  // Otros programas pueden guardar los acentos de otra manera y no reconocerla.
  if (!/^[\x20-\x7e]+$/.test(clave)) return 'Usá letras sin acento ni eñe, números y signos comunes, para poder abrirlo en cualquier computadora.';
  return null;
}
