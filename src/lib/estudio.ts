// Estudio con varios abogados: miembros, invitaciones por código y roles.
// Todo cambio de miembros pasa por funciones de la base (ver
// supabase/migrations/20261228000000_estudios.sql); la app solo las llama.

import { supabase } from './supabase';

export type RolEstudio = 'titular' | 'abogado' | 'secretaria';

export const NOMBRE_ROL: Record<RolEstudio, string> = {
  titular: 'Titular',
  abogado: 'Abogado o abogada',
  secretaria: 'Secretaría',
};

export type Miembro = { user_id: string; rol: RolEstudio; alta: string; nombre: string | null; matricula: string | null };

export type Invitacion = { id: string; codigo: string; rol: RolEstudio; vence: string; usada_el: string | null };

export type MiEstudio = {
  id: string;
  nombre: string;
  miRol: RolEstudio;
  miembros: Miembro[];
  /** Solo las ve el titular. */
  invitaciones: Invitacion[];
};

function error(e: { message: string } | null) {
  if (e) throw new Error(e.message);
}

/** El estudio del usuario, o null si trabaja solo. */
export async function obtenerMiEstudio(userId: string): Promise<MiEstudio | null> {
  const yo = await supabase.from('estudio_miembros').select('estudio_id, rol').eq('user_id', userId).maybeSingle();
  error(yo.error);
  if (!yo.data) return null;
  const estudioId = yo.data.estudio_id as string;
  const [est, mie, inv] = await Promise.all([
    supabase.from('estudios').select('id, nombre').eq('id', estudioId).single(),
    supabase.from('estudio_miembros').select('user_id, rol, alta').eq('estudio_id', estudioId).order('alta'),
    supabase
      .from('estudio_invitaciones')
      .select('id, codigo, rol, vence, usada_el')
      .eq('estudio_id', estudioId)
      .is('usada_por', null)
      .gt('vence', new Date().toISOString())
      .order('created_at', { ascending: false }),
  ]);
  error(est.error);
  error(mie.error);
  error(inv.error);
  const filas = (mie.data ?? []) as { user_id: string; rol: RolEstudio; alta: string }[];
  const perfiles = await supabase
    .from('perfiles')
    .select('id, nombre, matricula')
    .in(
      'id',
      filas.map((m) => m.user_id),
    );
  error(perfiles.error);
  const porId = new Map((perfiles.data ?? []).map((p) => [p.id as string, p as { nombre: string | null; matricula: string | null }]));
  return {
    id: est.data!.id,
    nombre: est.data!.nombre,
    miRol: yo.data.rol as RolEstudio,
    miembros: filas.map((m) => ({ ...m, nombre: porId.get(m.user_id)?.nombre ?? null, matricula: porId.get(m.user_id)?.matricula ?? null })),
    invitaciones: (inv.data ?? []) as Invitacion[],
  };
}

export async function crearEstudio(nombre: string) {
  const r = await supabase.rpc('crear_estudio', { p_nombre: nombre });
  error(r.error);
}

/** Devuelve el código para compartir con el colega. */
export async function crearInvitacion(rol: Exclude<RolEstudio, 'titular'>): Promise<string> {
  const r = await supabase.rpc('crear_invitacion', { p_rol: rol });
  error(r.error);
  return r.data as string;
}

export async function unirseAlEstudio(codigo: string) {
  const r = await supabase.rpc('unirse_al_estudio', { p_codigo: codigo });
  error(r.error);
}

export async function quitarDelEstudio(userId: string) {
  const r = await supabase.rpc('quitar_del_estudio', { p_user_id: userId });
  error(r.error);
}

export async function cambiarRol(userId: string, rol: Exclude<RolEstudio, 'titular'>) {
  const r = await supabase.rpc('cambiar_rol_en_estudio', { p_user_id: userId, p_rol: rol });
  error(r.error);
}

export async function salirDelEstudio() {
  const r = await supabase.rpc('salir_del_estudio');
  error(r.error);
}

export async function renombrarEstudio(id: string, nombre: string) {
  const r = await supabase.from('estudios').update({ nombre: nombre.trim() }).eq('id', id);
  error(r.error);
}

/** Texto para mandar por WhatsApp o correo con el código. */
export function mensajeDeInvitacion(estudio: string, codigo: string) {
  return `Te invito a sumarte al estudio «${estudio}» en la plataforma jurídica. Entrá a Cuenta → Estudio → «Tengo un código» y escribí: ${codigo} (vence en 7 días).`;
}
