// Novedades de la Biblioteca: leyes y fallos nuevos que encuentra la función
// del servidor buscar-novedades en los sitios oficiales. La app las muestra y
// le pide al servidor que las agregue o las descarte.

import { FunctionsHttpError } from '@supabase/supabase-js';

import type { Estado, FuenteRevisada, Novedad } from './novedadesTextos';
import { supabase } from './supabase';

const COLUMNAS = 'id, clase, titulo, detalle, fecha, url, norma_id, estado, resultado';

async function porEstado(estados: Estado[], limite: number): Promise<{ filas: Novedad[]; total: number }> {
  const r = await supabase
    .from('novedades')
    .select(COLUMNAS, { count: 'exact' })
    .in('estado', estados)
    .order(estados.includes('nueva') ? 'fecha' : 'revisada_el', { ascending: false, nullsFirst: true })
    .order('id', { ascending: false })
    .limit(limite);
  if (r.error) throw new Error(r.error.message);
  return { filas: r.data as Novedad[], total: r.count ?? r.data.length };
}

async function listarFuentes(): Promise<FuenteRevisada[]> {
  const r = await supabase.from('novedades_fuentes').select('fuente, revisada_el, resultado, error');
  if (r.error) throw new Error(r.error.message);
  return r.data as FuenteRevisada[];
}

/** Todo lo de la pantalla Novedades. */
export async function cargarNovedades() {
  const [nuevas, porCargar, resueltas, fuentes] = await Promise.all([
    porEstado(['nueva'], 500),
    porEstado(['por_cargar'], 200),
    porEstado(['agregada', 'descartada'], 20),
    listarFuentes(),
  ]);
  return { nuevas: nuevas.filas, totalNuevas: nuevas.total, porCargar: porCargar.filas, resueltas: resueltas.filas, fuentes };
}

/** Para la tarjeta del panel de administración: cuántas hay y cuándo se buscó. */
export async function estadoNovedades(): Promise<{ nuevas: number; fuentes: FuenteRevisada[] }> {
  const [r, fuentes] = await Promise.all([
    supabase.from('novedades').select('id', { count: 'exact', head: true }).eq('estado', 'nueva'),
    listarFuentes(),
  ]);
  if (r.error) throw new Error(r.error.message);
  return { nuevas: r.count ?? 0, fuentes };
}

async function llamar<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('buscar-novedades', { body });
  if (!error) return data as T;
  if (error instanceof FunctionsHttpError) {
    const cuerpo = await error.context.json().catch(() => null);
    if (cuerpo?.error) throw new Error(cuerpo.error);
  }
  throw new Error('No se pudo comunicar con el servidor. Revisá la conexión y probá de nuevo.');
}

/** Revisa una fuente entera, página por página. Devuelve cuántas novedades trajo. */
export async function revisarFuente(fuente: string): Promise<number> {
  let nuevas = 0;
  let sigue: number | null = 1;
  while (sigue) {
    const r: { nuevas: number; sigue: number | null } = await llamar({ accion: 'revisar', fuente, sigue });
    nuevas += r.nuevas;
    sigue = r.sigue;
  }
  return nuevas;
}

export async function resolverNovedades(accion: 'agregar' | 'descartar' | 'volver' | 'cargada', ids: number[]): Promise<void> {
  for (let i = 0; i < ids.length; i += 200) await llamar({ accion, ids: ids.slice(i, i + 200) });
}

export async function anotarRevisionAMano(fuente: string): Promise<void> {
  await llamar({ accion: 'revisada_a_mano', fuente });
}
