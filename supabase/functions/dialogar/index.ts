// Función del servidor: el diálogo con la IA sobre el análisis o sobre un escrito.
//
//   { accion: 'hablar', problema_id, escrito_id?, pedido, linea?, citadas? }
//     El abogado pregunta, corrige o suma un dato. La IA contesta y propone cambios
//     por párrafo; no toca nada. Con `linea`, habla solo del punto donde está ese
//     renglón del escrito, y `citadas` son las fuentes que se nombran ahí.
//     Responde enseguida con el id del mensaje: la app consulta problema_dialogo.
//     Si hace falta, la IA lee artículos y busca fallos en la Biblioteca antes de
//     contestar. Lo que cita queda entre las fuentes del caso y del escrito.
//   { accion: 'aplicar' | 'deshacer', dialogo_id, indice }
//     Hace o deshace un cambio aceptado en el análisis, sin IA. Los del escrito los
//     hace la app, que es donde el abogado lo está corrigiendo.
//
// El caso se lee entero solo en el primer mensaje. Los que siguen dentro de los cinco
// minutos aprovechan esa lectura, que queda guardada en Anthropic y sale mucho menos.
// Secretos: ANTHROPIC_API_KEY.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { faltaDosPasos, pedirIA } from '../_shared/acceso.ts';
import { conReglasDelAjuste } from '../_shared/ajuste.ts';
import { analisisNumerado, cambiarAnalisis, soloLosPosibles, textoDelAnalisis, type PartesDelAnalisis } from '../_shared/analisis-en-renglones.ts';
import { fuentesDe, HERRAMIENTAS, loLeido, marcasDe, ponerCitas, usarHerramienta } from '../_shared/biblioteca-en-la-charla.ts';
import { bloqueDeDecisiones } from '../_shared/decisiones.ts';
import { bloqueDeFeriados } from '../_shared/feriados.ts';
import { numerar, numerarSegun, prepararCambios, puntoDe, type Cambio, type Numerado } from '../_shared/dialogo.ts';
import {
  bloqueConTexto,
  bloqueDeCitadas,
  bloqueDelPunto,
  datosParaGuardar,
  ESQUEMA_DIALOGO,
  mensajeQueSigue,
  pideLaBiblioteca,
  resumenDeLaCharla,
  SISTEMA_ANALISIS,
  SISTEMA_ESCRITO,
  SISTEMA_PUNTO,
  sigueLaCharla,
  type SalidaDialogo,
} from '../_shared/dialogo-pedido.ts';
import { fueLeida } from '../_shared/fuente-leida.ts';
import { documentosParaRedactar } from '../_shared/lectura.ts';
import { fondoParaLaIA } from '../_shared/plazos-de-fondo.ts';
import { bloqueDeRevision, revisionDelProblema } from '../_shared/revision.ts';
import { entradaConCache } from '../_shared/uso-con-cache.ts';

/** Haiku sale menos, pero en las pruebas dio por contestados rubros que no estaban. */
const MODELO = 'claude-sonnet-5-6';
const MS_DEL_PEDIDO = 200_000;
/** Pasado esto, un mensaje que sigue pensando se cortó. La app usa el mismo tiempo. */
const MINUTOS_PENSANDO = 5;
const LARGO_PEDIDO = 5000;
const LARGO_RELATO = 6000;
const LARGO_NORMA = 1300;
/** Cuántas veces puede ir a la Biblioteca en un mensaje. Casi siempre alcanza con una. */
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

type Fila = {
  id: string;
  user_id: string;
  problema_id: string;
  escrito_id: string | null;
  pedido: string;
  punto: string | null;
  estado: string;
  respuesta: string | null;
  cambios: Cambio[];
  decisiones: Record<string, string>;
  respuestas_ids: string[];
  modelo: string | null;
  created_at: string;
  charla: string | null;
  contexto: string | null;
  texto_inicial: string | null;
  pedido_ia: string | null;
  /** Lo que contestó. Si fue a la Biblioteca, todos los mensajes de esa ida y vuelta. */
  salida: Anthropic.Beta.BetaContentBlockParam[] | Anthropic.Beta.BetaMessageParam[] | null;
};

