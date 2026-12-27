import { useAuth } from './auth';
import { useEsEditor } from './editor';
import { diasEntre, fechaDeInstante, hoyISO } from './fechas';
import { supabase } from './supabase';

/**
 * El usuario es administrador ("administrador": true en app_metadata, que solo
 * pone el servidor). Sirve para mostrar u ocultar; lo que protege los datos es
 * el control de la base y de la función `respaldar`.
 */
export function useEsAdministrador(): boolean {
  const { sesion } = useAuth();
  return sesion?.user.app_metadata?.administrador === true;
}

/** Quién ve el panel. Cada tarjeta puede pedir un permiso más estricto. */
export function useVePanel(): boolean {
  const administrador = useEsAdministrador();
  const editor = useEsEditor();
  return administrador || editor;
}

export type RespaldoHecho = {
  terminado_at: string;
  bytes: number | null;
  archivos: number | null;
  faltantes: number;
  comprobado: boolean;
};

/** El último respaldo que se guardó y se pudo volver a abrir. */
export async function ultimoRespaldo(): Promise<RespaldoHecho | null> {
  const { data, error } = await supabase
    .from('respaldos')
    .select('terminado_at, bytes, archivos, faltantes, comprobado')
    .not('terminado_at', 'is', null)
    .eq('comprobado', true)
    .order('terminado_at', { ascending: false })
    .limit(1);
  if (error) throw new Error(error.message);
  return ((data ?? []) as RespaldoHecho[])[0] ?? null;
}

/** Cada cuánto conviene hacer uno. Es un criterio de la app. */
export const DIAS_ENTRE_RESPALDOS = 7;

export function estadoDelRespaldo(terminado: string | null, hoy = hoyISO()): { texto: string; tono: 'ok' | 'urgente' } {
  if (!terminado) return { texto: 'Todavía no hiciste ninguno', tono: 'urgente' };
  const dias = diasEntre(fechaDeInstante(terminado), hoy);
  const cuando = dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
  return dias > DIAS_ENTRE_RESPALDOS
    ? { texto: `Último respaldo: ${cuando}. Conviene hacer otro`, tono: 'urgente' }
    : { texto: `Último respaldo: ${cuando}`, tono: 'ok' };
}

/** 186000000 → «186 MB» */
export function tamano(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toLocaleString('es-AR', { maximumFractionDigits: 1 })} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}
