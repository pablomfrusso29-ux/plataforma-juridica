export type EnlaceDeClave = { acceso: string; renovacion: string } | { error: string } | null;

/** Lee lo que agrega Supabase al enlace del correo (después del «#»). Null si no hay nada. */
export function leerEnlaceDeClave(hash: string): EnlaceDeClave {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (p.get('error') || p.get('error_code')) {
    return { error: 'El enlace venció o ya se usó. Pedí uno nuevo desde «Olvidé mi contraseña».' };
  }
  const acceso = p.get('access_token');
  const renovacion = p.get('refresh_token');
  return acceso && renovacion && p.get('type') === 'recovery' ? { acceso, renovacion } : null;
}
