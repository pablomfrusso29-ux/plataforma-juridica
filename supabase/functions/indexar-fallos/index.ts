// Función del servidor: arma el índice propio de fallos de Tierra del Fuego.
//
// Solo la usa el administrador, con el encabezado x-indexar-token igual al
// secreto INDEXAR_TOKEN. Tres acciones:
//
//   { accion: 'descubrir', paginas?: number }
//     Lista los PDF publicados en el sitio oficial del Poder Judicial (API de
//     medios de WordPress del sitio) y los guarda como «pendientes». Descarta
//     por nombre las acordadas, resoluciones administrativas y leyes.
//
//   { accion: 'indexar', limite?: number }
//     Toma hasta `limite` pendientes (máximo 20 por llamada), descarga cada PDF
//     y le pide a Claude una ficha: tribunal, fecha, carátula, número, tipo de
//     resolución, materia, un sumario en palabras propias y voces del tesauro.
//     Si el PDF no es un fallo, queda «descartado». El texto no se guarda.
//
//   { accion: 'indexar_pdf', url, titulo_archivo?, pdf_base64 }
//     Para cuando el sitio no deja entrar a los servidores de Supabase: el PDF
//     lo baja otra computadora (por ejemplo, la del administrador, desde
//     Argentina) y lo manda acá junto con su dirección en el sitio oficial.
//     Se registra (si no estaba) y se arma la ficha igual que en 'indexar'.
//
// Secretos: ANTHROPIC_API_KEY e INDEXAR_TOKEN.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const MODELO = 'claude-opus-5-5';
const SITIO = 'https://www.justierradelfuego.gov.ar';
const MAX_BYTES = 20 * 1024 * 1024;
/** Nombres de archivo que no son fallos. */
const NO_ES_FALLO = /^(RES_|ACO_|ACORDADA|LEY|DECRETO|RESOLUCION|RES-|ACO-)/i;

function responder(estado: number, cuerpo: Record<string, unknown>) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json' },
  });
}

function claveServicio(): string {
  const nuevas = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (nuevas) {
    try {
      const k = JSON.parse(nuevas) as Record<string, string>;
      if (k.default) return k.default;
      const primera = Object.values(k)[0];
      if (primera) return primera;
    } catch {
      // formato inesperado
    }
  }
  const vieja = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!vieja) throw new Error('Falta la clave de servicio de Supabase.');
  return vieja;
}

function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function base64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });
  const token = Deno.env.get('INDEXAR_TOKEN');
  if (!token || !iguales(req.headers.get('x-indexar-token') ?? '', token)) return responder(401, { error: 'No autorizado.' });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, claveServicio(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let cuerpo: Record<string, unknown> = {};
  try {
    cuerpo = await req.json();
  } catch {
    // vacío
  }
  if (cuerpo.accion === 'descubrir') return responder(200, await descubrir(admin, Number(cuerpo.paginas) || 50));
  if (cuerpo.accion === 'indexar') {
    const clave = Deno.env.get('ANTHROPIC_API_KEY');
    if (!clave) return responder(503, { error: 'Falta ANTHROPIC_API_KEY.' });
    const limite = Math.min(Math.max(Number(cuerpo.limite) || 5, 1), 20);
    return responder(200, await indexar(admin, new Anthropic({ apiKey: clave, maxRetries: 2, timeout: 180_000 }), limite));
  }
  if (cuerpo.accion === 'indexar_pdf') {
    const clave = Deno.env.get('ANTHROPIC_API_KEY');
    if (!clave) return responder(503, { error: 'Falta ANTHROPIC_API_KEY.' });
    const url = typeof cuerpo.url === 'string' ? cuerpo.url.replace(/^http:/, 'https:') : '';
    if (!/^https:\/\/(www\.)?justierradelfuego\.gov\.ar\/.+\.pdf$/i.test(url))
      return responder(400, {
        error: 'La dirección no es un PDF del sitio oficial.',
      });
    const b64 = typeof cuerpo.pdf_base64 === 'string' ? cuerpo.pdf_base64.replace(/\s+/g, '') : '';
    if (!/^[A-Za-z0-9+/]+=*$/.test(b64)) return responder(400, { error: 'Falta el PDF.' });
    if ((b64.length * 3) / 4 > MAX_BYTES) return responder(413, { error: 'El PDF supera los 20 MB.' });
    if (!atob(b64.slice(0, 8)).startsWith('%PDF')) return responder(400, { error: 'El archivo no es un PDF.' });
    const archivo = decodeURIComponent(url.split('/').pop() ?? '');
    const titulo = typeof cuerpo.titulo_archivo === 'string' ? cuerpo.titulo_archivo.slice(0, 300) : archivo;
    await admin.from('fallos_tdf').upsert({ url, titulo_archivo: titulo, estado: 'pendiente' }, { onConflict: 'url', ignoreDuplicates: true });
    const { data: fila } = await admin.from('fallos_tdf').select('id, estado').eq('url', url).single();
    if (!fila) return responder(500, { error: 'No se pudo registrar el fallo.' });
    if (fila.estado === 'indexado' || fila.estado === 'descartado') return responder(200, { estado: fila.estado, ya_estaba: true });
    const claude = new Anthropic({
      apiKey: clave,
      maxRetries: 2,
      timeout: 180_000,
    });
    const contexto = await contextoVoces(admin);
    const resultado = nuevoResultado();
    await fichar(admin, claude, contexto, fila.id as number, url, b64, resultado);
    return responder(200, resultado);
  }
  return responder(400, { error: 'Acción desconocida.' });
});

