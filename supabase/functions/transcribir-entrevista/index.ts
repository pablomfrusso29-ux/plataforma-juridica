// Función del servidor: transcribe el audio de una entrevista con Deepgram.
//
// La app la llama con { entrevista_id } y la sesión del abogado. La función:
// 1. verifica quién llama y que la entrevista sea suya y tenga consentimiento;
// 2. la marca "transcribiendo" (si ya lo estaba, no la manda dos veces);
// 3. responde enseguida y sigue en segundo plano: le pasa a Deepgram un
//    enlace temporal al audio, guarda la transcripción por hablante y la
//    marca "lista" (o "error", con un mensaje para el abogado).
//
// Con { entrevista_id, resumir: false } solo transcribe, sin el resumen (lo usa
// «Falta saber», que reparte lo que se dijo entre las preguntas).
//
// Con { entrevista_id, accion: 'resumir' } (re)genera solo el resumen.
// Si está cargada la clave de Anthropic, al terminar de transcribir también
// arma el resumen con Claude.
//
// Secretos que necesita (Supabase → Edge Functions → Secrets):
//   DEEPGRAM_API_KEY   la clave de Deepgram. Nunca va en la app.
//   ANTHROPIC_API_KEY  la clave de Anthropic, para el resumen (opcional).
// SUPABASE_URL y las claves del proyecto las pone Supabase solo.
//
// Todo está en este único archivo para poder pegarlo en el editor de
// funciones del panel de Supabase sin usar la línea de comandos.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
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

/** El usuario y, si está en un estudio, sus colegas (ver 20261228000000_estudios.sql). */
async function colegasDe(admin: SupabaseClient, userId: string): Promise<string[]> {
  const { data, error } = await admin.rpc('colegas_de', { p_user_id: userId });
  if (error || !Array.isArray(data)) return [userId];
  const ids = data.map((x: unknown) => (typeof x === 'string' ? x : (x as Record<string, string>).colegas_de)).filter(Boolean);
  return ids.length ? ids : [userId];
}

// --- Cupos y registro de uso (ver 20261230000000_cupos_ia.sql) ---------------

const NOMBRE_GRUPO: Record<string, string> = {
  analisis: 'análisis y búsquedas de fuentes',
  cedula: 'lecturas de cédulas',
  audio: 'minutos de audio',
};

/** Mensaje de error si el usuario agotó el cupo del mes, o null si puede seguir. */
async function cupoAgotado(admin: SupabaseClient, userId: string, grupo: 'analisis' | 'cedula' | 'audio'): Promise<string | null> {
  const { data, error } = await admin.rpc('cupo_de', { p_user_id: userId });
  if (error || !Array.isArray(data)) return null; // sin la migración, no se limita
  const fila = (data as { grupo: string; limite: number | null; queda: number | null }[]).find((f) => f.grupo === grupo);
  if (!fila || fila.limite === null || fila.queda === null || Number(fila.queda) > 0) return null;
  return `Llegaste al cupo mensual del plan gratuito (${fila.limite} ${NOMBRE_GRUPO[grupo]}). Se renueva el primer día del mes.`;
}

type Uso = { input_tokens?: number | null; output_tokens?: number | null; server_tool_use?: { web_search_requests?: number | null } | null };

