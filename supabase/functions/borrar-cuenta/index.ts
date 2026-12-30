// Función del servidor: el abogado da de baja su cuenta y se borra todo lo que
// cargó. No se puede deshacer.
//
//   { accion: 'borrar', clave_cuenta }
//
// Pide la contraseña otra vez: una sesión abierta en una computadora ajena no
// alcanza. El orden es estudio, archivos y al final la cuenta, que arrastra las
// tablas. Si algo falla antes del final, la cuenta sigue y se puede repetir.
// El administrador no se puede borrar solo: la app quedaría sin nadie a cargo.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { faltaDosPasos } from '../_shared/acceso.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const ARCHIVOS_POR_PEDIDO = 500;
/** Lo que devuelve la base por página. */
const FILAS = 1000;

function responder(estado: number, cuerpo: Record<string, unknown>) {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

/** Lee una clave de Supabase: el formato nuevo (JSON con nombre) o el anterior. */
function clave(nuevas: string, vieja: string): string {
  try {
    const k = JSON.parse(Deno.env.get(nuevas) ?? '{}') as Record<string, string>;
    const elegida = k.default ?? Object.values(k)[0];
    if (elegida) return elegida;
  } catch {
    // formato inesperado: probar la clave anterior
  }
  const v = Deno.env.get(vieja);
  if (!v) throw new Error('Falta la clave de Supabase.');
  return v;
}

const DIRECCION = Deno.env.get('SUPABASE_URL')!;
const SIN_SESION = { auth: { persistSession: false, autoRefreshToken: false } };

/** Mensaje si la contraseña no es la de la cuenta, o null. */
async function claveIncorrecta(correo: string, contrasena: string): Promise<string | null> {
  const cliente = createClient(DIRECCION, clave('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'), SIN_SESION);
  const { error } = await cliente.auth.signInWithPassword({ email: correo, password: contrasena });
  if (!error) return null;
  if (error.status === 429) return 'Hubo demasiados intentos. Esperá unos minutos y probá de nuevo.';
  if (error.code === 'invalid_credentials') return 'Esa no es la contraseña de tu cuenta.';
  return 'No se pudo comprobar la contraseña. Probá de nuevo.';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });
  try {
    const admin = createClient(DIRECCION, clave('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), SIN_SESION);
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!token) return responder(401, { error: 'Falta la sesión.' });
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return responder(401, { error: 'La sesión no es válida. Volvé a ingresar.' });
    const usuario = data.user;
    const falta = await faltaDosPasos(admin, token, usuario);
    if (falta) return responder(403, { error: falta });
    if (usuario.app_metadata?.administrador === true) {
      return responder(403, { error: 'La cuenta de administración no se puede borrar desde la app.' });
    }

    const cuerpo = (await req.json().catch(() => ({}))) as { accion?: unknown; clave_cuenta?: unknown };
    if (cuerpo.accion !== 'borrar') return responder(400, { error: 'No se entiende el pedido.' });
    if (typeof cuerpo.clave_cuenta !== 'string' || !cuerpo.clave_cuenta) return responder(400, { error: 'Escribí la contraseña de tu cuenta.' });
    if (!usuario.email) return responder(400, { error: 'La cuenta no tiene correo. Escribinos para darla de baja.' });
    const incorrecta = await claveIncorrecta(usuario.email, cuerpo.clave_cuenta);
    if (incorrecta) return responder(400, { error: incorrecta });

    // Primero toda la lista y después borrar: si no, las páginas se corren.
    const archivos: { deposito: string; ruta: string }[] = [];
    for (let desde = 0; ; desde += FILAS) {
      const r = await admin
        .rpc('preparar_baja', { p_user_id: usuario.id })
        .order('deposito')
        .order('ruta')
        .range(desde, desde + FILAS - 1);
      if (r.error) throw new Error(`preparar_baja: ${r.error.message}`);
      archivos.push(...(r.data as typeof archivos));
      if (r.data.length < FILAS) break;
    }
    for (const deposito of new Set(archivos.map((a) => a.deposito))) {
      const rutas = archivos.filter((a) => a.deposito === deposito).map((a) => a.ruta);
      for (let i = 0; i < rutas.length; i += ARCHIVOS_POR_PEDIDO) {
        const r = await admin.storage.from(deposito).remove(rutas.slice(i, i + ARCHIVOS_POR_PEDIDO));
        if (r.error) throw new Error(`archivos de ${deposito}: ${r.error.message}`);
      }
    }

    const baja = await admin.auth.admin.deleteUser(usuario.id);
    if (baja.error) throw new Error(`cuenta: ${baja.error.message}`);
    return responder(200, { borrada: true });
  } catch (e) {
    console.error('borrar-cuenta', e instanceof Error ? e.message : String(e));
    return responder(500, { error: 'No se pudo terminar la baja. Tu cuenta sigue abierta: probá de nuevo en unos minutos.' });
  }
});
