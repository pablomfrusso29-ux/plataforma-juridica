/**
 * Verificación en dos pasos:
 * - «completa»: ingresó con la contraseña y con el código de la app autenticadora.
 * - «verificar»: tiene la app autenticadora vinculada y falta el código.
 * - «inscribir»: es obligatoria y todavía no vinculó una app.
 * - «optativa»: no la vinculó y no es obligatoria: puede trabajar igual.
 * Esto decide qué pantalla se ve. Lo que protege los datos está en la base
 * (políticas «dos pasos») y en las funciones del servidor.
 */
export type DosPasos = 'completa' | 'verificar' | 'inscribir' | 'optativa';

export function estadoDosPasos(actual: string | null, proximo: string | null, obligatoria: boolean): DosPasos {
  if (actual === 'aal2') return 'completa';
  if (proximo === 'aal2') return 'verificar';
  return obligatoria ? 'inscribir' : 'optativa';
}

export const puedeEntrar = (d: DosPasos | null) => d === 'completa' || d === 'optativa';

/** Los 6 números del código, o null. Acepta que se peguen con espacios. */
export function leerCodigo(texto: string): string | null {
  const limpio = texto.replace(/\D/g, '');
  return limpio.length === 6 ? limpio : null;
}

export function errorDeDosPasos(m: string): string {
  if (/invalid.*code|invalid totp/i.test(m)) return 'El código no es correcto o ya venció. Probá con el que muestra ahora la app.';
  if (/network|fetch/i.test(m)) return 'No hay conexión con el servidor. Probá de nuevo.';
  if (/mfa.*disabled|not enabled/i.test(m)) return 'La verificación en dos pasos no está activada en el servidor. Avisale al administrador.';
  if (/rate limit|too many/i.test(m)) return 'Hubo demasiados intentos. Esperá unos minutos y probá de nuevo.';
  return m;
}
