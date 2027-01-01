// La copia propia del PDF de una sentencia, guardada en el depósito privado
// «fallos». La ven las cuentas de la tabla fallos_lectores, que hoy son todas; sin
// permiso no hay copia y queda el enlace oficial.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { supabase } from './supabase';

/** En el celular el PDF se abre con un enlace que vence. */
const VENCE_SEGUNDOS = 3600;

export type CopiaDelFallo = { cargando: boolean; url: string | null };

/** En la web, el PDF ya bajado; en el celular, un enlace temporal. */
export function useCopiaDelFallo(ruta: string | null, donde: 'fallos' | 'mis-fuentes' = 'fallos'): CopiaDelFallo {
  const [copia, setCopia] = useState<{ ruta: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!ruta) return;
    let vigente = true;
    let local: string | null = null;
    const deposito = supabase.storage.from(donde);
    const traer = async () => {
      if (Platform.OS !== 'web') return (await deposito.createSignedUrl(ruta, VENCE_SEGUNDOS)).data?.signedUrl ?? null;
      const { data } = await deposito.download(ruta);
      if (!data || !vigente) return null;
      local = URL.createObjectURL(data);
      return local;
    };
    traer()
      .catch(() => null)
      .then((url) => {
        if (vigente) setCopia({ ruta, url });
      });
    return () => {
      vigente = false;
      if (local) URL.revokeObjectURL(local);
    };
  }, [ruta, donde]);
  const lista = copia && copia.ruta === ruta ? copia : null;
  return { cargando: !!ruta && !lista, url: lista?.url ?? null };
}

/** Solo en la web: guarda el PDF ya bajado con un nombre que se entiende. */
export function descargarCopia(url: string, titulo: string) {
  const a = document.createElement('a');
  a.href = url;
  // Sin tildes: algunos sistemas descartan el nombre si las tiene.
  const nombre = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\\/:*?"<>|«»“”]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  a.download = `${nombre || 'sentencia'}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
