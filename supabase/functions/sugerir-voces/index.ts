// Función del servidor: sugiere voces del tesauro para una fuente de la
// biblioteca.
//
// La app la llama con la sesión de un editor (rol "editor" en app_metadata) y
//   { fuente_tipo: 'referencia' | 'articulo' | 'norma' | 'ccyc', fuente_id }
// Lee el texto de la fuente y la lista de voces activas, y le pide a Claude
// hasta 5 voces ELEGIDAS DE ESA LISTA (por id): nunca inventa voces nuevas, y
// cualquier id que no esté en el tesauro se descarta. Las guarda en
// fuente_voces con origen 'ia' y estado 'sugerida'; no toca las que ya
// existen (por ejemplo, una ya validada o descartada). Después un editor las
// revisa en la pantalla «Revisar voces».
//
// Secretos: ANTHROPIC_API_KEY (Supabase → Edge Functions → Secrets).

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const MODELO = 'claude-opus-5-5';
const MAXIMO_VOCES = 5;
/** Recorte del texto de la fuente que se manda a la IA. */
const MAXIMO_TEXTO = 12_000;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function responder(estado: number, cuerpo: Record<string, unknown>) {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

/** Clave de servicio: la nueva (SUPABASE_SECRET_KEYS) o la anterior (SUPABASE_SERVICE_ROLE_KEY). */
function claveServicio(): string {
  const nuevas = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (nuevas) {
    try {
      const k = JSON.parse(nuevas) as Record<string, string>;
      if (k.default) return k.default;
      const primera = Object.values(k)[0];
      if (primera) return primera;
    } catch {
      // formato inesperado: probar la clave anterior
    }
  }
  const vieja = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!vieja) throw new Error('Falta la clave de servicio de Supabase.');
  return vieja;
}

type TipoFuente = 'referencia' | 'articulo' | 'norma' | 'ccyc';
const TIPOS: TipoFuente[] = ['referencia', 'articulo', 'norma', 'ccyc'];

const INSTRUCCIONES = `Sos un bibliotecario jurídico argentino. Te paso una fuente (norma, artículo, fallo, dictamen o doctrina) y la lista cerrada de voces de un tesauro, cada una con su id.

Elegí de 1 a ${MAXIMO_VOCES} voces que describan el tema jurídico central de la fuente, de la más a la menos pertinente.
- Solo podés usar ids de la lista. Nunca inventes una voz ni un id.
- Si ninguna voz corresponde, devolvé la lista vacía.
- El puntaje va de 0 a 1 y mide cuánto encaja la voz con el tema central.
- No uses voces que solo aparecen de paso en el texto.`;

const ESQUEMA = {
  type: 'object',
  properties: {
    voces: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'integer' }, puntaje: { type: 'number' } },
        required: ['id', 'puntaje'],
        additionalProperties: false,
      },
    },
  },
  required: ['voces'],
  additionalProperties: false,
};

