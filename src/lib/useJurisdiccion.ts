import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import { NOMBRE_LUGAR, type Lugar } from './gruposNormas';

const CLAVE = 'biblioteca.jurisdiccion';

/** La jurisdicción elegida en la Biblioteca. Queda guardada en este dispositivo; null son todas. */
export function useJurisdiccion() {
  const [elegida, setElegida] = useState<Lugar | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(CLAVE)
      .then((v) => {
        if (v && v in NOMBRE_LUGAR) setElegida(v as Lugar);
      })
      .catch(() => {});
  }, []);

  const elegir = (l: Lugar | null) => {
    setElegida(l);
    (l ? AsyncStorage.setItem(CLAVE, l) : AsyncStorage.removeItem(CLAVE)).catch(() => {});
  };
  return [elegida, elegir] as const;
}