type Fuente = { id: string; clase: string; cita: string | null; titulo: string; pagina: number | null; pasaje: string | null; regla: string | null; texto: string | null; decision: string | null; fuente_tipo: string | null; fuente_id: string | null };

function citaDe(f: Fuente): string {
  const base = (f.cita || f.titulo).trim();
  return f.pagina ? `${base}, p. ${f.pagina}` : base;
}

const CAMPOS_DEL_PROBLEMA = 'titulo, hechos, pretension, materia, contraparte, estrategia, decisiones, riesgos, contraargumentos, plazo_sugerido, consulta_id, consultas(relato, clientes(tipo))';

/** Lo que la IA necesita del caso, sin las normas ni el texto a corregir. */
async function leerCaso(admin: SupabaseClient, problemaId: string) {
  const { data: p, error } = await admin.from('problemas').select(CAMPOS_DEL_PROBLEMA).eq('id', problemaId).single();
  if (error || !p) throw error ?? new Error('problema');
  const [{ data: docs, error: errorD }, { data: fuentes, error: errorF }, todas, jurisdiccion] = await Promise.all([
    admin.from('consulta_documentos').select('nombre, texto, estado, error, paginas_total, sin_leer').eq('consulta_id', p.consulta_id).order('created_at'),
    admin.from('problema_fuentes').select('id, clase, cita, titulo, pagina, pasaje, regla, texto, decision, fuente_tipo, fuente_id').eq('problema_id', problemaId).order('orden'),
    leerRespuestas(admin, problemaId),
    jurisdiccionDe(admin, problemaId),
  ]);
  if (errorD ?? errorF) throw errorD ?? errorF;
  const hoy = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
  const consulta = p.consultas as unknown as { relato: string | null; clientes: { tipo: string } | null } | null;
  const relato = consulta?.relato?.trim();
  const decisiones = p.decisiones as Record<string, string> | null;
  /** Sin los datos que salieron de la charla que sigue: ya están en los mensajes. */
  const armarCaso = async (yaEnLaCharla: string[] = []) => {
    const respuestas = todas.filter((r) => !yaEnLaCharla.includes(r.id));
    return [
      `El cliente es ${consulta?.clientes?.tipo === 'empresa' ? 'una empresa' : 'una persona'}.`,
      `Problema: ${p.titulo}`,
      p.materia && `Materia: ${p.materia}`,
      p.contraparte && `Contraparte: ${p.contraparte}`,
      p.hechos && `Hechos: ${p.hechos}`,
      p.pretension && `Lo que pide el cliente: ${p.pretension}`,
      `Fecha de hoy: ${hoy}`,
      bloqueDeFeriados(jurisdiccion, hoy),
      bloqueDeRespuestas(respuestas),
      bloqueDeRevision(await revisionDelProblema(admin, problemaId, respuestas)),
      relato && `<relato>\n${recortar(relato, LARGO_RELATO)}\n</relato>`,
      ...documentosParaRedactar(docs ?? []).bloques,
    ]
      .filter(Boolean)
      .join('\n\n');
  };
  return {
    p,
    armarCaso,
    respuestas: todas,
    fuentes: ((fuentes ?? []) as Fuente[]).filter((f) => f.decision !== 'descartada' && fueLeida(f)),
    fallosSacados: ((fuentes ?? []) as Fuente[]).filter((f) => f.decision === 'descartada' && f.fuente_tipo === 'fallo').map((f) => f.fuente_id!),
    decididas: bloqueDeDecisiones(p.estrategia, decisiones),
    partes: { estrategia: p.estrategia, riesgos: p.riesgos, contraargumentos: p.contraargumentos } as PartesDelAnalisis,
  };
}

const CAMPOS_DE_LA_FILA = 'id, user_id, problema_id, escrito_id, pedido, punto, estado, respuesta, cambios, decisiones, respuestas_ids, modelo, created_at, charla, contexto, texto_inicial, pedido_ia, salida';

