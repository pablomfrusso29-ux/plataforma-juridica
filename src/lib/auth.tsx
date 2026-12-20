import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

/**
 * Verificación en dos pasos (obligatoria para todos los abogados):
 * - 'completa': ingresó con contraseña y con el código de la app autenticadora.
 * - 'verificar': tiene la app autenticadora vinculada y falta el código.
 * - 'inscribir': todavía no vinculó una app autenticadora.
 * La base no entrega datos sin el segundo paso (políticas RLS de "aal2").
 */
export type DosPasos = 'completa' | 'verificar' | 'inscribir';

type EstadoAuth = {
  sesion: Session | null;
  dosPasos: DosPasos | null;
  cargando: boolean;
  /** Vuelve a leer el nivel de verificación (después de inscribir o verificar). */
  actualizarDosPasos: () => Promise<void>;
};

const AuthContext = createContext<EstadoAuth>({
  sesion: null,
  dosPasos: null,
  cargando: true,
  actualizarDosPasos: async () => {},
});

async function leerDosPasos(): Promise<DosPasos> {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data) return 'inscribir';
  if (data.currentLevel === 'aal2') return 'completa';
  if (data.nextLevel === 'aal2') return 'verificar';
  return 'inscribir';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [dosPasos, setDosPasos] = useState<DosPasos | null>(null);
  const [cargando, setCargando] = useState(true);

  const actualizarDosPasos = useCallback(async () => {
    setDosPasos(await leerDosPasos());
  }, []);

  useEffect(() => {
    let activo = true;

    async function aplicar(nueva: Session | null) {
      const nivel = nueva ? await leerDosPasos() : null;
      if (!activo) return;
      setSesion(nueva);
      setDosPasos(nivel);
    }

    supabase.auth
      .getSession()
      .then(({ data }) => aplicar(data.session))
      .finally(() => activo && setCargando(false));

    const { data } = supabase.auth.onAuthStateChange((_evento, nueva) => {
      // No llamar a Supabase dentro del aviso (puede trabarse): se difiere.
      setTimeout(() => aplicar(nueva), 0);
    });
    return () => {
      activo = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ sesion, dosPasos, cargando, actualizarDosPasos }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
