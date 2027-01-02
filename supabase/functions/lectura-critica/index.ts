// Función del servidor: la lectura crítica de un escrito, a pedido del abogado.
//
//   { escrito_id, avisos? }
//     La IA lee el escrito entero como si fuera el abogado de la otra parte, con el
//     caso y la Biblioteca a la vista, y marca por dónde lo atacaría. No cambia el
//     escrito. `avisos` es lo que la app ya avisó sin IA, para no repetirlo.
//     Responde enseguida con el id: la app consulta escrito_lecturas.
//
// Lo que se pide y lo que se controla antes de mostrarlo está en
// _shared/lectura-critica.ts. Secretos: ANTHROPIC_API_KEY.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { faltaDosPasos, pedirIA } from '../_shared/acceso.ts';
import { fuentesDe, loLeido, marcasDe, usarHerramienta, type Citable } from '../_shared/biblioteca-en-la-charla.ts';
import { bloqueDeDecisiones } from '../_shared/decisiones.ts';
import { numerar } from '../_shared/dialogo.ts';
import { fueLeida } from '../_shared/fuente-leida.ts';
import { bloqueDeFeriados } from '../_shared/feriados.ts';
import { bloqueDeJurisdiccion } from '../_shared/jurisdiccion.ts';
import { documentosParaRedactar } from '../_shared/lectura.ts';
import {
  bloqueDeAvisados,
  bloqueDeDescartados,
  ESQUEMA_LECTURA,
  HERRAMIENTAS_DE_LECTURA,
  materialDe,
  MINUTOS_LEYENDO,
  prepararPuntos,
  SISTEMA_LECTURA,
  soloLoLeido,
  type PuntoCritico,
  type SalidaLectura,
} from '../_shared/lectura-critica.ts';
import { bloqueDeRecibidos } from '../_shared/papeles.ts';
import { fondoParaLaIA } from '../_shared/plazos-de-fondo.ts';
import { bloqueDeRevision, revisionDelProblema } from '../_shared/revision.ts';
import { entradaConCache } from '../_shared/uso-con-cache.ts';

/** El mismo que redacta y que charla sobre el escrito. */
const MODELO = 'claude-sonnet-5-6';
const MS_DEL_PEDIDO = 360_000;
const LARGO_RELATO = 6000;
/** Los del Código van enteros: lo que sirve para atacar suele estar en el último párrafo. */
const LARGO_NORMA = 2600;
const LARGO_FALLO = 900;
/** Cuántas veces puede ir a la Biblioteca. En cada una puede pedir varias cosas juntas. */
const IDAS_A_LA_BIBLIOTECA = 2;

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;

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

function recortar(t: string | null | undefined, n: number): string {
  const s = (t ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n) + '…' : s;
}

type Respuesta = {
  id: string;
  pregunta: string | null;
  respuesta: string;
  origen: string | null;
  sin_dato: boolean;
  /** Lo que la respuesta no aclara. */
  duda: string | null;
  /** La frase del documento o del audio de donde salió; null si la escribió el abogado. */
  pasaje?: string | null;
  usada_el: string | null;
  updated_at: string;
};
const QUIEN_LO_DIJO: Record<string, string> = {
  cliente: 'lo dijo el cliente',
  documento: 'surge de un documento del caso',
  organismo: 'lo informó el organismo',
  otra_persona: 'lo dijo otra persona',
};
/** Sin la frase copiada, es la palabra del abogado: el papel puede no estar en el caso. */
const quienLoDijo = (r: Respuesta) =>
  r.origen === 'documento' && !r.pasaje ? 'lo escribió el abogado; no digas que hay una constancia ni que se acompaña, salvo que esté entre los documentos del caso' : (QUIEN_LO_DIJO[r.origen ?? ''] ?? 'sin origen');

async function leerRespuestas(admin: SupabaseClient, problemaId: string): Promise<Respuesta[]> {
  const { data, error } = await admin
    .from('problema_respuestas')
    .select('id, pregunta, respuesta, origen, sin_dato, duda, pasaje, usada_el, updated_at')
    .eq('problema_id', problemaId)
    .order('created_at')
    .order('id');
  if (error) throw error;
  return data as Respuesta[];
}

function bloqueDeRespuestas(respuestas: Respuesta[]): string {
  if (!respuestas.length) return '';
  const lineas = respuestas.map((r) => {
    const dato = r.sin_dato ? 'no se pudo saber.' : `${r.respuesta} (${quienLoDijo(r)})${r.duda ? `\nSin aclarar: ${r.duda}` : ''}`;
    return `- ${r.pregunta ? `${r.pregunta}\nRespuesta: ${dato}` : `Dato: ${dato}`}`;
  });
  return `<respuestas_del_abogado>\n${lineas.join('\n')}\n</respuestas_del_abogado>`;
}