async function textoDeFuente(admin: SupabaseClient, tipo: TipoFuente, id: string): Promise<string | null> {
  if (tipo === 'referencia') {
    const { data } = await admin.from('biblioteca_referencias').select('categoria, titulo, texto').eq('id', Number(id)).maybeSingle();
    return data ? `${data.categoria}\n${data.titulo}\n\n${data.texto ?? ''}` : null;
  }
  if (tipo === 'articulo') {
    const { data } = await admin
      .from('biblioteca_articulos')
      .select('numero, epigrafe, texto_vigente, biblioteca_normas(titulo)')
      .eq('id', id)
      .maybeSingle();
    if (!data) return null;
    const norma = (data.biblioteca_normas as { titulo?: string } | null)?.titulo ?? '';
    return `${norma}, art. ${data.numero}${data.epigrafe ? ` — ${data.epigrafe}` : ''}\n\n${data.texto_vigente ?? ''}`;
  }
  if (tipo === 'norma') {
    const { data } = await admin.from('biblioteca_normas').select('tipo, titulo, nota').eq('id', id).maybeSingle();
    return data ? `${data.tipo}: ${data.titulo}\n\n${data.nota ?? ''}` : null;
  }
  const { data } = await admin.from('ccyc_articulos').select('articulo, epigrafe, texto').eq('articulo', Number(id)).maybeSingle();
  return data ? `Código Civil y Comercial de la Nación, art. ${data.articulo}${data.epigrafe ? ` — ${data.epigrafe}` : ''}\n\n${data.texto}` : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, claveServicio(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return responder(401, { error: 'Falta la sesión.' });
  const { data: usuario, error: errorUsuario } = await admin.auth.getUser(token);
  if (errorUsuario || !usuario.user) return responder(401, { error: 'La sesión no es válida. Volvé a ingresar.' });
  // Escribe con la clave de servicio: por eso se controla acá que sea editor.
  if (usuario.user.app_metadata?.rol !== 'editor') return responder(403, { error: 'Solo un editor de la biblioteca puede pedir sugerencias.' });

  let cuerpo: Record<string, unknown> = {};
  try {
    cuerpo = await req.json();
  } catch {
    // cuerpo vacío
  }
  const tipo = cuerpo.fuente_tipo as TipoFuente;
  const fuenteId = typeof cuerpo.fuente_id === 'string' || typeof cuerpo.fuente_id === 'number' ? String(cuerpo.fuente_id) : '';
  if (!TIPOS.includes(tipo) || !fuenteId) return responder(400, { error: 'Faltan fuente_tipo o fuente_id.' });

  const clave = Deno.env.get('ANTHROPIC_API_KEY');
  if (!clave) return responder(503, { error: 'Falta cargar la clave ANTHROPIC_API_KEY en Supabase.' });

  const texto = await textoDeFuente(admin, tipo, fuenteId);
  if (!texto?.trim()) return responder(404, { error: 'No se encontró el texto de esa fuente.' });

  const { data: voces, error: errorVoces } = await admin
    .from('voces')
    .select('id, nombre, materia, sinonimos')
    .eq('activa', true)
    .order('id')
    .range(0, 1999);
  if (errorVoces || !voces?.length) return responder(500, { error: 'No se pudo leer el tesauro.' });
  const validas = new Set(voces.map((v) => v.id as number));
  const lista = voces
    .map((v) => `${v.id} | ${v.nombre} | ${v.materia ?? ''}${(v.sinonimos as string[]).length ? ` | también: ${(v.sinonimos as string[]).join(', ')}` : ''}`)
    .join('\n');

  const claude = new Anthropic({ apiKey: clave, maxRetries: 2, timeout: 120_000 });
  const respuesta = await claude.beta.messages.create({
    model: MODELO,
    max_tokens: 2000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: [
      { type: 'text', text: INSTRUCCIONES },
      // La lista de voces es igual en cada pedido: se guarda en caché.
      { type: 'text', text: `<voces>\n${lista}\n</voces>`, cache_control: { type: 'ephemeral' } },
    ],
    messages: [{ role: 'user', content: `<fuente>\n${texto.slice(0, MAXIMO_TEXTO)}\n</fuente>` }],
  });
  if (respuesta.stop_reason === 'refusal' || respuesta.stop_reason === 'max_tokens') {
    return responder(502, { error: 'La IA no pudo sugerir voces para esta fuente.' });
  }
  const salida = JSON.parse(respuesta.content.map((b) => (b.type === 'text' ? b.text : '')).join('')) as {
    voces: { id: number; puntaje: number }[];
  };

  // Solo ids del tesauro, sin repetir, hasta el máximo.
  const vistas = new Set<number>();
  const elegidas = salida.voces
    .filter((v) => validas.has(v.id) && !vistas.has(v.id) && vistas.add(v.id))
    .slice(0, MAXIMO_VOCES);
  if (elegidas.length > 0) {
    const { error } = await admin.from('fuente_voces').upsert(
      elegidas.map((v) => ({
        fuente_tipo: tipo,
        fuente_id: fuenteId,
        voz_id: v.id,
        origen: 'ia',
        estado: 'sugerida',
        puntaje: Math.max(0, Math.min(1, Number(v.puntaje) || 0)),
      })),
      { onConflict: 'fuente_tipo,fuente_id,voz_id', ignoreDuplicates: true },
    );
    if (error) return responder(500, { error: error.message });
  }
  return responder(200, { sugeridas: elegidas.length, descartadas: salida.voces.length - elegidas.length });
});
