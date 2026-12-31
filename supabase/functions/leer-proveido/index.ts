// Función del servidor: lee un proveído que el abogado pegó del portal o de un correo.
//
//   { expediente_id, texto, reglas?: [{ id, fuero, titulo, desde, norma? }] }
//     Devuelve { lectura } con el movimiento y el próximo paso propuestos. No
//     escribe nada en el expediente: lo guarda la app cuando el abogado confirma.
//
// El expediente tiene que ser de quien llama o de su estudio. El texto no se
// guarda. Usa el cupo de cédulas. Las reglas, en _shared/proveido.ts.
// Secretos: ANTHROPIC_API_KEY.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { faltaDosPasos, pedirIA } from '../_shared/acceso.ts';
import { leerReglas, listaDeReglas } from '../_shared/plazos-leidos.ts';
import {
  ESQUEMA_PROVEIDO,
  INSTRUCCIONES_PROVEIDO,
  MAX_TEXTO_PROVEIDO,
  MIN_TEXTO_PROVEIDO,
  pedidoDelProveido,
  type ExpedienteDelProveido,
} from '../_shared/proveido.ts';

/** El mismo que lee las cédulas. */
const MODELO = 'claude-opus-5-5';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const responder = (estado: number, cuerpo: Record<string, unknown>) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Clave de servicio: la nueva (SUPABASE_SECRET_KEYS) o la anterior (SUPABASE_SERVICE_ROLE_KEY). */
function claveServicio(): string {
  try {
    const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
    const nueva = k.default ?? Object.values(k)[0];
    if (nueva) return nueva;
  } catch {
    // formato inesperado: probar la clave anterior
  }
  const vieja = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!vieja) throw new Error('Falta la clave de servicio de Supabase.');
  return vieja;
}

const esUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);

/** Quien llama y los de su estudio. Si no se puede saber, solo quien llama. */
async function colegasDe(admin: SupabaseClient, userId: string): Promise<string[]> {
  const { data, error } = await admin.rpc('colegas_de', { p_user_id: userId });
  if (error || !Array.isArray(data)) return [userId];
  return [userId, ...data.map((x: unknown) => (typeof x === 'string' ? x : (x as Record<string, string>).colegas_de)).filter(Boolean)];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, claveServicio(), { auth: { persistSession: false, autoRefreshToken: false } });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return responder(401, { error: 'Falta la sesión.' });
  const { data: usuario, error: errorUsuario } = await admin.auth.getUser(token);
  if (errorUsuario || !usuario.user) return responder(401, { error: 'La sesión no es válida. Volvé a ingresar.' });
  const userId = usuario.user.id;
  const falta = await faltaDosPasos(admin, token, usuario.user);
  if (falta) return responder(403, { error: falta });

  const cuerpo = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const texto = typeof cuerpo.texto === 'string' ? cuerpo.texto.trim() : '';
  if (!esUuid(cuerpo.expediente_id)) return responder(400, { error: 'Elegí en qué expediente va.' });
  if (texto.length < MIN_TEXTO_PROVEIDO) return responder(400, { error: 'Pegá el texto completo del proveído.' });
  if (texto.length > MAX_TEXTO_PROVEIDO) return responder(413, { error: 'El texto es muy largo. Pegá solo el proveído.' });

  const { data: exp, error: errorExp } = await admin
    .from('expedientes')
    .select('caratula, tipo, fuero, jurisdiccion, rol_cliente, paso')
    .eq('id', cuerpo.expediente_id)
    .in('user_id', await colegasDe(admin, userId))
    .maybeSingle();
  if (errorExp) {
    console.error('leer-proveido', errorExp.message);
    return responder(500, { error: 'No se pudo abrir el expediente. Probá de nuevo.' });
  }
  if (!exp) return responder(404, { error: 'El expediente no existe o no es tuyo.' });

  const clave = Deno.env.get('ANTHROPIC_API_KEY');
  if (!clave) return responder(503, { error: 'Falta cargar la clave ANTHROPIC_API_KEY en Supabase.' });
  const tope = await pedirIA(admin, userId, { accion: 'leer_proveido', grupo: 'cedula' });
  if (tope) return responder(429, { error: tope });

  try {
    const claude = new Anthropic({ apiKey: clave, maxRetries: 1, timeout: 60_000 });
    const r = await claude.beta.messages.create({
      model: MODELO,
      max_tokens: 6000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA_PROVEIDO } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: INSTRUCCIONES_PROVEIDO,
      messages: [{ role: 'user', content: pedidoDelProveido(exp as ExpedienteDelProveido, texto, listaDeReglas(leerReglas(cuerpo.reglas))) }],
    });
    const sirve = r.stop_reason === 'end_turn';
    // Un pedido que no sirvió no descuenta del cupo, pero queda anotado lo que costó.
    const { error: errorUso } = await admin.from('uso_ia').insert({
      user_id: userId,
      tipo: 'cedula',
      cantidad: sirve ? 1 : 0,
      modelo: r.model,
      tokens_entrada: r.usage.input_tokens,
      tokens_salida: r.usage.output_tokens,
    });
    if (errorUso) console.error('uso_ia', errorUso.message);
    if (!sirve) return responder(422, { error: 'La IA no pudo leer este texto. Completá los datos a mano.' });
    return responder(200, { lectura: JSON.parse(r.content.map((b) => (b.type === 'text' ? b.text : '')).join('')) });
  } catch (e) {
    console.error('leer-proveido', e);
    if (e instanceof Anthropic.RateLimitError) return responder(502, { error: 'La IA está recibiendo demasiados pedidos. Probá en unos minutos o completá los datos a mano.' });
    if (e instanceof Anthropic.APIError && /credit|balance|billing/i.test(e.message)) return responder(502, { error: 'La cuenta de Anthropic no tiene saldo. Podés completar los datos a mano.' });
    return responder(502, { error: 'No se pudo leer el texto. Probá de nuevo o completá los datos a mano.' });
  }
});
