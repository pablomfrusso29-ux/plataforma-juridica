import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { AppState } from 'react-native';

import { estadoDosPasos, type DosPasos } from './dosPasos';
import { sesionCerrada, supabase } from './supabase';

type EstadoAuth = {
  sesion: Session | null;
  dosPasos: DosPasos | null;
  cargando: boolean;
  /** Vuelve a leer el nivel de la sesión, después de poner el código o de vincular la app. */
  actualizarDosPasos: () => Promise<void>;
};

const AuthContext = createContext<EstadoAuth>({ sesion: null, dosPasos: null, cargando: true, actualizarDosPasos: async () => {} });

async function leerDosPasos(): Promise<DosPasos> {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const conSesion = estadoDosPasos(data?.currentLevel ?? null, data?.nextLevel ?? null, false);
  if (conSesion !== 'optativa') return conSesion;
  // Sin conexión, o si la base no tiene la migración, se entra igual: los datos los cuida el servidor.
  const { data: obligatoria } = await supabase.rpc('dos_pasos_obligatorio');
  return obligatoria === true ? 'inscribir' : 'optativa';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [dosPasos, setDosPasos] = useState<DosPasos | null>(null);
  const [cargando, setCargando] = useState(true);

  const actualizarDosPasos = useCallback(async () => setDosPasos(await leerDosPasos()), []);

  useEffect(() => {
    // Llegan avisos seguidos (la sesión guardada, una renovación): vale el último.
    let ultimo = 0;
    async function aplicar(nueva: Session | null) {
      const turno = ++ultimo;
      const nivel = nueva ? await leerDosPasos().catch((): DosPasos => 'optativa') : null;
      if (turno !== ultimo) return;
      setSesion(nueva);
      setDosPasos(nivel);
      setCargando(false);
    }

    supabase.auth
      .getSession()
      .then(({ data }) => aplicar(data.session))
      .catch(() => aplicar(null));

    const { data } = supabase.auth.onAuthStateChange((_evento, nueva) => {
      // Supabase pide no llamarlo dentro de este aviso, porque se traba: va después.
      setTimeout(() => aplicar(nueva), 0);
    });
    // Al abrir la app y al volver a ella: si la sesión se cerró en otro lado, va al ingreso.
    const revisar = () => sesionCerrada().catch(() => false);
    void revisar();
    const alVolver = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') void revisar();
    });
    return () => {
      ultimo = Infinity;
      data.subscription.unsubscribe();
      alVolver.remove();
    };
  }, []);

  return <AuthContext.Provider value={{ sesion, dosPasos, cargando, actualizarDosPasos }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
