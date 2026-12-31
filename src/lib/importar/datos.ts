// Lo que la importación lee y escribe en la base.
import { todas } from '../datos';
import { supabase } from '../supabase';
import type { CausaParaCargar, ClienteParaCargar, YaCargado } from './causas';

export type Importacion = { id: string; archivo: string; clientes: number; casos: number; created_at: string; deshecha_el: string | null; quedaron: number | null };

/** Para no repetir clientes ni expedientes. */
export async function yaCargado(): Promise<YaCargado> {
  const [clientes, expedientes, casos] = await Promise.all([
    todas<YaCargado['clientes'][number]>((a, b) => supabase.from('clientes').select('id, nombre, documento, telefono, email').order('id').range(a, b)),
    todas<YaCargado['expedientes'][number]>((a, b) => supabase.from('expedientes').select('id, numero, caratula, jurisdiccion').order('id').range(a, b)),
    todas<YaCargado['casos'][number]>((a, b) => supabase.from('casos').select('cliente_id, titulo').order('id').range(a, b)),
  ]);
  return { clientes, expedientes, casos };
}

/** Las últimas importaciones; nulo si la base todavía no tiene la migración. */
export async function listarImportaciones(): Promise<Importacion[] | null> {
  const r = await supabase.from('importaciones').select('id, archivo, clientes, casos, created_at, deshecha_el, quedaron').order('created_at', { ascending: false }).limit(10);
  if (r.error?.code === 'PGRST205' || r.error?.code === '42P01') return null;
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

/** Todo o nada. Con el mismo `id`, un segundo pedido no vuelve a cargar. */
export async function importarCausas(id: string, archivo: string, d: { clientes: ClienteParaCargar[]; causas: CausaParaCargar[] }): Promise<void> {
  const r = await supabase.rpc('importar_causas', { p_id: id, p_archivo: archivo.slice(0, 200), p_clientes: d.clientes, p_causas: d.causas });
  if (r.error) throw new Error(r.error.message);
}

/** Devuelve cuántos casos quedaron porque ya se habían trabajado. */
export async function deshacerImportacion(id: string): Promise<number> {
  const r = await supabase.rpc('deshacer_importacion', { p_id: id });
  if (r.error) throw new Error(r.error.message);
  return r.data as number;
}
