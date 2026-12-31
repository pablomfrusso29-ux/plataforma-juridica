// Lo que la importación lee y escribe en la base.
import { todas } from '../datos';
import { supabase } from '../supabase';
import type { ParaCargar, YaTodo } from './libro';

export type Importacion = { id: string; archivo: string; clientes: number; casos: number; movimientos: number; vencimientos: number; enlaces: unknown[]; created_at: string; deshecha_el: string | null; quedaron: number | null };

/** Para no repetir clientes, expedientes ni movimientos. */
export async function yaCargado(): Promise<YaTodo> {
  type Exp = YaTodo['causas'][number] & { enlace_kayen: string | null; enlace_portal: string | null };
  const [clientes, expedientes, casos, movimientos, vencimientos] = await Promise.all([
    todas<YaTodo['clientes'][number]>((a, b) => supabase.from('clientes').select('id, nombre, documento, telefono, email').order('id').range(a, b)),
    todas<Exp>((a, b) => supabase.from('expedientes').select('id, numero, caratula, jurisdiccion, estado, enlace_kayen, enlace_portal').order('id').range(a, b)),
    todas<YaTodo['casos'][number]>((a, b) => supabase.from('casos').select('cliente_id, titulo').order('id').range(a, b)),
    todas<YaTodo['movimientos'][number]>((a, b) => supabase.from('movimientos').select('id, expediente_id, fecha, titulo, descripcion').order('id').range(a, b)),
    todas<YaTodo['vencimientos'][number]>((a, b) => supabase.from('vencimientos').select('expediente_id, fecha, titulo').not('expediente_id', 'is', null).order('id').range(a, b)),
  ]);
  return { clientes, expedientes, casos, movimientos, vencimientos, causas: expedientes.map((e) => ({ ...e, enlace: e.enlace_kayen ?? e.enlace_portal })) };
}

/** Las últimas importaciones; nulo si la base todavía no tiene la migración del historial. */
export async function listarImportaciones(): Promise<Importacion[] | null> {
  const r = await supabase
    .from('importaciones')
    .select('id, archivo, clientes, casos, movimientos, vencimientos, enlaces, created_at, deshecha_el, quedaron')
    .order('created_at', { ascending: false })
    .limit(10);
  if (r.error && ['PGRST205', '42P01', '42703'].includes(r.error.code)) return null;
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

/** Todo o nada. Con el mismo `id`, un segundo pedido no vuelve a cargar. */
export async function importarPlanilla(id: string, archivo: string, d: ParaCargar): Promise<void> {
  const r = await supabase.rpc('importar_planilla', {
    p_id: id,
    p_archivo: archivo.slice(0, 200),
    p_clientes: d.clientes,
    p_causas: d.causas,
    p_movimientos: d.movimientos,
    p_enlaces: d.enlaces,
  });
  if (r.error) throw new Error(r.error.message);
}

/** Devuelve cuánto quedó porque ya se había trabajado. */
export async function deshacerImportacion(id: string): Promise<number> {
  const r = await supabase.rpc('deshacer_importacion', { p_id: id });
  if (r.error) throw new Error(r.error.message);
  return r.data as number;
}
