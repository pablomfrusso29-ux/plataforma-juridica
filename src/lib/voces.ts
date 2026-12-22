// Voces del tesauro (tabla voces) y voces de cada fuente (tabla fuente_voces).
// Las voces de una fuente son las validadas; mientras no tenga ninguna, se
// muestran las sugeridas marcadas como sin revisar.

import { useEffect, useState } from 'react';

import { supabase } from './supabase';
import { agruparVoces, type TipoFuenteVoz, type Voz, type VozDeFuente } from './voces-logica';

export * from './voces-logica';

const COLUMNAS_VOZ = 'id, codigo, nombre, materia, nota_alcance, sinonimos, relacionadas, padre_id';

let cache: Promise<Voz[]> | null = null;

/** Las voces activas del tesauro. Se piden una vez por sesión de la app. */
export function cargarVoces(): Promise<Voz[]> {
  if (!cache) {
    cache = (async () => {
      const r = await supabase.from('voces').select(COLUMNAS_VOZ).eq('activa', true).order('nombre').range(0, 1999);
      if (r.error) throw new Error(r.error.message);
      return r.data as Voz[];
    })();
    cache.catch(() => {
      cache = null;
    });
  }
  return cache;
}

/** Voces del tesauro para usar en pantallas; lista vacía mientras cargan. */
export function useVoces() {
  const [voces, setVoces] = useState<Voz[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let vigente = true;
    cargarVoces()
      .then((v) => vigente && setVoces(v))
      .catch((e: Error) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, []);
  return { voces, error };
}

type FilaFuenteVoz = { fuente_id: string; voz_id: number; estado: 'sugerida' | 'validada'; voces: { nombre: string } | null };

/**
 * Voces de varias fuentes de un tipo (solo las del tesauro activo): las validadas, o las sugeridas si la
 * fuente todavía no tiene ninguna validada. Sin ids, trae las de todas las
 * fuentes de ese tipo (por páginas, el servidor devuelve hasta 1000 filas).
 */
export async function vocesDeFuentes(tipo: TipoFuenteVoz, ids?: string[]): Promise<Map<string, VozDeFuente[]>> {
  const filas: FilaFuenteVoz[] = [];
  const pagina = 1000;
  for (let desde = 0; ; desde += pagina) {
    let consulta = supabase
      .from('fuente_voces')
      .select('fuente_id, voz_id, estado, voces!inner(nombre)')
      .eq('fuente_tipo', tipo)
      .eq('voces.activa', true)
      .in('estado', ['validada', 'sugerida']);
    if (ids) consulta = consulta.in('fuente_id', ids);
    const r = await consulta.order('id').range(desde, desde + pagina - 1);
    if (r.error) throw new Error(r.error.message);
    const lote = r.data as unknown as FilaFuenteVoz[];
    filas.push(...lote);
    if (lote.length < pagina) break;
  }
  return agruparVoces(filas.map((f) => ({ fuente_id: f.fuente_id, voz_id: f.voz_id, estado: f.estado, nombre: f.voces?.nombre ?? null })));
}

/** Voces de una sola fuente. */
export async function vocesDeFuente(tipo: TipoFuenteVoz, id: string): Promise<VozDeFuente[]> {
  return (await vocesDeFuentes(tipo, [id])).get(id) ?? [];
}

export async function obtenerVoz(id: number): Promise<Voz | null> {
  const r = await supabase.from('voces').select(COLUMNAS_VOZ).eq('id', id).maybeSingle();
  if (r.error) throw new Error(r.error.message);
  return r.data as Voz | null;
}

/** Cuántas fuentes tiene cada voz (validadas o sugeridas). */
export async function cantidadPorVoz(): Promise<Map<number, number>> {
  const m = new Map<number, number>();
  const pagina = 1000;
  for (let desde = 0; ; desde += pagina) {
    const r = await supabase
      .from('fuente_voces')
      .select('voz_id')
      .in('estado', ['validada', 'sugerida'])
      .order('id')
      .range(desde, desde + pagina - 1);
    if (r.error) throw new Error(r.error.message);
    const lote = r.data as { voz_id: number }[];
    for (const f of lote) m.set(f.voz_id, (m.get(f.voz_id) ?? 0) + 1);
    if (lote.length < pagina) break;
  }
  return m;
}