async function registrarUso(
  admin: SupabaseClient,
  userId: string,
  tipo: 'analisis' | 'fuentes' | 'resumen' | 'cedula' | 'audio',
  datos: { cantidad?: number; modelo?: string; usos?: (Uso | null | undefined)[] } = {},
) {
  const usos = (datos.usos ?? []).filter(Boolean) as Uso[];
  const suma = (f: (u: Uso) => number | null | undefined) => (usos.length ? usos.reduce((a, u) => a + (f(u) ?? 0), 0) : null);
  const { error } = await admin.from('uso_ia').insert({
    user_id: userId,
    tipo,
    cantidad: datos.cantidad ?? 1,
    modelo: datos.modelo ?? null,
    tokens_entrada: suma((u) => u.input_tokens),
    tokens_salida: suma((u) => u.output_tokens),
    busquedas_web: suma((u) => u.server_tool_use?.web_search_requests),
  });
  if (error) console.error('registrarUso', error.message);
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
  const colegas = await colegasDe(admin, userId);

  let entrevistaId: string | undefined;
  let accion: string | undefined;
  let conResumen = true;
  try {
    const cuerpo = await req.json();
    entrevistaId = cuerpo?.entrevista_id;
    accion = cuerpo?.accion;
    conResumen = cuerpo?.resumir !== false;
  } catch {
    // cuerpo vacío o inválido
  }
  if (!entrevistaId || !/^[0-9a-f-]{36}$/i.test(entrevistaId)) {
    return responder(400, { error: 'Falta entrevista_id.' });
  }

  const { data: entrevista, error: errorLectura } = await admin
    .from('entrevistas')
    .select('id, storage_path, consentimiento_cliente, consentimiento_fecha, estado, transcripcion')
    .eq('id', entrevistaId)
    .in('user_id', colegas)
    .maybeSingle();
  if (errorLectura) return responder(500, { error: errorLectura.message });
  if (!entrevista) return responder(404, { error: 'La entrevista no existe o no es tuya.' });
  if (!entrevista.consentimiento_cliente || !entrevista.consentimiento_fecha) {
    return responder(422, { error: 'Falta el consentimiento del cliente.' });
  }

  if (accion === 'resumir') {
    if (entrevista.estado !== 'lista' || !entrevista.transcripcion?.trim()) {
      return responder(409, { error: 'Primero tiene que estar la transcripción.' });
    }
    const claveAnthropic = Deno.env.get('ANTHROPIC_API_KEY');
    if (!claveAnthropic) return responder(503, { error: 'Falta cargar la clave ANTHROPIC_API_KEY en Supabase.' });
    if (!(await tomarResumen(admin, entrevistaId))) {
      return responder(409, { error: 'El resumen ya se está generando.' });
    }
    return enSegundoPlano(resumir(admin, entrevistaId, claveAnthropic, userId), 'resumiendo');
  }

  if (entrevista.estado === 'lista') return responder(409, { error: 'La entrevista ya está transcripta.' });
  const agotado = await cupoAgotado(admin, userId, 'audio');
  if (agotado) return responder(429, { error: agotado });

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

  // 3. Transcribir (y resumir) en segundo plano.
  return enSegundoPlano(transcribir(admin, entrevistaId, entrevista.storage_path, claveDeepgram, userId, conResumen), 'transcribiendo');
});

/** Responde enseguida y deja el trabajo corriendo en el servidor. */
async function enSegundoPlano(trabajo: Promise<unknown>, estado: string) {
  if (typeof EdgeRuntime !== 'undefined') {
    EdgeRuntime.waitUntil(trabajo);
    return responder(202, { estado });
  }
  await trabajo;
  return responder(200, { estado: 'terminado' });
}

async function transcribir(
  admin: SupabaseClient,
  entrevistaId: string,
  storagePath: string,
  claveDeepgram: string,
  userId: string,
  conResumen: boolean,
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
    const minutos = Math.ceil(((resultado.metadata?.duration ?? 0) / 60) * 10) / 10;
    await registrarUso(admin, userId, 'audio', { cantidad: minutos, modelo: `deepgram ${MODELO}` });
  } catch (e) {
    console.error('transcribir-entrevista', e);
    await fallar('Se cortó la transcripción. Probá de nuevo.');
    return;
  }

  // Si está la clave de Anthropic, armar también el resumen.
  const claveAnthropic = Deno.env.get('ANTHROPIC_API_KEY');
  if (conResumen && claveAnthropic && (await tomarResumen(admin, entrevistaId))) {
    await resumir(admin, entrevistaId, claveAnthropic, userId);
  }
}


// --- Resumen con Claude -----------------------------------------------------

const MODELO_RESUMEN = 'claude-opus-5-5';

const INSTRUCCIONES_RESUMEN = `Sos asistente de un estudio jurídico de Tierra del Fuego, Argentina.
Te paso la transcripción automática de una entrevista entre un abogado y su cliente, de un audio que el cliente le mandó al abogado (por ejemplo, por WhatsApp) contando su problema, o de un resumen que el abogado dictó después de la entrevista. La transcripción separa a las personas como "Hablante 1", "Hablante 2", etc., puede tener errores de reconocimiento y a veces corta mal los turnos.

Escribí un resumen para la carpeta del caso, en español rioplatense, claro y sin adornos, con estas secciones en este orden. Cada título va solo en su línea, terminado en dos puntos:

Resumen:
Dos o tres oraciones con el problema y lo que busca el cliente.

Hechos:
Lo que contó, en orden cronológico, en viñetas que empiecen con "- ".

Lo que pide el cliente:
Qué quiere lograr.

Fechas, plazos y montos mencionados:
Solo los que se dicen en la entrevista, tal como se dicen.

Documentos y pruebas:
Los que tiene, los que hay que pedirle y los que habría que conseguir.

Próximos pasos:
Las tareas que surgen de la charla.

Puntos a aclarar:
Contradicciones, datos que faltan y palabras que la transcripción pudo haber entendido mal.

Reglas:
- Usá solo lo que surge de la transcripción. Si una sección no tiene información, escribí "No surge de la entrevista."
- No cites normas, artículos, fallos ni doctrina, y no des una opinión jurídica. Si en la entrevista se nombra una norma o un organismo, repetilo tal como se dijo.
- Llamá a las personas por su rol (el abogado, el cliente, el consejo directivo, etc.). Si un nombre propio aparece en la charla, podés repetirlo, pero no agregues datos personales que no se dijeron.
- Corregí en silencio los errores evidentes de reconocimiento solo cuando el contexto no deja dudas, y anotá en "Puntos a aclarar" los que no sean seguros.
- Sin introducción ni despedida: empezá directamente por "Resumen:".`;

