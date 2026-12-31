// Función del servidor: contesta el traslado de una medida cautelar contra un acto administrativo.
//
// La app la llama con la sesión del abogado y uno de estos cuerpos:
//
//   { expediente_id, accion: 'leer', consulta_id }
//     Lee los papeles de esa consulta del caso y dice qué hay que contestar, qué
//     no, qué falta y qué páginas de los papeles largos usar. Queda en
//     cautelares.lectura.
//
//   { expediente_id, accion: 'analizar', partes: [id…], notificado }
//     Con lo que confirmó el abogado, arma el mapa: cada fundamento con su
//     respuesta y de dónde sale, los riesgos y lo que hay que decidir.
//
//   { expediente_id, accion: 'redactar' }
//     Redacta con el mapa y lo decidido, y controla el resultado. La app lo
//     guarda con los demás escritos del expediente.
//
// Las tres responden enseguida y siguen en segundo plano; la app mira el estado
// en la tabla cautelares (20270322000000_contestar_cautelares.sql). Las reglas,
// en _shared/cautelar.ts, y las llamadas a la IA, en ia.ts.
//
// Secretos: ANTHROPIC_API_KEY.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { faltaDosPasos, pedirIA } from '../_shared/acceso.ts';
import { leyesNombradas, NORMAS_CAUTELAR, papelesQueFaltan, REGLA_CAUTELAR, type CambiosDeCautelar, type LecturaDeCautelar, type MapaDeCautelar, type PapelLeido } from '../_shared/cautelar.ts';
import { elegirArticulos } from '../_shared/convenios.ts';
import { bloqueDeJurisdiccion, codigoDeJurisdiccion } from '../_shared/jurisdiccion.ts';
import { avisoDeLectura } from '../_shared/lectura.ts';
import { leerDocumentos, reintentarDocumentos } from '../_shared/leer-documentos.ts';
import { numeroOficial, textoDelArticulo, type FuenteDelRecurso } from '../_shared/recursos.ts';
import { notaDeVigencia } from '../_shared/vigencia.ts';
import { Aviso, hacerMapa, leerTraslado, MODELO, redactar, textoParaLasNormas, tiempoRestante, type CtxIA } from './ia.ts';

const MINUTOS_REINTENTO = 7;
/** Si después de leer los papeles queda menos que esto, el pedido va en otra corrida. */
const MS_PARA_PEDIR = 180_000;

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
const esFecha = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function mensajeDe(err: unknown): string {
  if (err instanceof Aviso) return err.message;
  if (tiempoRestante() <= 15_000) return 'Tardó más de lo que permite el servidor. Probá de nuevo.';
  if (err instanceof Anthropic.APIError && /credit|balance|billing/i.test(err.message)) return 'La cuenta de Anthropic no tiene saldo.';
  if (err instanceof Anthropic.RateLimitError) return 'La IA está recibiendo demasiados pedidos. Probá en unos minutos.';
  return 'Se cortó el trabajo. Probá de nuevo.';
}

type Fila = {
  expediente_id: string;
  consulta_id: string;
  estado: string;
  lectura: LecturaDeCautelar | null;
  partes: string[] | null;
  notificado: string | null;
  mapa: MapaDeCautelar | null;
  cambios: CambiosDeCautelar | null;
};
type Ctx = CtxIA & { admin: SupabaseClient; userId: string; token: string; expediente: { id: string; jurisdiccion: string; rol: string | null } };

async function guardar(ctx: Ctx, cambios: Record<string, unknown>) {
  const { error } = await ctx.admin.from('cautelares').update({ error: null, ...cambios }).eq('expediente_id', ctx.expediente.id);
  if (error) throw error;
}

const hoy = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' });

// --- Papeles y normas -------------------------------------------------------------------

async function papelesDe(ctx: Ctx, consultaId: string): Promise<PapelLeido[]> {
  const { data, error } = await ctx.admin.from('consulta_documentos').select('id, nombre, paginas, texto').eq('consulta_id', consultaId).eq('estado', 'listo').order('created_at');
  if (error) throw error;
  // Los que se leyeron antes de guardar por páginas tienen solo el texto.
  return data.map((d) => ({ id: d.id, nombre: d.nombre, paginas: d.paginas?.length ? d.paginas : [d.texto ?? ''] }));
}

type Articulo = { id: string; norma_id: string; numero: string; epigrafe: string | null; texto_vigente: string | null; vigente_segun: string | null; biblioteca_normas: { titulo: string } | null };