/** Los mensajes que ya terminaron de esta charla, del más viejo al más nuevo. */
async function anteriores(admin: SupabaseClient, fila: Fila): Promise<Fila[]> {
  let q = admin.from('problema_dialogo').select(CAMPOS_DE_LA_FILA).eq('problema_id', fila.problema_id).eq('estado', 'listo').neq('id', fila.id);
  q = fila.escrito_id ? q.eq('escrito_id', fila.escrito_id) : q.is('escrito_id', null);
  const { data, error } = await q.order('created_at', { ascending: false }).limit(12);
  if (error) throw error;
  return (data as unknown as Fila[]).reverse();
}

const mensajesDe = (salida: NonNullable<Fila['salida']>): Anthropic.Beta.BetaMessageParam[] =>
  salida.length && 'role' in salida[0] ? (salida as Anthropic.Beta.BetaMessageParam[]) : [{ role: 'assistant', content: salida as Anthropic.Beta.BetaContentBlockParam[] }];

/** Lo que trajo la Biblioteca en esos mensajes. */
const resultadosDe = (mensajes: Anthropic.Beta.BetaMessageParam[]) =>
  mensajes.flatMap((m) => (Array.isArray(m.content) ? m.content.flatMap((b) => (b.type === 'tool_result' && typeof b.content === 'string' ? [b.content] : [])) : []));

const CACHE = { type: 'ephemeral' } as const;

/** Guarda la lectura hasta lo último que trajo la Biblioteca. Anthropic acepta cuatro marcas por pedido: esta es la tercera. */
function conMarcaAlFinal(mensajes: Anthropic.Beta.BetaMessageParam[], propios: number): Anthropic.Beta.BetaMessageParam[] {
  const ultimo = mensajes[mensajes.length - 1];
  if (mensajes.length === propios || ultimo.role !== 'user' || typeof ultimo.content === 'string') return mensajes;
  return [...mensajes.slice(0, -1), { ...ultimo, content: ultimo.content.map((b, i, xs) => (i === xs.length - 1 ? ({ ...b, cache_control: CACHE } as typeof b) : b)) }];
}

async function jurisdiccionDe(admin: SupabaseClient, problemaId: string): Promise<string> {
  const { data, error } = await admin.rpc('jurisdiccion_del_problema', { p_problema_id: problemaId });
  if (error) throw error;
  return (data as string | null) ?? 'nac';
}

type FuenteGuardada = { id: string; cita: string; pagina: number | null };

/** Suma al caso lo que se encontró. Lo que ya estaba queda como estaba, con lo que decidió el abogado. */
async function guardarFuentes(admin: SupabaseClient, fila: Fila, halladas: Awaited<ReturnType<typeof fuentesDe>>): Promise<Map<string, FuenteGuardada>> {
  const { data: ultima } = await admin.from('problema_fuentes').select('orden').eq('problema_id', fila.problema_id).order('orden', { ascending: false }).limit(1).maybeSingle();
  const base = (ultima?.orden as number | undefined) ?? 0;
  const filas = [...halladas.values()].map((f, i) => ({ ...f, user_id: fila.user_id, problema_id: fila.problema_id, orden: base + i + 1 }));
  // En los casos viejos, el comentario de un artículo ocupa su clave y la app tiene solo el enlace.
  const { data: previas, error: errorP } = await admin.from('problema_fuentes').select('clave, texto, regla, pasaje').eq('problema_id', fila.problema_id).in('clave', filas.map((f) => f.clave));
  if (errorP) throw errorP;
  const sinLeer = new Set(previas.filter((x) => !fueLeida(x)).map((x) => x.clave as string));
  const claveDe = (clave: string) => (sinLeer.has(clave) ? `${clave}:texto` : clave);
  for (const f of filas) f.clave = claveDe(f.clave);
  const { error } = await admin.from('problema_fuentes').upsert(filas, { onConflict: 'problema_id,clave', ignoreDuplicates: true });
  if (error) throw error;
  const { data, error: errorF } = await admin.from('problema_fuentes').select('id, clave, cita, titulo, pagina').eq('problema_id', fila.problema_id).in('clave', filas.map((f) => f.clave));
  if (errorF) throw errorF;
  return new Map([...halladas].flatMap(([marca, f]): [string, FuenteGuardada][] => {
    const g = data.find((x) => x.clave === claveDe(f.clave));
    return g ? [[marca, { id: g.id, cita: (g.cita || g.titulo).trim(), pagina: g.pagina }]] : [];
  }));
}

