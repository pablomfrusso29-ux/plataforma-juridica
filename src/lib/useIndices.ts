// Los índices del Banco Central para una cuenta: se piden solo los días que la
// cuenta necesita y, si los guardados quedaron viejos, se traen los nuevos.
import { useEffect, useState } from 'react';

import { buscarEn, clave, type Buscar, type Serie, type Valor } from './creditos';
import { diasEntre, hoyISO } from './fechas';
import { supabase } from './supabase';

const SERIES: Serie[] = ['cer', 'pasiva55', 'pasiva'];
/** Lo ya leído, para toda la app. */
const cargados = new Map<string, Valor | null>();
let puestaAlDia: Promise<void> | null = null;

async function leer(fechas: string[]): Promise<{ serie: Serie; pedida: string; fecha: string; valor: number }[]> {
  const { data, error } = await supabase.rpc('indices_en', { p_fechas: fechas });
  if (error) throw new Error('No se pudieron leer los índices del Banco Central.');
  return data ?? [];
}

/** Una vez por apertura de la app, y solo si falta el índice de ayer. */
function ponerAlDia(): Promise<void> {
  puestaAlDia ??= (async () => {
    const hoy = hoyISO();
    const ultimos = await leer([hoy]);
    if (SERIES.every((s) => ultimos.some((x) => x.serie === s && diasEntre(x.fecha, hoy) <= 1))) return;
    const { error } = await supabase.functions.invoke('indices-bcra', { body: {} });
    // Con los guardados se puede seguir: la cuenta dice hasta qué día llega.
    if (error && ultimos.length < SERIES.length) throw new Error('No se pudieron traer los índices del Banco Central. Probá de nuevo en unos minutos.');
  })().catch((e) => {
    puestaAlDia = null;
    throw e;
  });
  return puestaAlDia;
}

async function traer(faltan: string[]) {
  await ponerAlDia();
  const fechas = [...new Set(faltan.map((k) => k.split('|')[1]))].slice(0, 200);
  const filas = await leer(fechas);
  for (const f of fechas) for (const s of SERIES) cargados.set(clave(s, f), null);
  for (const x of filas) cargados.set(clave(x.serie, x.pedida), { fecha: x.fecha, valor: Number(x.valor) });
}

/** Hace la cuenta y la repite cuando llegan los índices que le faltaban. */
export function useIndices<T>(cuenta: (buscar: Buscar) => T): { r: T; cargando: boolean; error: string | null } {
  const [, repetir] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const faltan = new Set<string>();
  const r = cuenta(buscarEn(cargados, faltan));
  const pedido = [...faltan].sort().join(',');

  useEffect(() => {
    if (!pedido) return;
    let vigente = true;
    traer(pedido.split(','))
      .then(() => {
        if (!vigente) return;
        setError(null);
        repetir((n) => n + 1);
      })
      .catch((e: Error) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, [pedido]);

  return { r, cargando: !!pedido && !error, error: pedido ? error : null };
}