/** Leyes nombradas en los papeles de las que se traen artículos, y cuántos de los que tratan lo mismo que el pedido. */
const LEYES = 8;
const NOMBRADOS = 14;
const DEL_CASO = 6;

/** Los artículos de la cautelar, los que nombran los papeles y los que tratan de lo mismo. Siempre en el mismo orden: el mapa guarda sus números. */
async function buscarNormas(ctx: Ctx, l: LecturaDeCautelar, papeles: PapelLeido[]): Promise<FuenteDelRecurso[]> {
  const rige = NORMAS_CAUTELAR[REGLA_CAUTELAR];
  if (ctx.expediente.jurisdiccion !== rige.jurisdiccion) return [];
  const { cautelar, todo } = textoParaLasNormas(l, papeles);
  // El pedido pesa más que el resto de la demanda y el acto.
  const leyes = leyesNombradas(`${cautelar}\n${cautelar}\n${todo}`).slice(0, LEYES);
  const exactos = [...rige.articulos, ...leyes.flatMap((x) => x.articulos.map((n) => `${x.norma}-${n.padStart(3, '0')}`))];
  const normas = [...new Set([...rige.articulos.map((a) => a.replace(/-\d+$/, '')), ...leyes.slice(0, 3).map((x) => x.norma)])];
  const articulos = () => ctx.admin.from('biblioteca_articulos').select('id, norma_id, numero, epigrafe, texto_vigente, vigente_segun, biblioteca_normas(titulo)').eq('derogado', false).order('id').limit(1000);
  const [porId, porNorma] = await Promise.all([articulos().in('id', exactos), articulos().in('norma_id', normas)]);
  if (porId.error ?? porNorma.error) throw porId.error ?? porNorma.error;
  const con = (data: unknown) => (data as Articulo[]).filter((a) => a.texto_vigente);
  const [pedidos, todos] = [con(porId.data), con(porNorma.data)];
  const deId = (id: string) => pedidos.find((a) => a.id === id) ?? [];
  const fijos = rige.articulos.flatMap(deId);
  if (!fijos.length) return [];
  const nombrados = [...new Set(exactos)].slice(rige.articulos.length).flatMap(deId).slice(0, NOMBRADOS);
  const ya = [...fijos, ...nombrados];
  const elegidos = [...ya, ...elegirArticulos(todos.filter((a) => !ya.some((x) => x.id === a.id)), cautelar, DEL_CASO)];
  return elegidos.map((a) => ({
    cita: `${a.biblioteca_normas?.titulo ?? a.norma_id}, art. ${numeroOficial(a.norma_id, a.numero)}`,
    texto: [a.epigrafe, textoDelArticulo(a.texto_vigente!)].filter(Boolean).join('. '),
    vigencia: notaDeVigencia(a),
  }));
}

// --- Los tres pasos ------------------------------------------------------------------------

/** Lee una tanda de páginas por corrida y, cuando están todas, dice qué se contesta. */
async function leer(ctx: Ctx, fila: Fila) {
  const docs = await leerDocumentos(
    { admin: ctx.admin, claude: ctx.claude, anotar: (r) => ctx.anotar(r, 0), mensajeDeError: mensajeDe, seAcaboElTiempo: () => tiempoRestante() <= 0 },
    'consulta_id',
    fila.consulta_id,
  );
  if (!docs || tiempoRestante() < MS_PARA_PEDIR) return seguirEnOtra(ctx);
  const papeles = await papelesDe(ctx, fila.consulta_id);
  if (!papeles.length) throw new Aviso(docs.map((d) => avisoDeLectura(d)).filter(Boolean).join(' ') || 'No hay papeles cargados.');
  const avisos = docs.flatMap((d) => avisoDeLectura({ ...d, sin_leer: d.sin_leer }) ?? []);
  const lectura = await leerTraslado(ctx, papeles, { hoy: hoy(), rol: ctx.expediente.rol, avisos });
  await guardar(ctx, { estado: 'leido', lectura, ...(lectura.notificacion ? { notificado: lectura.notificacion } : {}) });
}

async function seguirEnOtra(ctx: Ctx) {
  const desde = new Date().toISOString();
  await guardar(ctx, { iniciado_at: desde });
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/contestar-cautelar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ctx.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'leer_seguir', expediente_id: ctx.expediente.id, desde }),
        signal: AbortSignal.timeout(6_000),
      });
      await r.body?.cancel();
      // 409: ya la había tomado un pedido anterior cuya respuesta no llegó.
      if (r.ok || r.status === 409) return;
      if (r.status < 500) break;
    } catch (err) {
      console.error('seguirEnOtra', err);
    }
    await new Promise((seguir) => setTimeout(seguir, 2_000));
  }
  throw new Aviso('Se cortó la lectura de los papeles. Lo leído quedó guardado: probá de nuevo y sigue desde ahí.');
}

