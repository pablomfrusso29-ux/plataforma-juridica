import 'react-native-url-polyfill/auto';

import { createClient, isAuthSessionMissingError } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { almacenSeguro } from './almacenSeguro';
import { empezarAAnotar, fetchQueAnota } from './fallas';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const clave = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** true si faltan las variables de entorno de Supabase (ver .env.example). */
export const faltaConfiguracion = !url || !clave;

export const supabase = createClient(url ?? 'http://localhost', clave ?? 'sin-clave', {
  auth: {
    // En el celular la sesión va cifrada, en el Llavero o el Keystore.
    ...(Platform.OS !== 'web' ? { storage: almacenSeguro } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: { fetch: fetchQueAnota },
});

empezarAAnotar(async (datos) => {
  // Sin sesión la base no lo acepta.
  const { data } = await supabase.auth.getSession();
  if (data.session) await supabase.rpc('anotar_falla', datos);
});

/**
 * true si la sesión guardada ya no existe en el servidor (por ejemplo, porque se
 * cerró desde otra pestaña). Supabase la borra también de acá y la app vuelve al
 * ingreso. Sin conexión no se sabe, y sigue como está.
 */
export async function sesionCerrada(): Promise<boolean> {
  const { error } = await supabase.auth.getUser();
  return isAuthSessionMissingError(error);
}

// En celular, refresca la sesión solo mientras la app está en primer plano.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (estado) => {
    if (estado === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