async function hablar(admin: SupabaseClient, claude: Anthropic, id: string, linea: number | null, citadas: string[]) {
  const fallar = (mensaje: string) => admin.from('problema_dialogo').update({ estado: 'error', error: mensaje, hecho_at: new Date().toISOString() }).eq('id', id);
  try {
    const { data, error } = await admin.from('problema_dialogo').select(CAMPOS_DE_LA_FILA).eq('id', id).single();
    if (error) throw error;
    const fila = data as unknown as Fila;
    const turnos = await anteriores(admin, fila);
    const ultimo = turnos.findLast((t) => t.charla);
    const mismaLectura = ultimo ? turnos.filter((t) => t.charla === ultimo.charla) : [];
    // Lo que se habló en el medio sobre un punto marcado, que no entró en esa lectura.
    const aparte = ultimo ? turnos.slice(turnos.indexOf(ultimo) + 1) : [];
    const { p, armarCaso, respuestas, fuentes, fallosSacados, decididas, partes } = await leerCaso(admin, fila.problema_id);

    let texto = textoDelAnalisis(partes);
    let usadas: string[] = [];
    if (fila.escrito_id) {
      const { data: e, error: errorE } = await admin.from('problema_escritos').select('texto, fuentes_ids').eq('id', fila.escrito_id).single();
      if (errorE) throw errorE;
      texto = (e.texto as string | null) ?? '';
      usadas = (e.fuentes_ids as string[] | null) ?? [];
    }

    const punto = linea === null || !fila.escrito_id ? null : puntoDe(texto, linea);
    const primero = mismaLectura[0];
    const segun = primero?.texto_inicial ? numerarSegun(primero.texto_inicial, texto) : null;
    const cambiado = segun ? segun.cambiados.reduce((n, x) => n + x.texto.length, 0) / Math.max(1, texto.length) : 1;
    const sigue =
      !punto &&
      !!primero?.contexto &&
      !!segun &&
      mismaLectura.every((t) => t.pedido_ia && t.salida && t.modelo === MODELO) &&
      sigueLaCharla({ ultimoPedido: ultimo!.created_at, ahora: Date.now(), turnos: mismaLectura.length, cambiado }) &&
      // Si en el medio cargó un papel o contestó otra pregunta, se lee todo de nuevo.
      primero.contexto.startsWith(`${await armarCaso([...mismaLectura, ...aparte].flatMap((t) => t.respuestas_ids))}\n\n`);

    let contexto: string;
    let pedido: string;
    let parrafos: Numerado[] | undefined;
    if (sigue) {
      contexto = primero.contexto!;
      parrafos = segun.parrafos;
      pedido = mensajeQueSigue({ pedido: conReglasDelAjuste(fila.pedido), anterior: ultimo!, aparte, cambiados: segun.cambiados, sacados: segun.sacados });
    } else {
      const caso = await armarCaso();
      pedido = [resumenDeLaCharla(turnos), conReglasDelAjuste(fila.pedido)].filter(Boolean).join('\n\n');
      const suyas = fuentes.filter((f) => (fila.escrito_id ? usadas.includes(f.id) : true));
      if (punto) {
        parrafos = punto.parrafos;
        const todos = numerarSegun(texto, texto).parrafos;
        const conTexto = suyas.filter((f) => citadas.includes(f.id)).map((f) => ({ cita: citaDe(f), texto: recortar(f.pasaje || f.regla || f.texto, LARGO_NORMA) }));
        contexto = [caso, bloqueConTexto(conTexto), bloqueDelPunto(todos, punto.parrafos)].filter(Boolean).join('\n\n');
      } else {
        const sugerido = p.plazo_sugerido as { motivo: string | null; de_fondo?: unknown } | null;
        const plazo = [sugerido?.motivo, fondoParaLaIA(sugerido?.de_fondo)].filter(Boolean).join('\n');
        contexto = [
          caso,
          bloqueDeCitadas(suyas.map(citaDe)),
          ...(fila.escrito_id ? [`<escrito>\n${numerar(texto)}\n</escrito>`] : [decididas, plazo && `Plazo según el análisis: ${plazo}`, `<analisis>\n${analisisNumerado(partes)}\n</analisis>`]),
        ]
          .filter(Boolean)
          .join('\n\n');
      }
    }

    const previos: Anthropic.Beta.BetaMessageParam[] = sigue
      ? mismaLectura.flatMap((t, i): Anthropic.Beta.BetaMessageParam[] => [
          { role: 'user', content: i === 0 ? [{ type: 'text', text: contexto, cache_control: CACHE }, { type: 'text', text: t.pedido_ia! }] : [{ type: 'text', text: t.pedido_ia! }] },
          ...mensajesDe(t.salida!),
        ])
      : [];
    const guardar = !punto || pideLaBiblioteca(fila.pedido);
    const mensajes: Anthropic.Beta.BetaMessageParam[] = [
      ...previos,
      {
        role: 'user',
        content: sigue
          ? [{ type: 'text', text: pedido, cache_control: CACHE }]
          : // Lo de un punto se lee una sola vez, salvo que vaya a la Biblioteca: guardarlo saldría más.
            [{ type: 'text', text: contexto, ...(guardar ? { cache_control: CACHE } : {}) }, { type: 'text', text: pedido }],
      },
    ];
    const propios = mensajes.length;
    const signal = AbortSignal.timeout(MS_DEL_PEDIDO);
    let r: Anthropic.Beta.BetaMessage;
    const uso = { modelo: MODELO as string, tokens_entrada: 0, tokens_salida: 0 };
    for (let ida = 0; ; ida++) {
      r = await claude.beta.messages
        .stream(
          {
            model: MODELO,
            max_tokens: 16_000,
            output_config: { effort: 'medium', format: { type: 'json_schema', schema: ESQUEMA_DIALOGO } },
            betas: ['server-side-fallback-2026-07-01', 'thinking-binding-controls-2026-08-01'],
            // Si se publica un cambio de reglas en el medio de una charla, sigue sin lo que había pensado antes.
            thinking: { type: 'adaptive', block_binding: { prefix_mismatch_behavior: 'drop_block' } },
            fallbacks: 'default',
            system: punto ? SISTEMA_PUNTO : fila.escrito_id ? SISTEMA_ESCRITO : SISTEMA_ANALISIS,
            tools: HERRAMIENTAS as unknown as Anthropic.Beta.BetaToolUnion[],
            messages: conMarcaAlFinal(mensajes, propios),
          },
          { signal },
        )
        .finalMessage();
      uso.modelo = r.model;
      uso.tokens_entrada += entradaConCache(r.model, r.usage);
      uso.tokens_salida += r.usage.output_tokens;
      if (r.stop_reason !== 'tool_use' || ida > IDAS_A_LA_BIBLIOTECA) break;
      const pedidos = r.content.flatMap((b) => (b.type === 'tool_use' ? [b] : []));
      const jurisdiccion = await jurisdiccionDe(admin, fila.problema_id);
      const resultados: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      // De a uno: las búsquedas juntas se demoran entre sí y la base corta las que tardan.
      for (const p of pedidos)
        resultados.push({
          type: 'tool_result',
          tool_use_id: p.id,
          content:
            ida === IDAS_A_LA_BIBLIOTECA
              ? 'No se puede buscar más en este mensaje. Contestá con lo que ya tenés y decí qué faltó.'
              : await usarHerramienta(admin, { usuario: fila.user_id, problemaId: fila.problema_id, jurisdiccion, sacados: fallosSacados }, p.name, p.input),
        });
      mensajes.push({ role: 'assistant', content: r.content as Anthropic.Beta.BetaContentBlockParam[] }, { role: 'user', content: resultados });
    }
    const { error: errorUso } = await admin.from('uso_ia').insert({ user_id: fila.user_id, tipo: 'analisis', cantidad: 0, ...uso, busquedas_web: 0 });
    if (errorUso) console.error('uso_ia', errorUso.message);
    // Lo gastado se muestra aunque no haya servido.
    await admin.from('problema_dialogo').update(uso).eq('id', id);
    if (r.stop_reason !== 'end_turn') {
      await fallar(r.stop_reason === 'refusal' ? 'La IA no pudo contestar este mensaje. Probá decirlo de otra manera.' : 'La respuesta quedó cortada. Probá pedir menos cosas juntas.');
      return;
    }

    const s = JSON.parse(r.content.map((b) => (b.type === 'text' ? b.text : '')).join('')) as SalidaDialogo;
    let cambios = s.alcance === 'rehacer' ? [] : prepararCambios(texto, s.cambios, parrafos);
    if (!fila.escrito_id) cambios = soloLosPosibles(partes, cambios);

    // Solo se cita lo que salió de la Biblioteca en esta charla.
    const leido = loLeido(resultadosDe(mensajes));
    const elegidos = (s.fallos ?? []).map((f) => ({ ...f, marca: f.marca.replace(/[[\]\s]/g, '') })).filter((f) => leido.get(f.marca) != null);
    const citadasAca = marcasDe(cambios.map((c) => c.texto).join('\n')).filter((m) => leido.has(m));
    const marcas = [...new Set([...citadasAca, ...elegidos.map((f) => f.marca)])];
    const halladas = await fuentesDe(admin, marcas, leido, elegidos);
    const guardadas = halladas.size ? await guardarFuentes(admin, fila, halladas) : new Map<string, FuenteGuardada>();
    cambios = cambios.map((c) => {
      // Si el cambio no se acepta, el escrito no cita esas fuentes.
      const fuentes = marcasDe(c.texto).flatMap((m) => guardadas.get(m)?.id ?? []).filter((x) => !usadas.includes(x));
      return { ...c, texto: ponerCitas(c.texto, guardadas), motivo: ponerCitas(c.motivo, guardadas), ...(fuentes.length ? { fuentes } : {}) };
    });
    if (fila.escrito_id && citadasAca.length) {
      const nuevas = citadasAca.flatMap((m) => guardadas.get(m)?.id ?? []);
      const { error: errorE } = await admin.from('problema_escritos').update({ fuentes_ids: [...new Set([...usadas, ...nuevas])] }).eq('id', fila.escrito_id);
      if (errorE) console.error('fuentes_ids', errorE.message);
    }
    const fallos = elegidos.flatMap((f) => {
      const g = guardadas.get(f.marca);
      return g ? [{ id: g.id, cita: g.cita, url: halladas.get(f.marca)!.url, lado: f.lado, por_que: f.por_que.trim() }] : [];
    });

    // Un dato que contó acá no se le vuelve a preguntar: queda en el caso, como los demás.
    const nuevos = datosParaGuardar(s, respuestas.map((x) => x.respuesta));
    let respuestas_ids: string[] = [];
    if (nuevos.length) {
      const { data: guardados, error: errorR } = await admin
        .from('problema_respuestas')
        .insert(
          nuevos.map((respuesta, i) => ({
            user_id: fila.user_id,
            problema_id: fila.problema_id,
            pregunta: null,
            respuesta,
            // Como al contestar una pregunta: decir que sale de un documento haría que el escrito lo ofrezca como prueba.
            origen: 'cliente',
            // Lo que no coincide con el caso queda anotado una vez, para decidirlo antes del escrito.
            duda: (i === 0 && recortar(s.contradicciones.join(' '), 490)) || null,
            // El análisis lo tuvo en cuenta solo si se habló del análisis.
            usada_el: fila.escrito_id ? null : new Date().toISOString(),
          })),
        )
        .select('id');
      if (errorR) console.error('problema_respuestas', errorR.message);
      respuestas_ids = (guardados ?? []).map((x) => x.id as string);
    }

    const lectura = punto ? { charla: null } : { charla: sigue ? primero.charla : id, contexto: sigue ? null : contexto, texto_inicial: sigue ? null : texto, pedido_ia: pedido, salida: [...mensajes.slice(propios), { role: 'assistant', content: r.content }] };
    const { error: errorGuardar } = await admin
      .from('problema_dialogo')
      .update({
        estado: 'listo',
        error: null,
        // La app muestra texto común: los asteriscos quedarían a la vista.
        respuesta: ponerCitas(s.respuesta, guardadas).replaceAll('**', '').trim() || 'Listo.',
        contradicciones: s.contradicciones.map((x) => x.trim()).filter(Boolean),
        alcance: s.alcance,
        cambios,
        fallos,
        respuestas_ids,
        hecho_at: new Date().toISOString(),
        ...lectura,
      })
      .eq('id', id);
    if (errorGuardar) throw errorGuardar;
    // Lo que ya no sirve para seguir ninguna charla no se guarda.
    if (!sigue && !punto && turnos.length) {
      const { error: errorLimpiar } = await admin.from('problema_dialogo').update({ charla: null, contexto: null, texto_inicial: null, pedido_ia: null, salida: null }).in('id', turnos.map((t) => t.id));
      if (errorLimpiar) console.error('limpiar', errorLimpiar.message);
    }
  } catch (err) {
    console.error('dialogar', detalleDeError(err), err);
    const tardo = err instanceof Error && /timeout|abort/i.test(`${err.name} ${err.message}`);
    await fallar(tardo ? 'La IA tardó demasiado. Probá de nuevo.' : `No se pudo contestar. Detalle: ${detalleDeError(err)}`);
  }
}