async function analizar(ctx: Ctx, fila: Fila, firma: string) {
  const papeles = await papelesDe(ctx, fila.consulta_id);
  const fuentes = await buscarNormas(ctx, fila.lectura!, papeles);
  const mapa = await hacerMapa(ctx, { lectura: fila.lectura!, papeles, fuentes, partes: fila.partes, notificado: fila.notificado ?? '', firma, hoy: hoy(), lugar: bloqueDeJurisdiccion(ctx.expediente.jurisdiccion) });
  await guardar(ctx, { estado: 'analizado', mapa, fuentes, cambios: {}, modelo: MODELO });
}

async function hacerEscrito(ctx: Ctx, fila: Fila & { fuentes: FuenteDelRecurso[] | null }) {
  const papeles = await papelesDe(ctx, fila.consulta_id);
  const escrito = await redactar(ctx, { lectura: fila.lectura!, mapa: fila.mapa!, cambios: fila.cambios, papeles, fuentes: fila.fuentes ?? [], notificado: fila.notificado ?? '', lugar: bloqueDeJurisdiccion(ctx.expediente.jurisdiccion) });
  await guardar(ctx, { estado: 'listo', escrito, escrito_id: null });
}

// --- Entrada -----------------------------------------------------------------------------------

const ESTADO = { leer: 'leyendo', leer_seguir: 'leyendo', analizar: 'analizando', redactar: 'redactando' } as const;
type Accion = keyof typeof ESTADO;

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
  if (typeof cuerpo.accion !== 'string' || !Object.hasOwn(ESTADO, cuerpo.accion)) return responder(400, { error: 'Acción desconocida.' });
  const accion = cuerpo.accion as Accion;
  if (!esUuid(cuerpo.expediente_id)) return responder(400, { error: 'Falta el expediente.' });

  const { data: colegas, error: errorColegas } = await admin.rpc('colegas_de', { p_user_id: userId });
  const ids = [userId, ...(errorColegas || !Array.isArray(colegas) ? [] : colegas.map((x: unknown) => (typeof x === 'string' ? x : (x as Record<string, string>).colegas_de)))];
  const { data: exp, error: errorExp } = await admin
    .from('expedientes')
    .select('id, user_id, caso_id, jurisdiccion, rol_cliente, cautelares(expediente_id, consulta_id, estado, lectura, partes, notificado, mapa, fuentes, cambios)')
    .eq('id', cuerpo.expediente_id)
    .in('user_id', ids)
    .maybeSingle();
  if (errorExp) {
    console.error('contestar-cautelar', errorExp.message);
    return responder(500, { error: 'No se pudo abrir el expediente. Probá de nuevo.' });
  }
  if (!exp) return responder(404, { error: 'El expediente no existe o no es tuyo.' });
  const jurisdiccion = codigoDeJurisdiccion(exp.jurisdiccion);
  if (jurisdiccion !== NORMAS_CAUTELAR[REGLA_CAUTELAR].jurisdiccion) return responder(400, { error: 'Por ahora esto funciona con causas contencioso administrativas de Tierra del Fuego. Usá la plantilla.' });
  const previa = (Array.isArray(exp.cautelares) ? exp.cautelares[0] : exp.cautelares) as (Fila & { fuentes: FuenteDelRecurso[] | null }) | null | undefined;

  const ahora = new Date().toISOString();
  let cambios: Record<string, unknown> = { estado: ESTADO[accion], error: null, iniciado_at: ahora };
  if (accion === 'leer') {
    if (!esUuid(cuerpo.consulta_id)) return responder(400, { error: 'Faltan los papeles.' });
    // Los papeles tienen que ser de un caso del mismo dueño que el expediente.
    const { data: consulta } = await admin.from('consultas').select('id').eq('id', cuerpo.consulta_id).eq('caso_id', exp.caso_id).in('user_id', ids).maybeSingle();
    if (!consulta) return responder(404, { error: 'Esos papeles no son de este caso.' });
    cambios = { ...cambios, consulta_id: consulta.id, lectura: null, partes: null, mapa: null, fuentes: null, cambios: {}, escrito: null, escrito_id: null };
  } else if (!previa) return responder(409, { error: 'Primero hay que leer los papeles.' });
  if (accion === 'analizar') {
    const l = previa!.lectura;
    if (!l?.cautelar) return responder(409, { error: 'Falta la demanda con el pedido de la cautelar.' });
    if (papelesQueFaltan(l.papeles).some((x) => x.imprescindible)) return responder(409, { error: 'Falta un papel imprescindible. Subilo y volvé a leer.' });
    const partes = Array.isArray(cuerpo.partes) ? l.partes.map((p) => p.id).filter((id) => (cuerpo.partes as unknown[]).includes(id)) : l.partes.filter((p) => p.sirve).map((p) => p.id);
    cambios = { ...cambios, partes, notificado: esFecha(cuerpo.notificado) ? cuerpo.notificado : null, mapa: null, escrito: null, escrito_id: null };
  }
  if (accion === 'redactar') {
    if (!previa!.mapa || !previa!.lectura) return responder(409, { error: 'Primero hay que analizar el pedido.' });
    cambios = { ...cambios, escrito: null, escrito_id: null };
  }

  // Lo toma un solo pedido: el que crea la fila o el que encuentra una terminada o cortada.
  let fila: Fila & { fuentes: FuenteDelRecurso[] | null };
  const COLUMNAS = 'expediente_id, consulta_id, estado, lectura, partes, notificado, mapa, fuentes, cambios';
  if (!previa) {
    const { data, error } = await admin.from('cautelares').insert({ expediente_id: exp.id, user_id: exp.user_id, ...cambios }).select(COLUMNAS).single();
    if (error) return error.code === '23505' ? responder(409, { error: 'Ya se están leyendo los papeles.' }) : responder(500, { error: 'No se pudo empezar. Probá de nuevo.' });
    fila = data;
  } else {
    let q = admin.from('cautelares').update(cambios).eq('expediente_id', exp.id);
    if (accion === 'leer_seguir') {
      // «desde» es la hora que dejó la corrida anterior: solo la toma una.
      if (typeof cuerpo.desde !== 'string' || Number.isNaN(Date.parse(cuerpo.desde))) return responder(400, { error: 'Falta el trabajo que hay que seguir.' });
      q = q.eq('estado', 'leyendo').eq('iniciado_at', new Date(cuerpo.desde).toISOString());
    } else q = q.or(`estado.in.(leido,analizado,listo,error),iniciado_at.lt.${new Date(Date.now() - MINUTOS_REINTENTO * 60_000).toISOString()}`);
    const { data, error } = await q.select(COLUMNAS);
    if (error) return responder(500, { error: 'No se pudo empezar. Probá de nuevo.' });
    if (!data.length) return responder(409, { error: 'Ya se está trabajando en esta cautelar.' });
    fila = data[0];
  }
  const fallar = async (mensaje: string) => {
    const { error } = await admin.from('cautelares').update({ estado: 'error', error: mensaje }).eq('expediente_id', exp.id);
    if (error) console.error('fallar', error.message);
  };
  if (accion !== 'leer_seguir') {
    const tope = await pedirIA(admin, userId, { accion: `cautelar_${accion}`, grupo: accion === 'leer' ? null : 'analisis', consultaId: fila.consulta_id });
    if (tope) {
      await fallar(tope);
      return responder(429, { error: tope });
    }
  }
  if (accion === 'leer') await reintentarDocumentos(admin, 'consulta_id', fila.consulta_id);

  const ctx: Ctx = {
    admin,
    userId,
    token,
    claude: new Anthropic({ apiKey: clave, maxRetries: 2, timeout: 380_000 }),
    expediente: { id: exp.id, jurisdiccion, rol: exp.rol_cliente },
    anotar: async (m, cantidad) => {
      const { error } = await admin.from('uso_ia').insert({ user_id: userId, tipo: 'analisis', cantidad, modelo: m.model, tokens_entrada: m.usage.input_tokens, tokens_salida: m.usage.output_tokens });
      if (error) console.error('uso_ia', error.message);
    },
  };
  const firma = typeof cuerpo.firma === 'string' ? cuerpo.firma.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
  const trabajo = (accion === 'analizar' ? analizar(ctx, fila, firma) : accion === 'redactar' ? hacerEscrito(ctx, fila) : leer(ctx, fila)).catch(async (err) => {
    console.error(accion, err);
    await fallar(mensajeDe(err));
  });
  if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(trabajo);
  else await trabajo;
  return responder(202, { estado: ESTADO[accion] });
});
