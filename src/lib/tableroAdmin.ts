// Los datos del tablero de administración. Todo sale de la base, que controla
// que quien pide sea el administrador.
import type { UsoDeCuenta, UsoDelMes } from './costoIA';
import { FUNCIONES, type Falla } from './fallasTextos';
import { supabase } from './supabase';

export type Resumen = {
  cuentas: { total: number; nuevas: number; activas: number };
  planes: Record<string, number>;
  fallas: { abiertas: number; hoy: number };
  uso: UsoDelMes[];
  uso_por_cuenta: UsoDeCuenta[];
  contenido: {
    normas: number;
    articulos: number;
    fallos: number;
    voces_sin_confirmar: number;
    voces_confirmadas: number;
    novedades_por_cargar: number;
    indices_hasta: string | null;
  };
  sistema: {
    base_bytes: number;
    archivos: number;
    archivos_bytes: number;
    ultima_ia: string | null;
    ultimo_audio: string | null;
    dos_pasos_obligatorio: boolean;
  };
};

/** Lo que dice la base cuando todavía no tiene la migración del tablero. */
const SIN_TABLERO = ['PGRST202', 'PGRST205', '42P01', '42883'];
export const FALTA_LA_BASE = 'El tablero todavía no está activado en la base.';

function revisar(error: { code?: string; message: string } | null) {
  if (error) throw new Error(SIN_TABLERO.includes(error.code ?? '') ? FALTA_LA_BASE : error.message);
}

export async function cargarResumen(): Promise<Resumen> {
  const { data, error } = await supabase.rpc('resumen_administracion');
  revisar(error);
  return data as Resumen;
}

const COLUMNAS = 'id, tipo, lugar, codigo, detalle, pila, version, plataforma, veces, cuentas, primera_vez, ultima_vez, resuelta_el, volvio';

export async function cargarFallas(): Promise<{ abiertas: Falla[]; resueltas: Falla[] }> {
  const [a, r] = await Promise.all([
    supabase.from('fallas').select(COLUMNAS).is('resuelta_el', null).order('ultima_vez', { ascending: false }).limit(200),
    supabase.from('fallas').select(COLUMNAS).not('resuelta_el', 'is', null).order('resuelta_el', { ascending: false }).limit(30),
  ]);
  revisar(a.error ?? r.error);
  return { abiertas: a.data as Falla[], resueltas: r.data as Falla[] };
}

export async function resolverFalla(id: number, resuelta: boolean): Promise<void> {
  const { error } = await supabase.rpc('resolver_falla', { p_id: id, p_resuelta: resuelta });
  revisar(error);
}

// --- ¿Anda todo? -----------------------------------------------------------------

export type Servicio = { nombre: string; anda: boolean };

const ESPERA = 10_000;

async function responde(url: string, opciones: RequestInit): Promise<boolean> {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), ESPERA);
  try {
    // El `fetch` común: una comprobación que falla no se anota como falla de la app.
    return (await fetch(url, { ...opciones, signal: corte.signal })).ok;
  } catch {
    return false;
  } finally {
    clearTimeout(reloj);
  }
}

/** Pregunta a cada función del servidor si está, sin hacerla trabajar ni gastar IA. */
export async function comprobarServicios(): Promise<Servicio[]> {
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const apikey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
  return Promise.all([
    responde(`${base}/auth/v1/health`, { headers: { apikey } }).then((anda) => ({ nombre: 'Ingreso a la cuenta', anda })),
    ...Object.entries(FUNCIONES).map(([f, nombre]) => responde(`${base}/functions/v1/${f}`, { method: 'OPTIONS' }).then((anda) => ({ nombre, anda }))),
  ]);
}
