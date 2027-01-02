// Función del servidor: redacta con IA la aclaratoria y la reposición de un expediente.
//
//   { expediente_id, tipo: 'aclaratoria' | 'reposicion', regla, resolucion, pedido, apelacion }
//     Devuelve { sumilla, cuerpo, avisos }. No guarda nada: el escrito lo guarda la
//     app con los demás del expediente. El encabezado y la firma los pone la app.
//
// Está aparte de redactar-escrito porque parte de un expediente, que puede no
// tener consulta ni análisis. Las reglas y las normas, en _shared/recursos.ts.
// Secretos: ANTHROPIC_API_KEY.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { faltaDosPasos, pedirIA } from '../_shared/acceso.ts';
import { elegirArticulos } from '../_shared/convenios.ts';
import { vencimientosDelCaso } from '../_shared/datos-del-caso.ts';
import { bloqueDeJurisdiccion, codigoDeJurisdiccion } from '../_shared/jurisdiccion.ts';
import { documentosParaRedactar } from '../_shared/lectura.ts';
import {
  controlarRecurso,
  ESQUEMA_RECURSOS,
  esRecurso,
  fuentesDelRecurso,
  INSTRUCCIONES_RECURSOS,
  MODELO_RECURSOS,
  numeroOficial,
  pedidoDelRecurso,
  textoDelArticulo,
  tituloDelArticulo,
  type FuenteDelRecurso,
  type TipoRecurso,
} from '../_shared/recursos.ts';
import { bloqueDeFeriados } from '../_shared/feriados.ts';
import { bloqueDeVencimientos } from '../_shared/vencimientos.ts';
import { notaDeVigencia } from '../_shared/vigencia.ts';

/** Artículos del mismo código que se suman por lo que cuenta el abogado (por ejemplo, los de la prueba de testigos). */
const DEL_CASO = 8;
/** El título dice de qué trata el artículo: pesa más que una palabra suelta en uno largo. */
const POR_TITULO = { de: tituloDelArticulo, peso: 2.5 };
/** De los papeles del caso entra menos que en una demanda: el escrito es corto. */
const TOPE_DOCUMENTOS = { documento: 12_000, total: 24_000 };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function responder(estado: number, cuerpo: Record<string, unknown>) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { ...CORS, 'Content-Type': 'application/json' },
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
      // formato inesperado: probar la clave anterior
    }
  }
  const vieja = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!vieja) throw new Error('Falta la clave de servicio de Supabase.');
  return vieja;
}

const esUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);

async function colegasDe(admin: SupabaseClient, userId: string): Promise<string[]> {
  const { data, error } = await admin.rpc('colegas_de', { p_user_id: userId });
  if (error || !Array.isArray(data)) return [userId];
  const ids = data.map((x: unknown) => (typeof x === 'string' ? x : (x as Record<string, string>).colegas_de)).filter(Boolean);
  return ids.length ? ids : [userId];
}

function detalleDeError(err: unknown): string {
  let texto: string;
  if (err instanceof Anthropic.APIError) {
    const cuerpo = err.error as { error?: { type?: string; message?: string } } | undefined;
    const tipo = cuerpo?.error?.type ?? '';
    const mensaje = cuerpo?.error?.message ?? err.message;
    texto = `Anthropic ${err.status ?? ''} ${tipo}: ${mensaje}`;
  } else if (err && typeof err === 'object' && 'message' in err) {
    const e = err as { message: unknown; code?: unknown; name?: unknown };
    texto = `${e.name ?? 'Error'}${e.code ? ` ${e.code}` : ''}: ${String(e.message)}`;
  } else {
    texto = String(err);
  }
  texto = texto.replace(/\s+/g, ' ').trim();
  return texto.length > 400 ? texto.slice(0, 400) + '…' : texto;
}

type Articulo = {
  id: string;
  norma_id: string;
  numero: string;
  epigrafe: string | null;
  texto_vigente: string | null;
  vigente_segun: string | null;
  biblioteca_normas: { titulo: string } | null;
};

