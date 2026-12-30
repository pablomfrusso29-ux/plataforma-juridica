import { useEffect, useState } from 'react';

import { useAuth } from './auth';
import { miJurisdiccion } from './datos';
import type { Jurisdiccion } from './portales/portales';

/** La última leída, para que las pantallas no arranquen cada vez con otra provincia. */
let ultima: { userId: string; jurisdiccion: Jurisdiccion } | null = null;

/** La cambió el abogado en Cuenta. */
export function anotarMiJurisdiccion(userId: string, jurisdiccion: Jurisdiccion) {
  ultima = { userId, jurisdiccion };
}

/** La provincia donde trabaja el abogado, de su perfil: con ella arranca todo lo nuevo. Null hasta que se lee o sin sesión. */
export function useMiJurisdiccion(): Jurisdiccion | null {
  const { sesion } = useAuth();
  const userId = sesion?.user.id;
  const [, refrescar] = useState(0);

  useEffect(() => {
    if (!userId || ultima?.userId === userId) return;
    let vigente = true;
    miJurisdiccion(userId)
      .then((j) => {
        anotarMiJurisdiccion(userId, j);
        if (vigente) refrescar((n) => n + 1);
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [userId]);

  return userId && ultima?.userId === userId ? ultima.jurisdiccion : null;
}
