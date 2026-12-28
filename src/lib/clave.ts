// Recuperar la contraseña: se manda un enlace al correo, que abre la pantalla
// «nueva-clave» de la versión web (también si se pidió desde el teléfono).
import { Platform } from 'react-native';

import { supabase } from './supabase';

/** Dónde está publicada la versión web. */
export const WEB = 'https://plataforma-juridica.expo.app';

export function pedirClaveNueva(correo: string) {
  const origen = Platform.OS === 'web' ? window.location.origin : WEB;
  return supabase.auth.resetPasswordForEmail(correo, { redirectTo: `${origen}/nueva-clave` });
}
