/**
 * Lo que controla cada función del servidor antes de trabajar: que la sesión
 * haya pasado la verificación en dos pasos y que la cuenta no haya llegado a un
 * tope de IA. Las funciones usan la clave de servicio, así que las políticas de
 * la base no las frenan: lo tienen que preguntar ellas.
 */

type Respuesta = { data: unknown; error: { code?: string; message: string } | null };
/** Lo que se usa del cliente de Supabase, para poder probarlo sin conexión. */
export type Base = { rpc: (nombre: string, datos?: Record<string, unknown>) => PromiseLike<Respuesta> };

/** La base todavía no tiene la migración: la función sigue como antes. */
const NO_EXISTE = 'PGRST202';

/** Nivel de la sesión («aal1» o «aal2»). El token ya lo comprobó auth.getUser. */
export function nivelDeSesion(token: string): string {
  try {
    const parte = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const datos = JSON.parse(atob(parte.padEnd(Math.ceil(parte.length / 4) * 4, '='))) as { aal?: unknown };
    return typeof datos.aal === 'string' ? datos.aal : '';
  } catch {
    return '';
  }
}

export const FALTA_DOS_PASOS = 'Falta la verificación en dos pasos. Cerrá sesión y volvé a ingresar.';

/** Mensaje si la sesión todavía tiene que poner el código, o null si puede seguir. */
export async function faltaDosPasos(admin: Base, token: string, usuario: { factors?: { status: string }[] | null }): Promise<string | null> {
  if (nivelDeSesion(token) === 'aal2') return null;
  if (usuario.factors?.some((f) => f.status === 'verified')) return FALTA_DOS_PASOS;
  const { data, error } = await admin.rpc('dos_pasos_obligatorio');
  if (error) return error.code === NO_EXISTE ? null : 'No se pudo comprobar tu sesión. Probá de nuevo.';
  return data === true ? FALTA_DOS_PASOS : null;
}

export type PedidoIA = {
  accion: string;
  /** Null en los pasos que no descuentan del cupo del mes; igual cuentan para el tope del caso. */
  grupo: 'analisis' | 'cedula' | 'audio' | null;
  consultaId?: unknown;
  problemaId?: unknown;
};

const uuid = (v: unknown) => (typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) ? v : null);

/** Anota el pedido y devuelve null, o el mensaje para el abogado si llegó a un tope del mes o del caso. */
export async function pedirIA(admin: Base, userId: string, p: PedidoIA): Promise<string | null> {
  const { data, error } = await admin.rpc('pedir_ia', {
    p_user_id: userId,
    p_accion: p.accion,
    p_grupo: p.grupo,
    p_consulta_id: uuid(p.consultaId),
    p_problema_id: uuid(p.problemaId),
  });
  if (error) {
    if (error.code === NO_EXISTE) return null;
    console.error('pedir_ia', error.message);
    return 'No se pudo comprobar tu cupo de IA. Probá de nuevo.';
  }
  return typeof data === 'string' && data ? data : null;
}
