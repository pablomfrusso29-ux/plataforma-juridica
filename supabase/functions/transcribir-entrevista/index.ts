// Función del servidor: transcribe el audio de una entrevista con Deepgram.
//
// La app la llama con { entrevista_id } y la sesión del abogado. La función:
// 1. verifica quién llama y que la entrevista sea suya y tenga consentimiento;
// 2. la marca "transcribiendo" (si ya lo estaba, no la manda dos veces);
// 3. responde enseguida y sigue en segundo plano: le pasa a Deepgram un
//    enlace temporal al audio, guarda la transcripción por hablante y la
//    marca "lista" (o "error", con un mensaje para el abogado).
//
// Secretos que necesita (Supabase → Edge Functions → Secrets):
//   DEEPGRAM_API_KEY  la clave de Deepgram. Nunca va en la app.
// SUPABASE_URL y las claves del proyecto las pone Supabase solo.
//
// Todo está en este único archivo para poder pegarlo en el editor de
// funciones del panel de Supabase sin usar la línea de comandos.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

// --- Pedido a Deepgram y lectura de su respuesta ----------------------------

const MODELO = 'nova-3';

/** Parámetros del pedido. mip_opt_out=true: Deepgram no usa el audio para entrenar. */
function urlDeepgram(): string {
  const p = new URLSearchParams({
    model: MODELO,
    language: 'es',
    diarize: 'true',
    utterances: 'true',
    smart_format: 'true',
    punctuate: 'true',
    mip_opt_out: 'true',
  });
  return `https://api.deepgram.com/v1/listen?${p.toString()}`;
}

type Segmento = { hablante: number; inicio: number; fin: number; texto: string };

type Palabra = { word?: string; punctuated_word?: string; start?: number; end?: number; speaker?: number };
type Utterance = { speaker?: number; start?: number; end?: number; transcript?: string };
type RespuestaDeepgram = {
  metadata?: { duration?: number };
  results?: {
    utterances?: Utterance[];
    channels?: { alternatives?: { transcript?: string; words?: Palabra[] }[] }[];
  };
};

/**
 * Convierte la respuesta en tramos por hablante, uniendo los tramos
 * seguidos del mismo hablante. Los hablantes se numeran desde 1.
 */
function segmentosDe(r: RespuestaDeepgram): Segmento[] {
  const crudos: Segmento[] = [];
  const utterances = r.results?.utterances ?? [];
  if (utterances.length > 0) {
    for (const u of utterances) {
      const texto = (u.transcript ?? '').trim();
      if (!texto) continue;
      crudos.push({ hablante: (u.speaker ?? 0) + 1, inicio: u.start ?? 0, fin: u.end ?? 0, texto });
    }
  } else {
    // Sin utterances: agrupar las palabras por hablante.
    const palabras = r.results?.channels?.[0]?.alternatives?.[0]?.words ?? [];
    for (const w of palabras) {
      const texto = (w.punctuated_word ?? w.word ?? '').trim();
      if (!texto) continue;
      crudos.push({ hablante: (w.speaker ?? 0) + 1, inicio: w.start ?? 0, fin: w.end ?? 0, texto });
    }
  }
  const unidos: Segmento[] = [];
  for (const s of crudos) {
    const ultimo = unidos[unidos.length - 1];
    if (ultimo && ultimo.hablante === s.hablante) {
      ultimo.texto = `${ultimo.texto} ${s.texto}`;
      ultimo.fin = s.fin;
    } else {
      unidos.push({ ...s });
    }
  }
  return unidos;
}

function reloj(seg: number): string {
  const t = Math.max(0, Math.floor(seg));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const mmss = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return h > 0 ? `${h}:${mmss}` : mmss;
}

/** Texto legible: "[00:12] Hablante 1: ..." separado por líneas en blanco. */
function textoDe(segmentos: Segmento[]): string {
  return segmentos.map((s) => `[${reloj(s.inicio)}] Hablante ${s.hablante}: ${s.texto}`).join('\n\n');
}

// --- Función ----------------------------------------------------------------

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/** Si quedó "transcribiendo" más de esto (p. ej. se cortó el servidor), se puede reintentar. */
const MINUTOS_REINTENTO = 10;

function responder(estado: number, cuerpo: Record<string, unknown>) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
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