// --- Descubrir ------------------------------------------------------------------

async function descubrir(admin: SupabaseClient, paginas: number) {
  let nuevos = 0;
  let vistos = 0;
  let descartados = 0;
  for (let p = 1; p <= paginas; p++) {
    const r = await fetch(`${SITIO}/wp-json/wp/v2/media?mime_type=application/pdf&per_page=100&page=${p}&_fields=source_url,title,date`);
    if (r.status === 400) break; // pasó la última página
    if (!r.ok)
      return {
        error: `El sitio respondió ${r.status} en la página ${p}.`,
        nuevos,
        vistos,
        descartados,
      };
    const items = (await r.json()) as {
      source_url: string;
      title?: { rendered?: string };
    }[];
    if (items.length === 0) break;
    const filas = [];
    for (const it of items) {
      vistos++;
      const url = it.source_url?.replace(/^http:/, 'https:');
      if (!url || !/^https:\/\/(www\.)?justierradelfuego\.gov\.ar\//.test(url)) continue;
      const archivo = decodeURIComponent(url.split('/').pop() ?? '');
      const descartar = NO_ES_FALLO.test(archivo);
      if (descartar) descartados++;
      filas.push({
        url,
        titulo_archivo: it.title?.rendered ?? archivo,
        estado: descartar ? 'descartado' : 'pendiente',
      });
    }
    if (filas.length) {
      const { data, error } = await admin.from('fallos_tdf').upsert(filas, { onConflict: 'url', ignoreDuplicates: true }).select('id');
      if (error) return { error: error.message, nuevos, vistos, descartados };
      nuevos += data?.length ?? 0;
    }
  }
  return { nuevos, vistos, descartados };
}

// --- Indexar --------------------------------------------------------------------

const ESQUEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['es_fallo', 'tribunal', 'fecha', 'caratula', 'numero', 'tipo_resolucion', 'materia', 'sumario', 'voces'],
  properties: {
    es_fallo: { type: 'boolean' },
    tribunal: { type: 'string' },
    fecha: { type: 'string' },
    caratula: { type: 'string' },
    numero: { type: 'string' },
    tipo_resolucion: { type: 'string' },
    materia: { type: 'string' },
    sumario: { type: 'string' },
    voces: { type: 'array', items: { type: 'string' } },
  },
} as const;

function instrucciones(listaVoces: string) {
  return `Sos asistente de un estudio jurídico de Tierra del Fuego, Argentina. Escribís en español rioplatense.

Te paso un PDF publicado por el Poder Judicial de Tierra del Fuego. Armá la ficha del índice:
- es_fallo: true si es una sentencia o resolución dictada en una causa judicial; false si es una acordada, una resolución administrativa, una ley u otro documento. Si es false, dejá el resto vacío.
- tribunal, fecha (AAAA-MM-DD), caratula, numero (de expediente o de registro) y tipo_resolucion (sentencia definitiva, interlocutoria, etc.): copiados del documento. Si un dato no figura, dejalo vacío.
- materia: laboral, civil, contencioso administrativo, etc.
- sumario: entre tres y cinco oraciones en palabras propias: qué se discutía, qué se resolvió y el criterio principal. No copies párrafos del fallo y no agregues nada que no surja del documento.
- voces: entre una y cinco, solo de esta lista y con el código exacto (por ejemplo "ADM-012"). Si ninguna encaja, dejá la lista vacía.

<voces>
${listaVoces}
</voces>`;
}

type Contexto = { sistema: string; porCodigo: Map<string, number> };
type Resultado = {
  indexados: number;
  descartados: number;
  errores: number;
  tokens_entrada: number;
  tokens_salida: number;
  error?: string;
};
const nuevoResultado = (): Resultado => ({
  indexados: 0,
  descartados: 0,
  errores: 0,
  tokens_entrada: 0,
  tokens_salida: 0,
});

