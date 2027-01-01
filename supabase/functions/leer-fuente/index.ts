// Función del servidor: lee el PDF de un fallo o una norma que el abogado subió
// con «Falta este» y propone los datos de la cita.
//
//   { archivo, clase: 'Fallos' | 'Normativa', problema_id, reclamo?, articulo? }
//
// `archivo` es la ruta en el depósito privado «mis-fuentes»: tiene que estar en
// la carpeta de quien llama. El texto no se guarda. Queda solo el pasaje, si está
// tal cual en el documento, en fuente_lecturas: de ahí lo toma la base cuando el
// abogado confirma (sumar_faltante). Ver 20270330120000_falta_este.sql.
//
// Secretos: ANTHROPIC_API_KEY. No descuenta del cupo de análisis ni del de
// cédulas; cuenta para el tope de pedidos del caso y el gasto queda en uso_ia.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { PDFDocument } from 'npm:pdf-lib@1.17.1';
import { getDocumentProxy } from 'npm:unpdf@3.1.0';
import { faltaDosPasos, pedirIA } from '../_shared/acceso.ts';
import {
  ESQUEMA_FUENTE,
  INSTRUCCIONES_FUENTE,
  lecturaControlada,
  paginasParaVer,
  pedidoDeLectura,
  taparDocumentos,
  textoParaLeer,
  type ClaseDeFuente,
} from '../_shared/fuente-propia.ts';

const MODELO = 'claude-haiku-5-5';
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_PAGINAS = 400;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const responder = (estado: number, cuerpo: Record<string, unknown>) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Un motivo escrito para el abogado. */
class Aviso extends Error {}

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

function aBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** El texto de cada página, o null si el PDF está escaneado. */
async function leerPaginas(bytes: Uint8Array): Promise<{ total: number; paginas: string[] | null }> {
  const pdf = await getDocumentProxy(bytes.slice()).catch((e) => {
    throw new Aviso((e as Error)?.name === 'PasswordException' ? 'El PDF tiene contraseña. Guardalo sin contraseña y volvé a subirlo.' : 'El PDF está dañado o no se puede abrir.');
  });
  if (pdf.numPages > MAX_PAGINAS) throw new Aviso(`Tiene ${pdf.numPages} páginas. Subí solo el fallo o la norma.`);
  const paginas: string[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    paginas.push(
      items
        .map((x) => ('str' in x ? x.str + (x.hasEOL ? '\n' : '') : ''))
        .join('')
        .replaceAll('\0', '')
        .replace(/(\p{L})[-\u00AD]\n(\p{Ll})/gu, '$1$2')
        .trim(),
    );
  }
  const letras = paginas.join('').match(/\p{Script=Latin}/gu)?.length ?? 0;
  return { total: pdf.numPages, paginas: letras >= 200 * Math.min(pdf.numPages, 3) ? paginas.map(taparDocumentos) : null };
}

async function hojasEscaneadas(bytes: Uint8Array, total: number): Promise<string> {
  const ver = paginasParaVer(total);
  if (ver.length === total) return aBase64(bytes);
  const original = await PDFDocument.load(bytes, { updateMetadata: false }).catch(() => {
    throw new Aviso('El PDF está escaneado y protegido. Guardalo sin protección o completá los datos a mano.');
  });
  const parte = await PDFDocument.create();
  for (const p of await parte.copyPages(original, ver.map((n) => n - 1))) parte.addPage(p);
  return aBase64(await parte.save());
}