/** Hace o deshace un cambio del análisis. Devuelve por qué no se pudo, o null. */
async function decidirEnElAnalisis(admin: SupabaseClient, fila: Fila, indice: number, deshacer: boolean): Promise<string | null> {
  const cambio = fila.cambios[indice];
  if (!cambio) return 'Ese cambio ya no está.';
  if ((fila.decisiones[String(indice)] === 'aceptado') !== deshacer) return null;
  const { data: p, error } = await admin.from('problemas').select('estrategia, riesgos, contraargumentos, tablero_estado, updated_at').eq('id', fila.problema_id).single();
  if (error) throw error;
  if (p.tablero_estado !== 'listo') return 'El análisis se está haciendo de nuevo. Esperá a que termine.';
  const nuevo = cambiarAnalisis({ estrategia: p.estrategia, riesgos: p.riesgos, contraargumentos: p.contraargumentos }, cambio, deshacer);
  if (!nuevo) return 'Esa parte del análisis cambió después. Volvé a pedirlo.';
  // Si otro lo cambió en el medio, updated_at ya no es el mismo y no se pisa.
  const { data: hecho, error: errorG } = await admin.from('problemas').update(nuevo).eq('id', fila.problema_id).eq('updated_at', p.updated_at).select('id');
  if (errorG) throw errorG;
  if (!hecho.length) return 'El análisis cambió mientras tanto. Probá de nuevo.';
  const { [String(indice)]: _, ...otras } = fila.decisiones;
  const { error: errorD } = await admin.from('problema_dialogo').update({ decisiones: deshacer ? otras : { ...otras, [String(indice)]: 'aceptado' } }).eq('id', fila.id);
  if (errorD) throw errorD;
  return null;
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
  const colegas = await colegasDe(admin, userId);

  if (cuerpo.accion === 'aplicar' || cuerpo.accion === 'deshacer') {
    if (!esUuid(cuerpo.dialogo_id) || !Number.isInteger(cuerpo.indice)) return responder(400, { error: 'Falta el cambio.' });
    const { data: fila } = await admin.from('problema_dialogo').select(CAMPOS_DE_LA_FILA).eq('id', cuerpo.dialogo_id).is('escrito_id', null).in('user_id', colegas).maybeSingle();
    if (!fila) return responder(404, { error: 'Ese mensaje no existe o no es tuyo.' });
    try {
      const motivo = await decidirEnElAnalisis(admin, fila as unknown as Fila, cuerpo.indice as number, cuerpo.accion === 'deshacer');
      return motivo ? responder(409, { error: motivo }) : responder(200, { estado: 'listo' });
    } catch (err) {
      console.error('decidir', detalleDeError(err));
      return responder(500, { error: 'No se pudo cambiar el análisis. Probá de nuevo.' });
    }
  }

  if (cuerpo.accion !== 'hablar') return responder(400, { error: 'Acción desconocida.' });
  const clave = Deno.env.get('ANTHROPIC_API_KEY');
  if (!clave) return responder(503, { error: 'Falta cargar la clave ANTHROPIC_API_KEY en Supabase.' });
  if (!esUuid(cuerpo.problema_id)) return responder(400, { error: 'Falta problema_id.' });
  const problemaId = cuerpo.problema_id;
  const escritoId = esUuid(cuerpo.escrito_id) ? cuerpo.escrito_id : null;
  const pedido = typeof cuerpo.pedido === 'string' ? cuerpo.pedido.trim() : '';
  if (!pedido) return responder(400, { error: 'Escribí qué querés preguntar o corregir.' });
  if (pedido.length > LARGO_PEDIDO) return responder(400, { error: `El mensaje es muy largo: entran ${LARGO_PEDIDO} caracteres.` });
  const linea = Number.isInteger(cuerpo.linea) && (cuerpo.linea as number) >= 0 ? (cuerpo.linea as number) : null;
  const citadas = Array.isArray(cuerpo.citadas) ? cuerpo.citadas.filter(esUuid).slice(0, 30) : [];

  const { data: problema } = await admin.from('problemas').select('id, tablero_estado').eq('id', problemaId).in('user_id', colegas).maybeSingle();
  if (!problema) return responder(404, { error: 'El problema no existe o no es tuyo.' });
  let punto: string | null = null;
  if (escritoId) {
    const { data: e } = await admin.from('problema_escritos').select('estado, texto, presentado_el').eq('id', escritoId).eq('problema_id', problemaId).maybeSingle();
    if (!e) return responder(404, { error: 'El escrito no existe o no es tuyo.' });
    if (e.estado !== 'listo' || !e.texto?.trim()) return responder(409, { error: 'Primero tiene que terminar la redacción.' });
    if (e.presentado_el) return responder(409, { error: 'Ese escrito ya se presentó: no se cambia.' });
    if (linea !== null) {
      punto = puntoDe(e.texto, linea)?.titulo ?? null;
      if (!punto) return responder(409, { error: 'Ese punto ya no está en el escrito. Marcalo de nuevo.' });
    }
  } else if (problema.tablero_estado !== 'listo') return responder(409, { error: 'Primero tiene que terminar el análisis.' });

  // Lo que se cortó sin avisar no traba la charla.
  const limite = new Date(Date.now() - MINUTOS_PENSANDO * 60_000).toISOString();
  await admin.from('problema_dialogo').update({ estado: 'error', error: 'Se cortó antes de contestar. Probá de nuevo.' }).eq('problema_id', problemaId).eq('estado', 'pensando').lt('created_at', limite);
  const { data: nueva, error: errorNueva } = await admin.from('problema_dialogo').insert({ user_id: userId, problema_id: problemaId, escrito_id: escritoId, pedido, punto }).select('id').single();
  if (errorNueva?.code === '23505') return responder(409, { error: 'La IA todavía está contestando el mensaje anterior.' });
  if (errorNueva || !nueva) return responder(500, { error: 'No se pudo mandar el mensaje. Probá de nuevo.' });

  const tope = await pedirIA(admin, userId, { accion: 'dialogar', grupo: null, problemaId });
  if (tope) {
    await admin.from('problema_dialogo').delete().eq('id', nueva.id);
    return responder(429, { error: tope });
  }
  const claude = new Anthropic({ apiKey: clave, maxRetries: 1 });
  const trabajo = hablar(admin, claude, nueva.id, linea, citadas);
  if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(trabajo);
  else await trabajo;
  return responder(202, { id: nueva.id });
});