async function contextoVoces(admin: SupabaseClient): Promise<Contexto> {
  const { data: voces } = await admin.from('voces').select('id, codigo, nombre').eq('activa', true).not('codigo', 'is', null);
  return {
    porCodigo: new Map((voces ?? []).map((v) => [v.codigo as string, v.id as number])),
    sistema: instrucciones((voces ?? []).map((v) => `${v.codigo} ${v.nombre}`).join('\n')),
  };
}

async function indexar(admin: SupabaseClient, claude: Anthropic, limite: number) {
  const contexto = await contextoVoces(admin);
  const { data: pendientes } = await admin.from('fallos_tdf').select('id, url').eq('estado', 'pendiente').order('id').limit(limite);
  const resultado = nuevoResultado();
  for (const f of pendientes ?? []) {
    try {
      const r = await fetch(f.url);
      if (!r.ok) {
        await admin
          .from('fallos_tdf')
          .update({ estado: 'error', error: `El sitio respondió ${r.status}.` })
          .eq('id', f.id);
        resultado.errores++;
        continue;
      }
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes.length > MAX_BYTES) {
        await admin.from('fallos_tdf').update({ estado: 'error', error: 'El PDF supera los 20 MB.' }).eq('id', f.id);
        resultado.errores++;
        continue;
      }
      await fichar(admin, claude, contexto, f.id as number, f.url as string, base64(bytes), resultado);
    } catch (e) {
      console.error('indexar', f.url, e);
      await admin
        .from('fallos_tdf')
        .update({
          estado: 'error',
          error: e instanceof Error ? e.message.slice(0, 300) : 'Error inesperado.',
        })
        .eq('id', f.id);
      resultado.errores++;
    }
  }
  return resultado;
}

/** Le pide a Claude la ficha de un PDF (en base64) y la guarda. Nunca lanza. */
async function fichar(admin: SupabaseClient, claude: Anthropic, { sistema, porCodigo }: Contexto, id: number, url: string, pdf: string, resultado: Resultado) {
  const fallar = (mensaje: string) => {
    resultado.error = mensaje;
    return admin.from('fallos_tdf').update({ estado: 'error', error: mensaje }).eq('id', id);
  };
  try {
    const respuesta = await claude.beta.messages.create({
      model: MODELO,
      max_tokens: 4000,
      output_config: {
        effort: 'low',
        format: { type: 'json_schema', schema: ESQUEMA },
      },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: sistema, cache_control: { type: 'ephemeral' } }],
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'document',
              source: {
                type: 'base64',
                media_type: 'application/pdf',
                data: pdf,
              },
            },
            { type: 'text', text: 'Armá la ficha de este documento.' },
          ],
        },
      ],
    });
    resultado.tokens_entrada += respuesta.usage.input_tokens + (respuesta.usage.cache_read_input_tokens ?? 0);
    resultado.tokens_salida += respuesta.usage.output_tokens;
    if (respuesta.stop_reason === 'refusal' || respuesta.stop_reason === 'max_tokens') {
      await fallar(`La IA no completó la ficha (${respuesta.stop_reason}).`);
      resultado.errores++;
      return;
    }
    const ficha = JSON.parse(respuesta.content.map((b) => (b.type === 'text' ? b.text : '')).join('')) as {
      es_fallo: boolean;
      tribunal: string;
      fecha: string;
      caratula: string;
      numero: string;
      tipo_resolucion: string;
      materia: string;
      sumario: string;
      voces: string[];
    };
    if (!ficha.es_fallo) {
      await admin
        .from('fallos_tdf')
        .update({
          estado: 'descartado',
          modelo: respuesta.model,
          indexado_at: new Date().toISOString(),
        })
        .eq('id', id);
      resultado.descartados++;
      return;
    }
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(ficha.fecha) && !Number.isNaN(Date.parse(ficha.fecha)) ? ficha.fecha : null;
    const vozIds = [...new Set(ficha.voces.map((c) => porCodigo.get(c.trim())).filter((x): x is number => !!x))];
    const vacio = (t: string) => t.trim() || null;
    const { error } = await admin
      .from('fallos_tdf')
      .update({
        estado: 'indexado',
        tribunal: vacio(ficha.tribunal),
        fecha,
        caratula: vacio(ficha.caratula),
        numero: vacio(ficha.numero),
        tipo_resolucion: vacio(ficha.tipo_resolucion),
        materia: vacio(ficha.materia),
        sumario: vacio(ficha.sumario),
        voz_ids: vozIds,
        modelo: respuesta.model,
        error: null,
        indexado_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw error;
    resultado.indexados++;
  } catch (e) {
    console.error('fichar', url, e);
    await fallar(e instanceof Error ? e.message.slice(0, 300) : 'Error inesperado.');
    resultado.errores++;
  }
}