const texto = (x: unknown, largo: number) => (typeof x === 'string' ? x.trim().slice(0, largo) : '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });
  try {
    const cuerpo = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, claveServicio(), { auth: { persistSession: false, autoRefreshToken: false } });
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!token) return responder(401, { error: 'Falta la sesión.' });
    const { data: usuario, error: errorUsuario } = await admin.auth.getUser(token);
    if (errorUsuario || !usuario.user) return responder(401, { error: 'La sesión no es válida. Volvé a ingresar.' });
    const userId = usuario.user.id;
    const falta = await faltaDosPasos(admin, token, usuario.user);
    if (falta) return responder(403, { error: falta });

    const archivo = texto(cuerpo?.archivo, 300);
    const problemaId = texto(cuerpo?.problema_id, 36);
    const clase = cuerpo?.clase as ClaseDeFuente;
    if (!Object.hasOwn(INSTRUCCIONES_FUENTE, String(clase)) || !/^[0-9a-f-]{36}$/i.test(problemaId)) return responder(400, { error: 'No se entiende el pedido.' });
    if (!archivo.startsWith(`${userId}/`) || archivo.includes('..')) return responder(403, { error: 'Ese archivo no es tuyo.' });

    const { data: colegas, error: errorColegas } = await admin.rpc('colegas_de', { p_user_id: userId });
    if (errorColegas) throw errorColegas;
    const { data: p, error: errorP } = await admin.from('problemas').select('user_id, titulo, pretension').eq('id', problemaId).maybeSingle();
    if (errorP) throw errorP;
    const suyos = ((colegas ?? []) as (string | { colegas_de: string })[]).map((x) => (typeof x === 'string' ? x : x.colegas_de));
    if (!p || !suyos.includes(p.user_id)) return responder(404, { error: 'El caso no existe o no tenés acceso.' });

    const clave = Deno.env.get('ANTHROPIC_API_KEY');
    if (!clave) return responder(503, { error: 'Falta cargar la clave ANTHROPIC_API_KEY en Supabase.' });
    const bajada = await admin.storage.from('mis-fuentes').download(archivo);
    if (bajada.error || !bajada.data) return responder(404, { error: 'No se encontró el PDF. Volvé a subirlo.' });
    if (bajada.data.size > MAX_BYTES) return responder(413, { error: 'El PDF pesa más de 20 MB.' });
    const bytes = new Uint8Array(await bajada.data.arrayBuffer());
    const { total, paginas } = await leerPaginas(bytes);

    const documento: Anthropic.ContentBlockParam = paginas
      ? { type: 'text', text: `<documento>\n${textoParaLeer(paginas)}\n</documento>` }
      : { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: await hojasEscaneadas(bytes, total) } };
    const tope = await pedirIA(admin, userId, { accion: 'leer_fuente', grupo: null, problemaId });
    if (tope) return responder(429, { error: tope });

    const r = await new Anthropic({ apiKey: clave, maxRetries: 1 }).messages.create(
      {
        model: MODELO,
        max_tokens: 4000,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA_FUENTE } },
        system: INSTRUCCIONES_FUENTE[clase],
        messages: [
          {
            role: 'user',
            content: [
              documento,
              {
                type: 'text',
                text: pedidoDeLectura({
                  caso: taparDocumentos([p.titulo, p.pretension].filter(Boolean).join('\n')).slice(0, 2000),
                  reclamo: texto(cuerpo?.reclamo, 100),
                  articulo: texto(cuerpo?.articulo, 20),
                }),
              },
            ],
          },
        ],
      },
      { signal: AbortSignal.timeout(110_000) },
    );
    const { error: errorUso } = await admin.from('uso_ia').insert({
      user_id: userId,
      tipo: 'fuentes',
      cantidad: 0,
      modelo: r.model,
      tokens_entrada: r.usage.input_tokens,
      tokens_salida: r.usage.output_tokens,
      busquedas_web: 0,
    });
    if (errorUso) console.error('uso_ia', errorUso.message);
    if (r.stop_reason === 'refusal' || r.stop_reason === 'max_tokens') throw new Aviso('La IA no pudo leer este PDF. Completá los datos a mano.');

    const lectura = lecturaControlada(JSON.parse(r.content.map((b) => (b.type === 'text' ? b.text : '')).join('')), paginas);
    const { error: errorLectura } = await admin
      .from('fuente_lecturas')
      .upsert({ archivo, user_id: userId, pasaje: lectura.pasaje, pagina: lectura.pagina });
    if (errorLectura) throw errorLectura;
    return responder(200, { lectura });
  } catch (e) {
    if (e instanceof Aviso) return responder(422, { error: e.message });
    console.error('leer-fuente', e instanceof Error ? e.message : JSON.stringify(e));
    return responder(502, { error: 'No se pudo leer el PDF. Completá los datos a mano o probá de nuevo en un rato.' });
  }
});
