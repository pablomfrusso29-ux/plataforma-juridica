// Función del servidor: lo que mandó el cliente y la revisión de su contrato.
//
// La app la llama con la sesión del abogado y uno de estos cuerpos:
//
//   { consulta_id, accion: 'leer' }
//     Espera a que los audios estén en texto, lee los PDF, los Word y las fotos, y propone
//     qué pide el cliente, cuál de los papeles es el contrato, de qué tipo es, a
//     quién representa el abogado y qué le preocupa. Queda en contratos.lectura.
//
//   { consulta_id, accion: 'revisar', documentos, tipo, representa, otra_parte, preocupa }
//     Con lo que confirmó el abogado, pone un color a cada cláusula, dice por qué
//     y propone la redacción. Solo cita artículos cargados en la app: una primera
//     llamada los elige del índice y la segunda recibe su texto vigente.
//
// Las dos responden enseguida y siguen en segundo plano; la app mira el estado en
// la tabla contratos (20270315000000_revisar_contratos.sql).
//
// Secretos: ANTHROPIC_API_KEY.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { PDFDocument } from 'npm:pdf-lib@1.17.1';
import { unzipSync } from 'npm:fflate@0.8.4';
import { getDocumentProxy } from 'npm:unpdf@3.1.0';
import { faltaDosPasos, pedirIA } from '../_shared/acceso.ts';
import type { DatosDelContrato, Lectura } from '../_shared/contrato.ts';
import { MIME_WORD, separarAviso, textoDeWord, WordIlegible } from '../_shared/word.ts';
import { Aviso, clasificar, MODELO, revisarTexto, tiempoRestante, transcribirPaginas, una, type CtxIA } from './ia.ts';

const MINUTOS_REINTENTO = 7;
const MAX_PAGINAS = 60;
const MAX_ESCANEADAS = 30;
const PAGINAS_POR_PEDIDO = 4;
const IMAGENES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;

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
function mensajeDe(err: unknown): string {
  if (err instanceof Aviso || err instanceof WordIlegible) return err.message;
  if (tiempoRestante() <= 15_000) return 'Tardó más de lo que permite el servidor. Probá de nuevo.';
  if (err instanceof Anthropic.APIError && /credit|balance|billing/i.test(err.message)) return 'La cuenta de Anthropic no tiene saldo.';
  if (err instanceof Anthropic.RateLimitError) return 'La IA está recibiendo demasiados pedidos. Probá en unos minutos.';
  return 'Se cortó el trabajo. Probá de nuevo.';
}

type Ctx = CtxIA & { consultaId: string; userId: string };

// --- Lectura de los papeles --------------------------------------------------------------

type Documento = { id: string; nombre: string; mime: string; storage_path: string; texto: string | null; estado: string; error: string | null; sin_leer: number[] | null };

