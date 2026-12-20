import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { almacenSeguro } from './almacenSeguro';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const clave = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** true si faltan las variables de entorno de Supabase (ver .env.example). */
export const faltaConfiguracion = !url || !clave;

export const supabase = createClient(url ?? 'http://localhost', clave ?? 'sin-clave', {
  auth: {
    // En celular, la sesión va cifrada en el Llavero / Keystore (ver almacenSeguro.ts).
    ...(Platform.OS !== 'web' ? { storage: almacenSeguro } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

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