/** Marca el resumen como "generando" si no lo está ya (o si quedó trabado). */
async function tomarResumen(admin: SupabaseClient, entrevistaId: string): Promise<boolean> {
  const limite = new Date(Date.now() - MINUTOS_REINTENTO * 60_000).toISOString();
  const { data, error } = await admin
    .from('entrevistas')
    .update({ resumen_estado: 'generando', resumen_error: null, resumen_iniciado_at: new Date().toISOString() })
    .eq('id', entrevistaId)
    .or(
      `resumen_estado.is.null,resumen_estado.in.(listo,error),and(resumen_estado.eq.generando,resumen_iniciado_at.lt.${limite})`,
    )
    .select('id');
  if (error) {
    console.error('tomarResumen', error);
    return false;
  }
  return !!data && data.length > 0;
}

async function resumir(admin: SupabaseClient, entrevistaId: string, claveAnthropic: string, userId: string) {
  const fallar = (mensaje: string) =>
    admin.from('entrevistas').update({ resumen_estado: 'error', resumen_error: mensaje }).eq('id', entrevistaId);
  try {
    const { data: e, error } = await admin
      .from('entrevistas')
      .select('transcripcion, tipo_audio')
      .eq('id', entrevistaId)
      .single();
    if (error || !e?.transcripcion?.trim()) {
      await fallar('No hay transcripción para resumir.');
      return;
    }
    const tipo = e.tipo_audio === 'dictado'
      ? 'Resumen dictado por el abogado después de la entrevista.'
      : e.tipo_audio === 'audio_cliente'
        ? 'Audio que mandó el cliente contando su problema (habla solo el cliente).'
        : 'Grabación de la entrevista con el cliente.';

    const claude = new Anthropic({ apiKey: claveAnthropic, maxRetries: 2, timeout: 120_000 });
    const respuesta = await claude.beta.messages.create({
      model: MODELO_RESUMEN,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      // Si el modelo declina por un filtro de seguridad, el servidor reintenta con otro modelo.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: INSTRUCCIONES_RESUMEN,
      messages: [
        {
          role: 'user',
          content: `Tipo de audio: ${tipo}\n\n<transcripcion>\n${e.transcripcion}\n</transcripcion>`,
        },
      ],
    });

    await registrarUso(admin, userId, 'resumen', { modelo: respuesta.model, usos: [respuesta.usage] });
    if (respuesta.stop_reason === 'refusal') {
      await fallar('La IA no pudo resumir esta entrevista. Probá de nuevo o escribí los apuntes a mano.');
      return;
    }
    const texto = respuesta.content
      .map((b) => (b.type === 'text' ? b.text : ''))
      .join('')
      .trim();
    if (!texto) {
      await fallar('La IA devolvió un resumen vacío. Probá de nuevo.');
      return;
    }
    const { error: errorGuardar } = await admin
      .from('entrevistas')
      .update({
        resumen: texto,
        resumen_estado: 'listo',
        resumen_error: null,
        resumen_modelo: respuesta.model,
        resumido_at: new Date().toISOString(),
      })
      .eq('id', entrevistaId);
    if (errorGuardar) throw errorGuardar;
  } catch (err) {
    console.error('resumir', err);
    let mensaje = 'Se cortó el resumen. Probá de nuevo.';
    if (err instanceof Anthropic.AuthenticationError) {
      mensaje = 'Anthropic rechazó la clave. Revisá que ANTHROPIC_API_KEY esté bien cargada en Supabase.';
    } else if (err instanceof Anthropic.RateLimitError) {
      mensaje = 'Anthropic está recibiendo demasiados pedidos. Probá de nuevo en unos minutos.';
    } else if (err instanceof Anthropic.APIError && /credit|balance|billing/i.test(err.message)) {
      mensaje = 'La cuenta de Anthropic no tiene saldo. Cargá crédito en la consola de Anthropic.';
    }
    await fallar(mensaje);
  }
}
