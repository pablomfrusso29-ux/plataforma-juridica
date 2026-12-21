// Índice propio de fallos de Tierra del Fuego (tabla fallos_tdf).

import { supabase } from './supabase';

export type FalloTdf = {
  id: number;
  url: string;
  tribunal: string | null;
  fecha: string | null;
  caratula: string | null;
  numero: string | null;
  tipo_resolucion: string | null;
  materia: string | null;
  sumario: string | null;
  voz_ids: number[];
};

const COLUMNAS = 'id, url, tribunal, fecha, caratula, numero, tipo_resolucion, materia, sumario, voz_ids';

/** Busca por palabras (en carátula, tribunal, materia y sumario) y/o por voz. */
export async function buscarFallos(args: { texto?: string; vozId?: number | null; limite?: number }): Promise<FalloTdf[]> {
  let q = supabase.from('fallos_tdf').select(COLUMNAS);
  const texto = (args.texto ?? '').trim();
  if (texto) q = q.textSearch('busqueda', texto, { type: 'websearch', config: 'spanish' });
  if (args.vozId) q = q.contains('voz_ids', [args.vozId]);
  const r = await q.order('fecha', { ascending: false, nullsFirst: false }).limit(args.limite ?? 50);
  if (r.error) throw new Error(r.error.message);
  return (r.data ?? []) as FalloTdf[];
}

export async function cantidadDeFallos(): Promise<number> {
  const r = await supabase.from('fallos_tdf').select('id', { count: 'exact', head: true });
  return r.error ? 0 : (r.count ?? 0);
}