/** Los artículos del recurso y los del mismo código que tienen que ver con lo que se plantea. */
async function buscarFuentes(admin: SupabaseClient, tipo: TipoRecurso, regla: unknown, jurisdiccion: string, apelacion: boolean, caso: string): Promise<FuenteDelRecurso[]> {
  const f = fuentesDelRecurso(tipo, regla, jurisdiccion);
  if (!f) return [];
  const { data, error } = await admin
    .from('biblioteca_articulos')
    .select('id, norma_id, numero, epigrafe, texto_vigente, vigente_segun, biblioteca_normas(titulo)')
    .eq('norma_id', f.norma)
    .eq('derogado', false)
    .order('id')
    .limit(1000);
  if (error) throw error;
  const todos = (data as unknown as Articulo[]).filter((a) => a.texto_vigente);
  const fijos = [...f.articulos, ...(apelacion ? (f.apelacion ?? []) : [])].flatMap((id) => todos.find((a) => a.id === id) ?? []);
  // Sin los del recurso, los demás no alcanzan para fundarlo: mejor decir que no hay fuente.
  if (!fijos.length) return [];
  const aparte = new Set([...f.articulos, ...(f.apelacion ?? [])]);
  const elegidos = [...fijos, ...elegirArticulos(todos.filter((a) => !aparte.has(a.id)), caso, DEL_CASO, POR_TITULO)];
  return elegidos.map((a) => ({
    cita: `${a.biblioteca_normas?.titulo ?? a.norma_id}, art. ${numeroOficial(a.norma_id, a.numero)}`,
    texto: [a.epigrafe, textoDelArticulo(a.texto_vigente!)].filter(Boolean).join('. '),
    vigencia: notaDeVigencia(a),
  }));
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

  const cuerpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const texto = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const tipo = cuerpo.tipo;
  const resolucion = texto(cuerpo.resolucion, 12_000);
  const pedido = texto(cuerpo.pedido, 6000);
  const apelacion = tipo === 'reposicion' && cuerpo.apelacion === true;
  if (!esRecurso(tipo)) return responder(400, { error: 'Tipo de escrito desconocido.' });
  if (!esUuid(cuerpo.expediente_id)) return responder(400, { error: 'Falta el expediente.' });
  if (!pedido) return responder(400, { error: 'Contá en pocas palabras qué querés plantear.' });
  const clave = Deno.env.get('ANTHROPIC_API_KEY');
  if (!clave) return responder(503, { error: 'Falta cargar la clave ANTHROPIC_API_KEY en Supabase.' });

  try {
    const { data: exp, error } = await admin
      .from('expedientes')
      .select('id, caso_id, tipo, fuero, rol_cliente, jurisdiccion, casos(consulta_id)')
      .eq('id', cuerpo.expediente_id)
      .in('user_id', await colegasDe(admin, userId))
      .maybeSingle();
    if (error) throw error;
    if (!exp) return responder(404, { error: 'El expediente no existe o no es tuyo.' });

    const [{ data: movimientos, error: errorM }, { data: problemas, error: errorP }, vencimientos] = await Promise.all([
      admin.from('movimientos').select('fecha, tipo, titulo, descripcion').eq('expediente_id', exp.id).order('fecha', { ascending: false }).order('created_at', { ascending: false }).limit(25),
      admin.from('problemas').select('hechos, pretension, consulta_id').eq('caso_id', exp.caso_id).limit(1),
      vencimientosDelCaso(admin, exp.caso_id),
    ]);
    if (errorM ?? errorP) throw errorM ?? errorP;
    const problema = problemas?.[0];
    const consultaId = (exp.casos as unknown as { consulta_id: string | null } | null)?.consulta_id ?? problema?.consulta_id ?? null;
    const { data: docs, error: errorD } = consultaId
      ? await admin.from('consulta_documentos').select('nombre, texto, estado, error, paginas_total, sin_leer').eq('consulta_id', consultaId).order('created_at')
      : { data: [], error: null };
    if (errorD) throw errorD;

    const jurisdiccion = codigoDeJurisdiccion(exp.jurisdiccion);
    const fuentes = await buscarFuentes(admin, tipo, cuerpo.regla, jurisdiccion, apelacion, `${resolucion}\n${pedido}`);
    const documentos = documentosParaRedactar(docs ?? [], TOPE_DOCUMENTOS);

    const tope = await pedirIA(admin, userId, { accion: `redactar_${tipo}`, grupo: 'analisis', consultaId });
    if (tope) return responder(429, { error: tope });

    const claude = new Anthropic({ apiKey: clave, maxRetries: 1 });
    const r = await claude.beta.messages.create(
      {
        model: MODELO_RECURSOS,
        max_tokens: 14_000,
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: ESQUEMA_RECURSOS } },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: INSTRUCCIONES_RECURSOS,
        messages: [
          {
            role: 'user',
            content: pedidoDelRecurso(
              {
                tipo,
                jurisdiccion,
                expediente: exp,
                resolucion,
                pedido,
                apelacion,
                // Del más viejo al más nuevo, como se lee un expediente.
                movimientos: (movimientos ?? []).reverse(),
                hechos: problema?.hechos,
                pretension: problema?.pretension,
                vencimientos: bloqueDeVencimientos(vencimientos),
                documentos: documentos.bloques,
                hoy: new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }),
                fuentes,
              },
              `${bloqueDeJurisdiccion(jurisdiccion)}\n\n${bloqueDeFeriados(jurisdiccion, new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10))}`,
            ),
          },
        ],
      },
      { signal: AbortSignal.timeout(135_000) },
    );
    const termino = r.stop_reason === 'end_turn';
    // Un pedido que no sirvió no descuenta del cupo, pero queda anotado lo que costó.
    const { error: errorUso } = await admin.from('uso_ia').insert({
      user_id: userId,
      tipo: 'analisis',
      cantidad: termino ? 1 : 0,
      modelo: r.model,
      tokens_entrada: r.usage.input_tokens,
      tokens_salida: r.usage.output_tokens,
    });
    if (errorUso) console.error('uso_ia', errorUso.message);
    if (!termino) throw new Error(`stop_reason: ${r.stop_reason}`);

    const escrito = JSON.parse(r.content.map((b) => (b.type === 'text' ? b.text : '')).join('')) as { sumilla: string; cuerpo: string; avisos: string[] };
    const listo = controlarRecurso(escrito, fuentes, `${resolucion}\n${pedido}`);
    return responder(200, { ...listo, avisos: [...listo.avisos, ...documentos.avisos] });
  } catch (err) {
    console.error('redactar-recurso', detalleDeError(err));
    return responder(502, { error: 'La IA no pudo redactar el escrito. Probá de nuevo, o armalo con la plantilla.' });
  }
});