type Fuente = {
  id: string;
  clase: string;
  cita: string | null;
  titulo: string;
  pagina: number | null;
  pasaje: string | null;
  regla: string | null;
  texto: string | null;
  posicion: string | null;
  por_que: string | null;
  decision: string | null;
  fuente_tipo: string | null;
  fuente_id: string | null;
};

function citaDe(f: Fuente): string {
  const base = (f.cita || f.titulo).trim();
  return f.pagina ? `${base}, p. ${f.pagina}` : base;
}

async function jurisdiccionDe(admin: SupabaseClient, problemaId: string): Promise<string> {
  const { data, error } = await admin.rpc('jurisdiccion_del_problema', { p_problema_id: problemaId });
  if (error) throw error;
  return (data as string | null) ?? 'nac';
}

/** Las que cita el escrito y las que están en contra van con su texto; de las demás alcanza el título. */
function bloqueDeFuentes(fuentes: Fuente[], citadas: string[]): string {
  if (!fuentes.length) return '';
  const lineas = fuentes.map((f, i) => {
    const conTexto = citadas.includes(f.id) || f.posicion === 'en_contra';
    const lado = f.posicion === 'en_contra' ? ' (en contra del cliente)' : f.posicion === 'a_favor' ? ' (a favor)' : '';
    const dice = f.clase === 'Normativa' ? f.texto || f.regla || f.pasaje : f.pasaje || f.regla || f.texto;
    return [`[caso-${i + 1}] ${citaDe(f)}${lado}${citadas.includes(f.id) ? ' (la cita el escrito)' : ''}`, conTexto && recortar(dice, f.clase === 'Normativa' ? LARGO_NORMA : LARGO_FALLO)].filter(Boolean).join('\n');
  });
  return `<fuentes>\nDe las que van solo con el título no afirmes qué dicen: si hace falta, leelas con las herramientas.\n\n${lineas.join('\n\n')}\n</fuentes>`;
}

const CACHE = { type: 'ephemeral' } as const;