function mensajeDeepgram(status: number, cuerpo: string): string {
  if (status === 401 || status === 403) {
    return 'Deepgram rechazó la clave. Revisá que DEEPGRAM_API_KEY esté bien cargada en Supabase.';
  }
  if (status === 402 || /insufficient|credit|balance/i.test(cuerpo)) {
    return 'La cuenta de Deepgram se quedó sin crédito.';
  }
  if (status === 400) return 'Deepgram no pudo leer el audio. Probá con otro formato (m4a, mp3, ogg o wav).';
  if (status === 429) return 'Deepgram está recibiendo demasiados pedidos. Probá de nuevo en unos minutos.';
  return `Deepgram respondió con un error (${status}). Probá de nuevo más tarde.`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, claveServicio(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Quién llama.
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return responder(401, { error: 'Falta la sesión.' });
  const { data: usuario, error: errorUsuario } = await admin.auth.getUser(token);
  if (errorUsuario || !usuario.user) return responder(401, { error: 'La sesión no es válida. Volvé a ingresar.' });
  const userId = usuario.user.id;

  let entrevistaId: string | undefined;
  try {
    entrevistaId = (await req.json())?.entrevista_id;
  } catch {
    // cuerpo vacío o inválido
  }
  if (!entrevistaId || !/^[0-9a-f-]{36}$/i.test(entrevistaId)) {
    return responder(400, { error: 'Falta entrevista_id.' });
  }

  const { data: entrevista, error: errorLectura } = await admin
    .from('entrevistas')
    .select('id, storage_path, consentimiento_cliente, consentimiento_fecha, estado')
    .eq('id', entrevistaId)
    .eq('user_id', userId)
    .maybeSingle();
  if (errorLectura) return responder(500, { error: errorLectura.message });
  if (!entrevista) return responder(404, { error: 'La entrevista no existe o no es tuya.' });
  if (!entrevista.consentimiento_cliente || !entrevista.consentimiento_fecha) {
    return responder(422, { error: 'Falta el consentimiento del cliente.' });
  }
  if (entrevista.estado === 'lista') return responder(409, { error: 'La entrevista ya está transcripta.' });

  const claveDeepgram = Deno.env.get('DEEPGRAM_API_KEY');
  if (!claveDeepgram) {
    await admin
      .from('entrevistas')
      .update({ estado: 'error', error_mensaje: 'Falta cargar la clave DEEPGRAM_API_KEY en Supabase.' })
      .eq('id', entrevistaId);
    return responder(503, { error: 'Falta cargar la clave DEEPGRAM_API_KEY en Supabase.' });
  }

  // 2. Marcarla "transcribiendo" solo si no lo está ya (evita cobrar dos veces).
  const limite = new Date(Date.now() - MINUTOS_REINTENTO * 60_000).toISOString();
  const { data: tomada, error: errorToma } = await admin
    .from('entrevistas')
    .update({ estado: 'transcribiendo', error_mensaje: null, transcripcion_iniciada_at: new Date().toISOString() })
    .eq('id', entrevistaId)
    .or(`estado.in.(pendiente,error),and(estado.eq.transcribiendo,transcripcion_iniciada_at.lt.${limite})`)
    .select('id');
  if (errorToma) return responder(500, { error: errorToma.message });
  if (!tomada || tomada.length === 0) return responder(409, { error: 'La entrevista ya se está transcribiendo.' });

  // 3. Transcribir en segundo plano.
  const trabajo = transcribir(admin, entrevistaId, entrevista.storage_path, claveDeepgram);
  if (typeof EdgeRuntime !== 'undefined') {
    EdgeRuntime.waitUntil(trabajo);
    return responder(202, { estado: 'transcribiendo' });
  }
  await trabajo;
  return responder(200, { estado: 'terminado' });
});

async function transcribir(
  admin: SupabaseClient,
  entrevistaId: string,
  storagePath: string,
  claveDeepgram: string,
) {
  const fallar = (mensaje: string) =>
    admin.from('entrevistas').update({ estado: 'error', error_mensaje: mensaje }).eq('id', entrevistaId);
  try {
    // Enlace temporal (1 hora) para que Deepgram descargue el audio.
    const firmado = await admin.storage.from('entrevistas').createSignedUrl(storagePath, 3600);
    if (firmado.error || !firmado.data) {
      await fallar('No se encontró el audio en el almacenamiento.');
      return;
    }

    const r = await fetch(urlDeepgram(), {
      method: 'POST',
      headers: { Authorization: `Token ${claveDeepgram}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: firmado.data.signedUrl }),
    });
    if (!r.ok) {
      const cuerpo = await r.text();
      console.error('Deepgram', r.status, cuerpo.slice(0, 500));
      await fallar(mensajeDeepgram(r.status, cuerpo));
      return;
    }
    const resultado = (await r.json()) as RespuestaDeepgram;
    const segmentos = segmentosDe(resultado);
    if (segmentos.length === 0) {
      await fallar('No se detectó voz en el audio.');
      return;
    }

    const { error } = await admin
      .from('entrevistas')
      .update({
        estado: 'lista',
        error_mensaje: null,
        transcripcion: textoDe(segmentos),
        segmentos,
        duracion_segundos: resultado.metadata?.duration ?? null,
        proveedor: 'deepgram',
        modelo: MODELO,
        transcripta_at: new Date().toISOString(),
      })
      .eq('id', entrevistaId);
    if (error) throw error;
  } catch (e) {
    console.error('transcribir-entrevista', e);
    await fallar('Se cortó la transcripción. Probá de nuevo.');
  }
}
