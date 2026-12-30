import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from './supabase';

/** Borra la cuenta y todo lo que cargó el abogado. No se puede deshacer. */
export async function borrarMiCuenta(contrasena: string): Promise<void> {
  const { error } = await supabase.functions.invoke('borrar-cuenta', { body: { accion: 'borrar', clave_cuenta: contrasena } });
  if (error) {
    const mensaje =
      error instanceof FunctionsHttpError ? ((await error.context.json().catch(() => null)) as { error?: string } | null)?.error : undefined;
    throw new Error(mensaje ?? 'No se pudo comunicar con el servidor. Revisá la conexión y probá de nuevo.');
  }
  // La cuenta ya no existe: alcanza con olvidar la sesión en este dispositivo.
  await supabase.auth.signOut({ scope: 'local' });
}