async function leer(admin: SupabaseClient, claude: Anthropic, id: string, userId: string, avisos: string[]) {
  const fallar = (mensaje: string) => admin.from('escrito_lecturas').update({ estado: 'error', error: mensaje, hecho_at: new Date().toISOString() }).eq('id', id);
  const uso = { modelo: MODELO as string, tokens_entrada: 0, tokens_salida: 0 };
  try {
    const { data: fila, error } = await admin
      .from('escrito_lecturas')
      .select('escrito_id, problema_id, problema_escritos(titulo, lado, texto, fuentes_ids), problemas(titulo, hechos, pretension, materia, contraparte, estrategia, decisiones, documentos_recibidos, plazo_sugerido, consulta_id, consultas(relato, clientes(tipo)))')
      .eq('id', id)
      .single();
    if (error) throw error;
    const e = fila.problema_escritos as unknown as { titulo: string; lado: string; texto: string; fuentes_ids: string[] | null };
    const p = fila.problemas as unknown as {
      titulo: string;
      hechos: string | null;
      pretension: string | null;
      materia: string | null;
      contraparte: string | null;
      estrategia: unknown;
      decisiones: Record<string, string> | null;
      documentos_recibidos: string[] | null;
      plazo_sugerido: { motivo: string | null; de_fondo?: unknown } | null;
      consulta_id: string;
      consultas: { relato: string | null; clientes: { tipo: string } | null } | null;
    };
    const [{ data: docs, error: errorD }, { data: todas, error: errorF }, respuestas, jurisdiccion, { data: previas, error: errorP }] = await Promise.all([
      admin.from('consulta_documentos').select('nombre, texto, estado, error, paginas_total, sin_leer').eq('consulta_id', p.consulta_id).order('created_at'),
      admin.from('problema_fuentes').select('id, clase, cita, titulo, pagina, pasaje, regla, texto, posicion, por_que, decision, fuente_tipo, fuente_id').eq('problema_id', fila.problema_id).order('orden'),
      leerRespuestas(admin, fila.problema_id),
      jurisdiccionDe(admin, fila.problema_id),
      admin.from('escrito_lecturas').select('puntos, decisiones').eq('escrito_id', fila.escrito_id).eq('estado', 'listo'),
    ]);
    if (errorD ?? errorF ?? errorP) throw errorD ?? errorF ?? errorP;
    const citadas = e.fuentes_ids ?? [];
    const fuentes = (todas as Fuente[]).filter((f) => f.decision !== 'descartada' && fueLeida(f));
    const sacados = (todas as Fuente[]).filter((f) => f.decision === 'descartada' && f.fuente_tipo === 'fallo').map((f) => f.fuente_id!);
    const descartados = (previas as { puntos: PuntoCritico[]; decisiones: Record<string, string> }[]).flatMap((x) => x.puntos.filter((_, i) => x.decisiones[String(i)] === 'descartado').map((y) => y.titulo));
    const plazo = [p.plazo_sugerido?.motivo, fondoParaLaIA(p.plazo_sugerido?.de_fondo)].filter(Boolean).join('\n');
    const relato = p.consultas?.relato?.trim();

    const hoy = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
    const contexto = [
      `Escrito: ${e.titulo}. Lo presenta ${e.lado === 'administracion' ? 'la administración (el organismo público)' : `el particular (${p.consultas?.clientes?.tipo === 'empresa' ? 'una empresa' : 'una persona'})`}.`,
      `Fecha de hoy: ${hoy}`,
      `<escrito>\n${numerar(e.texto)}\n</escrito>`,
      `<caso>\n${[
        `Problema: ${p.titulo}`,
        p.materia && `Materia: ${p.materia}`,
        p.contraparte && `Contraparte: ${p.contraparte}`,
        p.hechos && `Hechos: ${p.hechos}`,
        p.pretension && `Lo que pide el cliente: ${p.pretension}`,
        bloqueDeJurisdiccion(jurisdiccion),
        bloqueDeFeriados(jurisdiccion, hoy),
        bloqueDeRespuestas(respuestas),
        bloqueDeRevision(await revisionDelProblema(admin, fila.problema_id, respuestas)),
        bloqueDeDecisiones(p.estrategia, p.decisiones),
        plazo && `Plazo según el análisis: ${plazo}`,
        bloqueDeRecibidos(p.documentos_recibidos),
        relato && `<relato>\n${recortar(relato, LARGO_RELATO)}\n</relato>`,
        ...documentosParaRedactar(docs ?? []).bloques,
      ]
        .filter(Boolean)
        .join('\n\n')}\n</caso>`,
      bloqueDeFuentes(fuentes, citadas),
      bloqueDeAvisados(avisos),
      bloqueDeDescartados([...new Set(descartados)]),
    ]
      .filter(Boolean)
      .join('\n\n');

    // La lectura se guarda por cinco minutos: cuando vuelve de la Biblioteca no se paga entera de nuevo.
    const mensajes: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: [{ type: 'text', text: contexto, cache_control: CACHE }] }];
    const traido: string[] = [];
    const signal = AbortSignal.timeout(MS_DEL_PEDIDO);
    let r: Anthropic.Beta.BetaMessage;
    for (let ida = 0; ; ida++) {
      r = await claude.beta.messages
        .stream(
          {
            model: MODELO,
            max_tokens: 24_000,
            output_config: { effort: 'medium', format: { type: 'json_schema', schema: ESQUEMA_LECTURA } },
            betas: ['server-side-fallback-2026-07-01'],
            thinking: { type: 'adaptive' },
            fallbacks: 'default',
            system: SISTEMA_LECTURA,
            tools: HERRAMIENTAS_DE_LECTURA as unknown as Anthropic.Beta.BetaToolUnion[],
            messages: mensajes,
          },
          { signal },
        )
        .finalMessage();
      uso.modelo = r.model;
      uso.tokens_entrada += entradaConCache(r.model, r.usage);
      uso.tokens_salida += r.usage.output_tokens;
      if (r.stop_reason !== 'tool_use' || ida > IDAS_A_LA_BIBLIOTECA) break;
      const resultados: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      // De a uno: las búsquedas juntas se demoran entre sí y la base corta las que tardan.
      for (const b of r.content) {
        if (b.type !== 'tool_use') continue;
        const content =
          ida === IDAS_A_LA_BIBLIOTECA
            ? 'No se puede buscar más. Contestá con lo que ya tenés y no nombres lo que no leíste.'
            : await usarHerramienta(admin, { usuario: userId, problemaId: fila.problema_id, jurisdiccion, sacados }, b.name, b.input);
        traido.push(content);
        resultados.push({ type: 'tool_result', tool_use_id: b.id, content });
      }
      mensajes.push({ role: 'assistant', content: r.content as Anthropic.Beta.BetaContentBlockParam[] }, { role: 'user', content: resultados });
    }
    if (r.stop_reason !== 'end_turn') {
      await fallar(r.stop_reason === 'refusal' ? 'La IA no pudo leer este escrito.' : 'La lectura quedó cortada. Probá de nuevo.');
      return;
    }

    const s = JSON.parse(r.content.map((b) => (b.type === 'text' ? b.text : '')).join('')) as SalidaLectura;
    const citables = new Map<string, Citable>(fuentes.map((f, i) => [`caso-${i + 1}`, { cita: (f.cita || f.titulo).trim(), pagina: f.pagina }]));
    const leido = loLeido(traido);
    const marcas = marcasDe(s.puntos.flatMap((x) => [x.titulo, x.ataque, x.sugerencia]).join('\n')).filter((m) => leido.has(m));
    if (marcas.length) for (const [marca, f] of await fuentesDe(admin, marcas, leido, [])) citables.set(marca, f);
    const material = [contexto, ...traido];
    const puntos = prepararPuntos(e.texto, s.puntos, citables, material);
    if (puntos.length < s.puntos.length) console.log('lectura-critica', id, `${s.puntos.length} puntos, quedan ${puntos.length}`);
    const resumen = soloLoLeido(s.resumen.replace(/\s?\[[a-z]+(-[a-z0-9]+)+\]/g, ''), materialDe(material)).replaceAll('**', '');
    const { error: errorG } = await admin
      .from('escrito_lecturas')
      .update({ estado: 'listo', error: null, puntos, resumen: resumen || (puntos.length ? 'Empezá por el primero.' : 'No encontré un punto débil de peso.'), hecho_at: new Date().toISOString() })
      .eq('id', id);
    if (errorG) throw errorG;
  } catch (err) {
    console.error('lectura-critica', detalleDeError(err));
    const tardo = err instanceof Error && /timeout|abort/i.test(`${err.name} ${err.message}`);
    await fallar(tardo ? 'La IA tardó demasiado. Probá de nuevo.' : `No se pudo hacer la lectura. Detalle: ${detalleDeError(err)}`);
  } finally {
    // Lo gastado se registra aunque no haya servido.
    if (uso.tokens_entrada) {
      const { error } = await admin.from('uso_ia').insert({ user_id: userId, tipo: 'analisis', cantidad: 0, ...uso, busquedas_web: 0 });
      if (error) console.error('uso_ia', error.message);
      await admin.from('escrito_lecturas').update(uso).eq('id', id);
    }
  }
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
  if (!esUuid(cuerpo.escrito_id)) return responder(400, { error: 'Falta el escrito.' });
  const clave = Deno.env.get('ANTHROPIC_API_KEY');
  if (!clave) return responder(503, { error: 'Falta cargar la clave ANTHROPIC_API_KEY en Supabase.' });
  const avisos = (Array.isArray(cuerpo.avisos) ? cuerpo.avisos : []).flatMap((x) => (typeof x === 'string' && x.trim() ? [recortar(x, 500)] : [])).slice(0, 40);

  const { data: e } = await admin.from('problema_escritos').select('problema_id, estado, texto, presentado_el').eq('id', cuerpo.escrito_id).in('user_id', await colegasDe(admin, userId)).maybeSingle();
  if (!e) return responder(404, { error: 'El escrito no existe o no es tuyo.' });
  if (e.estado !== 'listo' || !e.texto?.trim()) return responder(409, { error: 'Primero tiene que terminar la redacción.' });
  if (e.presentado_el) return responder(409, { error: 'Ese escrito ya se presentó.' });

  // La que se cortó sin avisar no traba las que siguen.
  const limite = new Date(Date.now() - MINUTOS_LEYENDO * 60_000).toISOString();
  await admin.from('escrito_lecturas').update({ estado: 'error', error: 'Se cortó antes de terminar. Probá de nuevo.' }).eq('escrito_id', cuerpo.escrito_id).eq('estado', 'leyendo').lt('created_at', limite);
  const { data: nueva, error } = await admin.from('escrito_lecturas').insert({ user_id: userId, problema_id: e.problema_id, escrito_id: cuerpo.escrito_id }).select('id').single();
  if (error?.code === '23505') return responder(409, { error: 'La IA ya está leyendo este escrito.' });
  if (error || !nueva) return responder(500, { error: 'No se pudo empezar la lectura. Probá de nuevo.' });

  const tope = await pedirIA(admin, userId, { accion: 'lectura-critica', grupo: null, problemaId: e.problema_id });
  if (tope) {
    await admin.from('escrito_lecturas').delete().eq('id', nueva.id);
    return responder(429, { error: tope });
  }
  const trabajo = leer(admin, new Anthropic({ apiKey: clave, maxRetries: 1 }), nueva.id, userId, avisos);
  if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(trabajo);
  else await trabajo;
  return responder(202, { id: nueva.id });
});
