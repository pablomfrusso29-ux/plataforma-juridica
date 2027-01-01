// Anota las fallas de la app para el panel de administración. Nunca molesta a
// quien la está usando: si no se puede anotar, no pasa nada.
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { esAjeno, esFalla, limpiar, limpiarPila, pedidoDe, type ParaAnotar } from './fallasTextos';

type Mandar = (datos: Record<string, string | null>) => PromiseLike<unknown>;
let mandar: Mandar | null = null;
/** La pantalla en la que está, sin identificadores: «casos/[id]». */
let lugarActual = 'sin dato';

export function ponerLugar(segmentos: string[]) {
  lugarActual = segmentos.filter((s) => !s.startsWith('(')).join('/') || 'inicio';
}

/** La misma falla, una vez por minuto: si algo se repite solo, no llena el registro. */
const ultimas = new Map<string, number>();

export function anotarFalla(f: ParaAnotar) {
  if (!mandar) return;
  const clave = `${f.tipo}|${f.lugar}|${f.codigo ?? ''}|${f.detalle ?? ''}`;
  const ahora = Date.now();
  if (ahora - (ultimas.get(clave) ?? 0) < 60_000) return;
  ultimas.set(clave, ahora);
  mandar({
    p_tipo: f.tipo,
    p_lugar: f.lugar,
    p_codigo: f.codigo ?? null,
    p_detalle: f.detalle ? limpiar(f.detalle) : null,
    p_pila: f.pila ?? null,
    p_version: Constants.expoConfig?.version ?? null,
    p_plataforma: Platform.OS,
  }).then(
    () => {},
    () => {},
  );
}

/** Un error de la app: una pantalla que no abrió o algo que nadie atajó. */
export function anotarError(tipo: 'pantalla' | 'app', error: unknown) {
  const e = error instanceof Error ? error : new Error(String(error));
  if (esAjeno(`${e.name} ${e.message}`, e.stack)) return;
  anotarFalla({ tipo, lugar: lugarActual, codigo: e.name, detalle: e.message, pila: limpiarPila(e.stack) });
}

async function revisar(url: string, r: Response) {
  const pedido = pedidoDe(url);
  if (!pedido || pedido.lugar === 'rpc/anotar_falla' || r.status < 400 || r.status === 401) return;
  const cuerpo = (await r.json().catch(() => null)) as { code?: unknown; error?: unknown } | null;
  const codigo = typeof cuerpo?.code === 'string' ? cuerpo.code : undefined;
  if (!esFalla(pedido.clase, r.status, codigo)) return;
  // De la base no se guarda el mensaje, que puede traer datos; el de las funciones lo escribimos nosotros.
  const detalle = pedido.clase === 'funcion' && typeof cuerpo?.error === 'string' ? cuerpo.error : undefined;
  anotarFalla({ tipo: 'servidor', lugar: pedido.lugar, codigo: codigo && codigo !== 'NOT_FOUND' ? `${r.status} ${codigo}` : String(r.status), detalle });
}

/** Con menos, lo más probable es que se haya cortado la conexión de quien la usa. */
const TARDO = 20_000;

/** El `fetch` de Supabase, que además anota lo que sale mal. */
export const fetchQueAnota: typeof fetch = async (pedido, opciones) => {
  const url = typeof pedido === 'string' ? pedido : pedido instanceof URL ? pedido.href : pedido.url;
  const inicio = Date.now();
  try {
    const r = await fetch(pedido, opciones);
    if (r.status >= 400) void revisar(url, r.clone()).catch(() => {});
    return r;
  } catch (e) {
    const p = pedidoDe(url);
    if (p?.clase === 'funcion' && !opciones?.signal?.aborted && Date.now() - inicio > TARDO) {
      anotarFalla({ tipo: 'servidor', lugar: p.lugar, codigo: 'sin respuesta' });
    }
    throw e;
  }
};

/** Se llama una vez, al armar la conexión con Supabase. */
export function empezarAAnotar(como: Mandar) {
  const yaEstaba = mandar !== null;
  mandar = como;
  if (yaEstaba) return;
  if (Platform.OS === 'web') {
    // Al armar las páginas en el servidor no hay ventana.
    if (typeof window === 'undefined' || !window.addEventListener) return;
    window.addEventListener('error', (e) => e.error && anotarError('app', e.error));
    window.addEventListener('unhandledrejection', (e) => anotarError('app', e.reason));
    return;
  }
  const global = globalThis as { ErrorUtils?: { getGlobalHandler: () => (e: Error, fatal?: boolean) => void; setGlobalHandler: (f: (e: Error, fatal?: boolean) => void) => void } };
  const anterior = global.ErrorUtils?.getGlobalHandler();
  global.ErrorUtils?.setGlobalHandler((e, fatal) => {
    anotarError('app', e);
    anterior?.(e, fatal);
  });
}
