// El original de una norma, para leerlo al lado de su articulado. La copia la
// hace la función del servidor norma-original.

import { supabase } from './supabase';

export type Original = { html: string; url: string; leida_el: string };

/** Después de este plazo la función del servidor vuelve a leer la página oficial. */
const DIAS = 30;

export async function obtenerOriginal(normaId: string): Promise<Original> {
  const { data } = await supabase.from('normas_originales').select('html, url, leida_el').eq('norma_id', normaId).maybeSingle();
  const copia = data as Original | null;
  if (copia && Date.now() - Date.parse(copia.leida_el) < DIAS * 86400_000) return copia;
  const r = await supabase.functions.invoke('norma-original', { body: { norma_id: normaId } });
  if (!r.error) return r.data as Original;
  if (copia) return copia;
  const cuerpo = await (r.error as { context?: Response }).context?.json?.().catch(() => null);
  throw new Error((cuerpo as { error?: string } | null)?.error ?? 'No se pudo traer el original. Probá de nuevo más tarde.');
}
