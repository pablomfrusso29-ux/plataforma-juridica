// Función del servidor: trae el original de una norma de la Biblioteca (la
// página de argentina.gob.ar o de InfoLEG) para leerlo al lado del articulado.
// No usa IA.
//
// Esos sitios no se dejan mostrar dentro de otra página, pero sus contenidos
// tienen licencia CC BY 4.0: se guarda una copia del texto en
// normas_originales, con el enlace y la fecha en que se leyó. Se lee una página
// cuando alguien abre la norma y la copia falta o tiene más de 30 días.
//
//   { norma_id } → { html, url, leida_el }

import { createClient } from 'npm:@supabase/supabase-js@2';

import { limpiarOriginal, sitioOriginal } from './limpiar.ts';

const AGENTE = 'Mozilla/5.0 (compatible; biblioteca-normativa/1.0)';
const DIAS = 30;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function responder(estado: number, cuerpo: Record<string, unknown>) {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

function claveServicio(): string {
  const nuevas = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (nuevas) {
    try {
      const k = JSON.parse(nuevas) as Record<string, string>;
      const clave = k.default ?? Object.values(k)[0];
      if (clave) return clave;
    } catch {
      // formato inesperado: probar la clave anterior
    }
  }
  const vieja = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!vieja) throw new Error('Falta la clave de servicio de Supabase.');
  return vieja;
}

async function leer(url: string): Promise<string> {
  const r = await fetch(url, { headers: { 'User-Agent': AGENTE }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) {
    await r.body?.cancel();
    throw new Error(`respondió ${r.status}`);
  }
  // Si redirige, tiene que seguir siendo el mismo sitio.
  if (r.url && sitioOriginal(r.url) !== sitioOriginal(url)) {
    await r.body?.cancel();
    throw new Error('redirige a otro sitio');
  }
  const juego = sitioOriginal(url) === 'infoleg' ? 'windows-1252' : 'utf-8';
  return limpiarOriginal(new TextDecoder(juego).decode(await r.arrayBuffer()), url);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, claveServicio(), { auth: { persistSession: false, autoRefreshToken: false } });
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: sesion, error } = await admin.auth.getUser(token);
    if (error || !sesion.user) return responder(401, { error: 'La sesión no es válida. Volvé a ingresar.' });

    const { norma_id } = (await req.json().catch(() => ({}))) as { norma_id?: unknown };
    if (typeof norma_id !== 'string' || norma_id.length > 80) return responder(400, { error: 'Falta la norma.' });

    // La dirección sale de la base, nunca de quien llama.
    const [norma, copia] = await Promise.all([
      admin.from('biblioteca_normas').select('url').eq('id', norma_id).maybeSingle(),
      admin.from('normas_originales').select('html, url, leida_el').eq('norma_id', norma_id).maybeSingle(),
    ]);
    if (norma.error) throw new Error(norma.error.message);
    if (copia.error) throw new Error(copia.error.message);
    const url = (norma.data?.url as string | undefined)?.trim();
    if (!url || !sitioOriginal(url)) return responder(404, { error: 'Esta norma no tiene un original para mostrar acá.' });

    const guardada = copia.data?.url === url ? copia.data : null;
    if (guardada && Date.now() - Date.parse(guardada.leida_el) < DIAS * 86400_000) return responder(200, guardada);

    let html: string;
    try {
      html = await leer(url);
    } catch (e) {
      console.error('norma-original', norma_id, e);
      // La copia anterior sigue sirviendo: dice de qué día es.
      if (guardada) return responder(200, guardada);
      return responder(502, { error: 'El sitio oficial no respondió. Probá de nuevo más tarde.' });
    }
    const nueva = { html, url, leida_el: new Date().toISOString() };
    const { error: e } = await admin.from('normas_originales').upsert({ norma_id, ...nueva });
    if (e) console.error('norma-original: no se guardó', norma_id, e.message);
    return responder(200, nueva);
  } catch (e) {
    console.error('norma-original', e);
    return responder(500, { error: 'Algo falló en el servidor. Probá de nuevo.' });
  }
});