/** Con letras suficientes y sin los símbolos sueltos que dejan algunas tipografías. */
function seLee(t: string): boolean {
  const visibles = t.replace(/\s/g, '');
  const letras = visibles.match(/[\p{Script=Latin}\p{N}.,;:()«»"'°º$%/-]/gu)?.length ?? 0;
  return letras >= 200 && letras / visibles.length > 0.9;
}

function aBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Lee un papel y lo deja guardado con las mismas marcas que usa el análisis, para no volver a pagarlo. */
async function leerPapel(ctx: Ctx, d: Documento): Promise<Documento> {
  if (d.estado === 'listo' && d.texto) return d;
  const guardar = async (cambios: Record<string, unknown>) => {
    const { error } = await ctx.admin.from('consulta_documentos').update(cambios).eq('id', d.id);
    if (error) throw error;
    return { ...d, ...cambios } as Documento;
  };
  try {
    const esPdf = d.mime === 'application/pdf';
    const esWord = d.mime === MIME_WORD;
    if (!esPdf && !esWord && !IMAGENES.includes(d.mime)) throw new Aviso('Formato no admitido. Subí un PDF, un Word o una foto en JPG o PNG.');
    const { data: archivo, error } = await ctx.admin.storage.from('documentos').download(d.storage_path);
    if (error || !archivo) throw error ?? new Error('descarga');
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    const paginas: string[] = [];
    if (esPdf) {
      const pdf = await getDocumentProxy(bytes.slice()).catch((err) => {
        throw new Aviso((err as Error)?.name === 'PasswordException' ? 'El PDF tiene contraseña. Guardalo sin contraseña y volvé a subirlo.' : 'El PDF está dañado o no se puede abrir.');
      });
      if (pdf.numPages > MAX_PAGINAS) throw new Aviso(`Tiene ${pdf.numPages} páginas y se leen hasta ${MAX_PAGINAS}. Subí solo el contrato.`);
      for (let n = 1; n <= pdf.numPages; n++) {
        const { items } = await (await pdf.getPage(n)).getTextContent();
        const t = items
          .map((x) => ('str' in x ? x.str + (x.hasEOL ? '\n' : '') : ''))
          .join('')
          .replaceAll('\0', '')
          .replace(/(\p{L})[-\u00AD]\n(\p{Ll})/gu, '$1$2')
          .trim();
        paginas.push(seLee(t) ? t : '');
      }
    } else paginas.push(esWord ? textoDeWord(bytes, unzipSync) : '');
    const faltan = paginas.flatMap((t, i) => (t ? [] : [i + 1]));
    if (faltan.length > MAX_ESCANEADAS) throw new Aviso(`Tiene más de ${MAX_ESCANEADAS} páginas escaneadas. Subí solo el contrato.`);
    const sinLeer: number[] = [];
    if (faltan.length) {
      const original = esPdf
        ? await PDFDocument.load(bytes, { updateMetadata: false }).catch(() => {
            throw new Aviso('El PDF está escaneado y protegido. Guardalo sin protección o subí fotos de las páginas.');
          })
        : null;
      const tandas: number[][] = [];
      for (let i = 0; i < faltan.length; i += PAGINAS_POR_PEDIDO) tandas.push(faltan.slice(i, i + PAGINAS_POR_PEDIDO));
      const transcribir = async (ns: number[]): Promise<void> => {
        let bloque: Anthropic.Beta.BetaContentBlockParam;
        if (original) {
          const parte = await PDFDocument.create();
          for (const p of await parte.copyPages(original, ns.map((n) => n - 1))) parte.addPage(p);
          bloque = { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: aBase64(await parte.save()) } };
        } else bloque = { type: 'image', source: { type: 'base64', media_type: d.mime as 'image/jpeg', data: aBase64(bytes) } };
        const leidas = await transcribirPaginas(ctx, bloque, ns.length);
        for (const [i, n] of ns.entries()) {
          const t = leidas[i];
          if (t === null) sinLeer.push(n);
          else paginas[n - 1] = t;
        }
      };
      for (const r of await Promise.allSettled(tandas.map(transcribir))) if (r.status === 'rejected') throw r.reason;
    }
    if (!paginas.some((t) => t)) throw new Aviso('No se pudo leer texto en el documento.');
    return await guardar({
      paginas,
      paginas_total: paginas.length,
      por_leer: [],
      sin_leer: sinLeer.sort((a, b) => a - b),
      intentos: 0,
      estado: 'listo',
      error: null,
      texto: esPdf ? paginas.map((t, i) => `[Página ${i + 1}${sinLeer.includes(i + 1) ? ': no se pudo leer' : ''}]\n${t}`.trim()).join('\n\n') : paginas[0],
    });
  } catch (err) {
    console.error('leerPapel', err);
    return await guardar({ estado: 'error', error: mensajeDe(err) });
  }
}

/** Los audios los transcribe otra función: acá se esperan. */
async function audiosEnTexto(ctx: Ctx): Promise<{ textos: string[]; avisos: string[] }> {
  const empezo = Date.now();
  for (;;) {
    const { data, error } = await ctx.admin.from('entrevistas').select('titulo, estado, error_mensaje, transcripcion').eq('consulta_id', ctx.consultaId).order('created_at');
    if (error) throw error;
    const enCurso = data.filter((e) => e.estado === 'transcribiendo' || (e.estado === 'pendiente' && Date.now() - empezo < 30_000));
    if (!enCurso.length || tiempoRestante() < 120_000) {
      return {
        textos: data.flatMap((e) => (e.transcripcion?.trim() ? [e.transcripcion as string] : [])),
        avisos: [
          ...data.filter((e) => e.estado === 'error').map((e) => `Un audio no se pudo pasar a texto: ${e.error_mensaje ?? 'probá de nuevo.'}`),
          ...data.filter((e) => e.estado === 'pendiente' || e.estado === 'transcribiendo').map(() => 'Un audio todavía no está en texto y no se tuvo en cuenta.'),
        ],
      };
    }
    await new Promise((seguir) => setTimeout(seguir, 3_000));
  }
}

/** Lo que quedó afuera de cada Word. */
const avisosDeWord = (ds: Documento[]) =>
  ds.flatMap((d) => {
    const { aviso } = d.mime === MIME_WORD ? separarAviso(d.texto!) : { aviso: null };
    return aviso ? [`«${d.nombre}» ${aviso}`] : [];
  });

// --- Qué pide el cliente ----------------------------------------------------------------------

async function papelesDe(ctx: Ctx): Promise<Documento[]> {
  const { data, error } = await ctx.admin.from('consulta_documentos').select('id, nombre, mime, storage_path, texto, estado, error, sin_leer').eq('consulta_id', ctx.consultaId).order('created_at');
  if (error) throw error;
  return data as Documento[];
}

async function leer(ctx: Ctx) {
  const { data: q, error } = await ctx.admin.from('consultas').select('relato, clientes(nombre, tipo)').eq('id', ctx.consultaId).single();
  if (error) throw error;
  const [audios, papeles] = await Promise.all([audiosEnTexto(ctx), papelesDe(ctx).then((ds) => Promise.all(ds.map((d) => leerPapel(ctx, d))))]);
  const cliente = q.clientes as unknown as { nombre: string; tipo: string } | null;
  const leidos = papeles.filter((d) => d.estado === 'listo' && d.texto);
  const avisos = [
    ...audios.avisos,
    ...papeles.filter((d) => d.estado === 'error').map((d) => `«${d.nombre}» no se pudo leer: ${d.error}`),
    ...papeles.filter((d) => d.estado === 'listo' && d.sin_leer?.length).map((d) => `En «${d.nombre}» no se pudieron leer estas hojas: ${d.sin_leer!.join(', ')}.`),
    ...avisosDeWord(leidos),
  ];
  const relato = q.relato?.trim();
  if (!leidos.length && !audios.textos.length && !relato) throw new Aviso(avisos.join(' ') || 'No hay nada para leer.');
  const lectura = await clasificar(ctx, {
    cliente: `«${cliente?.nombre ?? ''}» (${cliente?.tipo === 'empresa' ? 'empresa' : 'persona'})`,
    mensaje: relato ?? '',
    audios: audios.textos,
    documentos: leidos.map((d) => ({ id: d.id, nombre: d.nombre, texto: d.texto! })),
    avisos,
  });
  await guardar(ctx, { estado: 'leido', lectura });
}

// --- La revisión -------------------------------------------------------------------------------

async function revisar(ctx: Ctx, datos: DatosDelContrato, usual: boolean) {
  const papeles = await papelesDe(ctx);
  const elegidos = await Promise.all(datos.documentos.flatMap((id) => papeles.find((d) => d.id === id) ?? []).map((d) => leerPapel(ctx, d)));
  const fallado = elegidos.find((d) => d.estado !== 'listo');
  if (fallado || !elegidos.length) throw new Aviso(fallado ? `«${fallado.nombre}» no se pudo leer: ${fallado.error}` : 'Ese archivo ya no está. Elegí el contrato de nuevo.');
  const avisos = [...elegidos.filter((d) => d.sin_leer?.length).map((d) => `En «${d.nombre}» no se pudieron leer estas hojas: ${d.sin_leer!.join(', ')}. No están revisadas.`), ...avisosDeWord(elegidos)];
  const revision = await revisarTexto(ctx, elegidos.map((d) => (d.mime === MIME_WORD ? separarAviso(d.texto!).texto : d.texto)).join('\n\n'), datos, usual, avisos);
  await guardar(ctx, { estado: 'listo', revision, cambios: {}, modelo: MODELO });
}

async function guardar(ctx: Ctx, cambios: Record<string, unknown>) {
  const { error } = await ctx.admin.from('contratos').update({ error: null, hecho_at: new Date().toISOString(), ...cambios }).eq('consulta_id', ctx.consultaId);
  if (error) throw error;
}

// --- Entrada --------------------------------------------------------------------------------------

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
  const cuerpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const clave = Deno.env.get('ANTHROPIC_API_KEY');
  if (!clave) return responder(503, { error: 'Falta cargar la clave ANTHROPIC_API_KEY en Supabase.' });
  if (!esUuid(cuerpo.consulta_id)) return responder(400, { error: 'Falta consulta_id.' });
  const consultaId = cuerpo.consulta_id;
  const accion = cuerpo.accion;
  if (accion !== 'leer' && accion !== 'revisar') return responder(400, { error: 'Acción desconocida.' });

  const { data: colegas, error: errorColegas } = await admin.rpc('colegas_de', { p_user_id: userId });
  const ids = errorColegas || !Array.isArray(colegas) ? [userId] : colegas.map((x: unknown) => (typeof x === 'string' ? x : (x as Record<string, string>).colegas_de));
  const { data: consulta } = await admin.from('consultas').select('id, user_id, contratos(estado, lectura)').eq('id', consultaId).in('user_id', [userId, ...ids]).maybeSingle();
  if (!consulta) return responder(404, { error: 'No existe o no es tuyo.' });
  const previa = (Array.isArray(consulta.contratos) ? consulta.contratos[0] : consulta.contratos) as { estado: string; lectura: Lectura | null } | null | undefined;

  const datos: DatosDelContrato = {
    documentos: Array.isArray(cuerpo.documentos) ? [...new Set(cuerpo.documentos.filter(esUuid))].slice(0, 30) : [],
    tipo: una(cuerpo.tipo, 120),
    representa: una(cuerpo.representa, 160),
    otra_parte: una(cuerpo.otra_parte, 300),
    preocupa: una(cuerpo.preocupa, 1500),
  };
  if (accion === 'revisar') {
    if (!previa?.lectura) return responder(409, { error: 'Primero hay que leer lo que te mandó.' });
    if (!datos.documentos.length) return responder(400, { error: 'Elegí cuál es el contrato.' });
    if (!datos.representa) return responder(400, { error: 'Elegí a quién representás.' });
  }

  // Lo toma un solo pedido: el que crea la fila o el que encuentra una terminada o cortada.
  const ahora = new Date();
  const fila = { estado: accion === 'leer' ? 'leyendo' : 'revisando', error: null, iniciado_at: ahora.toISOString(), ...(accion === 'revisar' ? { datos } : { lectura: null, datos: null, revision: null, cambios: {} }) };
  if (!previa) {
    const { error } = await admin.from('contratos').insert({ consulta_id: consultaId, user_id: consulta.user_id, ...fila });
    if (error) return error.code === '23505' ? responder(409, { error: 'Ya se está leyendo.' }) : responder(500, { error: 'No se pudo empezar. Probá de nuevo.' });
  } else {
    const limite = new Date(ahora.getTime() - MINUTOS_REINTENTO * 60_000).toISOString();
    const { data: tomada, error } = await admin.from('contratos').update(fila).eq('consulta_id', consultaId).or(`estado.in.(leido,listo,error),iniciado_at.lt.${limite}`).select('consulta_id');
    if (error) return responder(500, { error: 'No se pudo empezar. Probá de nuevo.' });
    if (!tomada?.length) return responder(409, { error: accion === 'leer' ? 'Ya se está leyendo.' : 'El contrato ya se está revisando.' });
  }
  const fallar = async (mensaje: string) => {
    const { error } = await admin.from('contratos').update({ estado: 'error', error: mensaje }).eq('consulta_id', consultaId);
    if (error) console.error('fallar', error.message);
  };
  const tope = await pedirIA(admin, userId, { accion: accion === 'leer' ? 'leer_lo_que_mando' : 'revisar_contrato', grupo: accion === 'leer' ? null : 'analisis', consultaId });
  if (tope) {
    await fallar(tope);
    return responder(429, { error: tope });
  }
  const ctx: Ctx = {
    admin,
    claude: new Anthropic({ apiKey: clave, maxRetries: 2, timeout: 380_000 }),
    consultaId,
    userId,
    // Solo la revisión descuenta del cupo de análisis (cantidad 1).
    anotar: async (m, cantidad) => {
      const { error } = await admin.from('uso_ia').insert({ user_id: userId, tipo: 'analisis', cantidad, modelo: m.model, tokens_entrada: m.usage.input_tokens, tokens_salida: m.usage.output_tokens });
      if (error) console.error('uso_ia', error.message);
    },
  };
  const trabajo = (accion === 'leer' ? leer(ctx) : revisar(ctx, datos, previa!.lectura!.usual)).catch(async (err) => {
    console.error(accion, err);
    await fallar(mensajeDe(err));
  });
  if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(trabajo);
  else await trabajo;
  return responder(202, { estado: fila.estado });
});
