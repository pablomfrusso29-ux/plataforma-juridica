// Función del servidor: analiza una consulta y busca fuentes para cada
// problema jurídico.
//
// La app la llama con la sesión del abogado y uno de estos cuerpos:
//
//   { consulta_id, accion: 'analizar' }
//     Lee lo que contó el cliente (relato escrito y transcripciones de los
//     audios de la consulta) y le pide a Claude uno o varios problemas
//     jurídicos, cada uno con su camino sugerido. Reemplaza los problemas
//     todavía "propuestos"; los aceptados y descartados quedan.
//
//   { problema_id, accion: 'fuentes' }
//     Busca normas, fallos y dictámenes para ese problema en sitios oficiales
//     (búsqueda web del servidor de Anthropic, limitada a esos dominios) y en
//     la biblioteca del abogado. Solo se guardan citas cuyo enlace salió de
//     un resultado real de búsqueda o de la biblioteca: la IA elige entre
//     fragmentos numerados y nunca escribe una URL.
//
// Las dos acciones responden enseguida y siguen en segundo plano; la app
// consulta el estado en la base.
//
// Secretos: ANTHROPIC_API_KEY (Supabase → Edge Functions → Secrets).
// Todo en un único archivo para poder pegarlo en el editor del panel.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const MODELO = 'claude-opus-5-5';
const MINUTOS_REINTENTO = 10;

/**
 * Sitios oficiales donde se buscan fuentes (método de búsqueda de Pablo:
 * norma en fuente oficial, tribunal que resuelve, CSJN, PTN).
 */
const DOMINIOS_OFICIALES = [
  'justierradelfuego.gov.ar', // Poder Judicial de Tierra del Fuego (STJ, acordadas, jurisprudencia)
  'legistdf.gob.ar', // Legislatura de Tierra del Fuego (leyes provinciales)
  'argentina.gob.ar', // Normativa nacional y Procuración del Tesoro
  'infoleg.gob.ar', // InfoLEG
  'saij.gob.ar', // SAIJ
  'boletinoficial.gob.ar', // Boletín Oficial de la Nación
  'csjn.gov.ar', // Corte Suprema de Justicia de la Nación
  'mpf.gob.ar', // Ministerio Público Fiscal (dictámenes de la Procuración General)
];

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

const esUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);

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

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return responder(401, { error: 'Falta la sesión.' });
  const { data: usuario, error: errorUsuario } = await admin.auth.getUser(token);
  if (errorUsuario || !usuario.user) return responder(401, { error: 'La sesión no es válida. Volvé a ingresar.' });
  const userId = usuario.user.id;
  const colegas = await colegasDe(admin, userId);

  let cuerpo: Record<string, unknown> = {};
  try {
    cuerpo = await req.json();
  } catch {
    // cuerpo vacío
  }

  const clave = Deno.env.get('ANTHROPIC_API_KEY');
  if (!clave) return responder(503, { error: 'Falta cargar la clave ANTHROPIC_API_KEY en Supabase.' });
  const claude = new Anthropic({ apiKey: clave, maxRetries: 2, timeout: 140_000 });
  const limite = new Date(Date.now() - MINUTOS_REINTENTO * 60_000).toISOString();

  if (cuerpo.accion === 'analizar' || cuerpo.accion === 'fuentes') {
    const agotado = await cupoAgotado(admin, userId, 'analisis');
    if (agotado) return responder(429, { error: agotado });
  }

  if (cuerpo.accion === 'analizar') {
    if (!esUuid(cuerpo.consulta_id)) return responder(400, { error: 'Falta consulta_id.' });
    const consultaId = cuerpo.consulta_id;
    const { data: consulta } = await admin
      .from('consultas')
      .select('id, relato')
      .eq('id', consultaId)
      .in('user_id', colegas)
      .maybeSingle();
    if (!consulta) return responder(404, { error: 'La consulta no existe o no es tuya.' });

    const { data: audios } = await admin.from('entrevistas').select('estado').eq('consulta_id', consultaId);
    if ((audios ?? []).some((a) => a.estado === 'pendiente' || a.estado === 'transcribiendo')) {
      return responder(409, { error: 'Esperá a que terminen de transcribirse los audios.' });
    }

    const { data: tomada } = await admin
      .from('consultas')
      .update({ analisis_estado: 'generando', analisis_error: null, analisis_iniciado_at: new Date().toISOString() })
      .eq('id', consultaId)
      .or(`analisis_estado.is.null,analisis_estado.in.(listo,error),and(analisis_estado.eq.generando,analisis_iniciado_at.lt.${limite})`)
      .select('id');
    if (!tomada || tomada.length === 0) return responder(409, { error: 'La consulta ya se está analizando.' });
    return enSegundoPlano(analizar(admin, claude, consultaId, userId), 'analizando');
  }

  if (cuerpo.accion === 'fuentes') {
    if (!esUuid(cuerpo.problema_id)) return responder(400, { error: 'Falta problema_id.' });
    const problemaId = cuerpo.problema_id;
    const { data: problema } = await admin
      .from('problemas')
      .select('id')
      .eq('id', problemaId)
      .in('user_id', colegas)
      .maybeSingle();
    if (!problema) return responder(404, { error: 'El problema no existe o no es tuyo.' });

    const { data: tomado } = await admin
      .from('problemas')
      .update({ fuentes_estado: 'buscando', fuentes_error: null, fuentes_iniciado_at: new Date().toISOString() })
      .eq('id', problemaId)
      .or(`fuentes_estado.is.null,fuentes_estado.in.(listas,error),and(fuentes_estado.eq.buscando,fuentes_iniciado_at.lt.${limite})`)
      .select('id');
    if (!tomado || tomado.length === 0) return responder(409, { error: 'Ya se están buscando fuentes para este problema.' });
    return enSegundoPlano(buscarFuentes(admin, claude, problemaId, userId), 'buscando');
  }

  return responder(400, { error: 'Acción desconocida.' });
});

async function enSegundoPlano(trabajo: Promise<unknown>, estado: string) {
  if (typeof EdgeRuntime !== 'undefined') {
    EdgeRuntime.waitUntil(trabajo);
    return responder(202, { estado });
  }
  await trabajo;
  return responder(200, { estado: 'terminado' });
}

function mensajeDeError(err: unknown, accion: string): string {
  if (err instanceof Anthropic.AuthenticationError) {
    return 'Anthropic rechazó la clave. Revisá que ANTHROPIC_API_KEY esté bien cargada en Supabase.';
  }
  if (err instanceof Anthropic.RateLimitError) {
    return 'Anthropic está recibiendo demasiados pedidos. Probá de nuevo en unos minutos.';
  }
  if (err instanceof Anthropic.APIError && /credit|balance|billing/i.test(err.message)) {
    return 'La cuenta de Anthropic no tiene saldo. Cargá crédito en la consola de Anthropic.';
  }
  if (err instanceof Anthropic.PermissionDeniedError || err instanceof Anthropic.NotFoundError) {
    return `La cuenta de Anthropic no tiene acceso a lo que pide ${accion} (modelo ${MODELO} o búsqueda web). Detalle: ${detalleDeError(err)}`;
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return `No se pudo conectar con Anthropic. Probá de nuevo en unos minutos. Detalle: ${detalleDeError(err)}`;
  }
  return `Se cortó ${accion}. Detalle: ${detalleDeError(err)}`;
}

/** La causa real, corta y sin datos de la consulta, para mostrarla en la app. */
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

// --- Análisis de la consulta -------------------------------------------------

const CAMINOS = [
  'intimacion',
  'negociacion_contractual',
  'conciliacion',
  'accion_judicial',
  'contestacion_demanda',
  'tramite_administrativo',
  'otro',
] as const;

const ESQUEMA_ANALISIS = {
  type: 'object',
  additionalProperties: false,
  required: ['resumen', 'problemas'],
  properties: {
    resumen: { type: 'string' },
    problemas: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'titulo',
          'hechos',
          'pretension',
          'camino',
          'por_que_camino',
          'urgencia',
          'plazos',
          'documentos',
          'preguntas',
          'materia',
          'contraparte',
        ],
        properties: {
          titulo: { type: 'string' },
          hechos: { type: 'string' },
          pretension: { type: 'string' },
          camino: { type: 'string', enum: [...CAMINOS] },
          por_que_camino: { type: 'string' },
          urgencia: { type: 'string', enum: ['alta', 'media', 'baja'] },
          plazos: { type: 'string' },
          documentos: { type: 'string' },
          preguntas: { type: 'string' },
          materia: { type: 'string' },
          contraparte: { type: 'string' },
        },
      },
    },
  },
} as const;

type ProblemaIA = {
  titulo: string;
  hechos: string;
  pretension: string;
  camino: (typeof CAMINOS)[number];
  por_que_camino: string;
  urgencia: 'alta' | 'media' | 'baja';
  plazos: string;
  documentos: string;
  preguntas: string;
  materia: string;
  contraparte: string;
};

const INSTRUCCIONES_ANALISIS = `Sos asistente de un estudio jurídico de Tierra del Fuego, Argentina. Escribís en español rioplatense, claro y sin adornos.

Te paso lo que contó un cliente en una consulta: el relato que escribió el abogado y las transcripciones automáticas de audios (audios que el cliente mandó por WhatsApp, grabaciones de la entrevista o resúmenes dictados por el abogado). Las transcripciones pueden tener errores de reconocimiento.

Tu tarea es ordenar la consulta en problemas jurídicos para que el abogado decida qué casos abrir. Un mismo relato puede tener varios problemas (por ejemplo, un despido y además una deuda con un proveedor); separalos solo cuando cada uno pide un camino o una contraparte distinta.

Para cada problema:
- titulo: corto, para reconocerlo en una lista (por ejemplo "Despido sin causa", "Facturas impagas de un proveedor").
- hechos: lo relevante, en orden cronológico, en roles (el cliente, el empleador, la aseguradora), sin agregar nada que no se haya dicho.
- pretension: qué quiere lograr el cliente.
- camino: el primer paso que sugerís, uno de estos:
  intimacion (intimación fehaciente, por ejemplo una carta documento, cuando hace falta constituir en mora, intimar o reclamar antes de demandar),
  negociacion_contractual (negociar con la otra parte, con propuestas de modificación del contrato),
  conciliacion (pedido de conciliación o mediación previa),
  accion_judicial (iniciar directamente una acción judicial),
  contestacion_demanda (el cliente ya fue demandado o le corrieron traslado y hay que contestar),
  tramite_administrativo (reclamo o recurso ante un organismo público),
  otro.
- por_que_camino: en dos o tres oraciones, por qué ese camino y no otro, y qué pasos vendrían después.
- urgencia: alta si puede haber un plazo corriendo o vencido (un traslado, una intimación recibida, una prescripción cercana), media o baja en otro caso.
- plazos: las fechas y plazos que surgen del relato tal como se dijeron, y los que podrían estar corriendo según el camino, aclarando que hay que verificarlos. No calcules fechas de vencimiento.
- documentos: los que el cliente dice tener y los que hay que pedirle.
- preguntas: lo que falta saber para avanzar, contradicciones y palabras que la transcripción pudo haber entendido mal.
- materia: laboral, civil, comercial, familia, administrativo, etc.
- contraparte: frente a quién, por su rol.

En resumen escribí dos o tres oraciones con el panorama general de la consulta.

Reglas que no se negocian:
- No cites normas, artículos, fallos, dictámenes ni doctrina: las fuentes se buscan después, en un paso aparte, con enlace a la fuente oficial. Si el cliente nombra una norma, repetila tal como la dijo.
- Usá solo lo que surge de la consulta. Si algo no se sabe, decilo en preguntas en lugar de suponerlo.
- Usá roles, no nombres de personas, salvo que el nombre sea necesario para entender el problema.
- Si no surge ningún problema jurídico, devolvé la lista vacía y explicalo en el resumen.`;

async function analizar(admin: SupabaseClient, claude: Anthropic, consultaId: string, userId: string) {
  const fallar = (mensaje: string) =>
    admin.from('consultas').update({ analisis_estado: 'error', analisis_error: mensaje }).eq('id', consultaId);
  try {
    const { data: consulta, error } = await admin
      .from('consultas')
      .select('titulo, fecha, relato, clientes(tipo)')
      .eq('id', consultaId)
      .single();
    if (error || !consulta) throw error ?? new Error('consulta');
    const { data: audios } = await admin
      .from('entrevistas')
      .select('titulo, tipo_audio, fecha_entrevista, transcripcion, apuntes')
      .eq('consulta_id', consultaId)
      .eq('estado', 'lista')
      .order('fecha_entrevista');

    const partes: string[] = [];
    const cliente = (consulta.clientes as unknown as { tipo: string } | null)?.tipo === 'empresa' ? 'una empresa' : 'una persona';
    partes.push(`El cliente es ${cliente}. Fecha de la consulta: ${consulta.fecha}.`);
    if (consulta.relato?.trim()) partes.push(`<relato_del_abogado>\n${consulta.relato.trim()}\n</relato_del_abogado>`);
    for (const a of audios ?? []) {
      if (!a.transcripcion?.trim()) continue;
      const tipo =
        a.tipo_audio === 'audio_cliente'
          ? 'Audio que mandó el cliente'
          : a.tipo_audio === 'dictado'
            ? 'Resumen dictado por el abogado'
            : 'Grabación de la entrevista';
      partes.push(
        `<audio tipo="${tipo}" fecha="${a.fecha_entrevista}" titulo="${a.titulo.replace(/"/g, "'")}">\n${a.transcripcion.trim()}\n</audio>`,
      );
      if (a.apuntes?.trim()) partes.push(`<apuntes_del_abogado>\n${a.apuntes.trim()}\n</apuntes_del_abogado>`);
    }
    if (partes.length === 1) {
      await fallar('La consulta está vacía: escribí lo que contó el cliente o subí un audio.');
      return;
    }

    const respuesta = await claude.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: 'high', format: { type: 'json_schema', schema: ESQUEMA_ANALISIS } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: INSTRUCCIONES_ANALISIS,
      messages: [{ role: 'user', content: partes.join('\n\n') }],
    });
    if (respuesta.stop_reason === 'refusal') {
      await fallar('La IA no pudo analizar esta consulta. Probá de nuevo o cargá los problemas a mano.');
      return;
    }
    if (respuesta.stop_reason === 'max_tokens') {
      await fallar('La consulta es muy larga para analizarla de una vez. Probá dividirla en dos consultas.');
      return;
    }
    await registrarUso(admin, userId, 'analisis', { modelo: respuesta.model, usos: [respuesta.usage] });
    const texto = respuesta.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    const salida = JSON.parse(texto) as { resumen: string; problemas: ProblemaIA[] };

    // Reemplazar los problemas todavía propuestos; los aceptados y descartados quedan.
    await admin.from('problemas').delete().eq('consulta_id', consultaId).eq('estado', 'propuesto');
    if (salida.problemas.length > 0) {
      const { error: errorInsert } = await admin.from('problemas').insert(
        salida.problemas.map((p, i) => ({
          user_id: userId,
          consulta_id: consultaId,
          orden: i + 1,
          titulo: p.titulo.trim() || `Problema ${i + 1}`,
          hechos: p.hechos || null,
          pretension: p.pretension || null,
          camino: CAMINOS.includes(p.camino) ? p.camino : 'otro',
          por_que_camino: p.por_que_camino || null,
          urgencia: p.urgencia,
          plazos: p.plazos || null,
          documentos: p.documentos || null,
          preguntas: p.preguntas || null,
          materia: p.materia || null,
          contraparte: p.contraparte || null,
        })),
      );
      if (errorInsert) throw errorInsert;
    }
    const { error: errorGuardar } = await admin
      .from('consultas')
      .update({
        analisis_estado: 'listo',
        analisis_error: null,
        analisis_resumen: salida.resumen,
        analisis_modelo: respuesta.model,
        analizado_at: new Date().toISOString(),
      })
      .eq('id', consultaId);
    if (errorGuardar) throw errorGuardar;
  } catch (err) {
    console.error('analizar', detalleDeError(err), err);
    await fallar(mensajeDeError(err, 'el análisis'));
  }
}

// --- Búsqueda de fuentes -------------------------------------------------------

const INSTRUCCIONES_BUSQUEDA = `Sos asistente de un estudio jurídico de Tierra del Fuego, Argentina. Escribís en español rioplatense.

Buscá fuentes jurídicas para el problema que te paso, con la búsqueda web (limitada a sitios oficiales). Seguí este orden:
1. Norma aplicable: texto vigente en la fuente oficial (InfoLEG, SAIJ, Boletín Oficial, Legislatura de Tierra del Fuego). Prestá atención a modificaciones y derogaciones.
2. Jurisprudencia del tribunal que va a resolver: para Tierra del Fuego, el Poder Judicial provincial (STJ y tribunales inferiores).
3. Corte Suprema de Justicia de la Nación.
4. Dictámenes de la Procuración del Tesoro, si la cuestión es de derecho administrativo.
Buscá a favor y en contra de la posición del cliente.

Después escribí un informe breve: qué fuentes encontraste, qué dice cada una (con cita a los resultados) y qué no encontraste. Nunca menciones una norma, fallo o dictamen que no aparezca en los resultados de búsqueda. Si no encontrás algo, decilo.`;

const ESQUEMA_FUENTES = {
  type: 'object',
  additionalProperties: false,
  required: ['fuentes', 'huecos'],
  properties: {
    fuentes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['ref', 'tipo', 'cita', 'sumario', 'uso', 'voces'],
        properties: {
          ref: { type: 'string' },
          tipo: { type: 'string', enum: ['norma', 'fallo', 'dictamen', 'doctrina', 'otro'] },
          cita: { type: 'string' },
          sumario: { type: 'string' },
          uso: { type: 'string', enum: ['a_favor', 'en_contra', 'contexto'] },
          voces: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    huecos: { type: 'string' },
  },
} as const;

const INSTRUCCIONES_FICHAS = `Sos asistente de un estudio jurídico de Tierra del Fuego, Argentina. Escribís en español rioplatense.

Te paso un problema jurídico, un informe de búsqueda y una lista de fragmentos numerados (W1, W2…) tomados de resultados reales de búsqueda, más fuentes de la biblioteca del abogado (B1, B2…). Armá una ficha por cada fuente útil para el problema:
- ref: el número del fragmento o de la fuente de biblioteca (por ejemplo "W3" o "B1"). Solo podés usar números de la lista.
- tipo: norma, fallo, dictamen, doctrina u otro.
- cita: la cita completa tal como surge del fragmento o de la página (tribunal, carátula, fecha, número de expediente o registro; o número de ley y artículo). Si un dato no surge del fragmento, no lo agregues.
- sumario: qué dice, en dos o tres oraciones, en palabras propias y solo con lo que surge del fragmento.
- uso: a_favor, en_contra o contexto, respecto de la posición del cliente.
- voces: dos a cinco voces temáticas (por ejemplo "Despido", "Intimación fehaciente").

En huecos explicá qué no se encontró y dónde convendría seguir buscando.

Reglas que no se negocian: nunca inventes una fuente, una cita ni un dato. Si el fragmento no alcanza para saber qué dice la fuente, no la incluyas. Si no hay fuentes útiles, devolvé la lista vacía y explicalo en huecos.`;

type Fragmento = { ref: string; url: string; titulo: string; texto: string };

async function buscarFuentes(admin: SupabaseClient, claude: Anthropic, problemaId: string, userId: string) {
  const colegas = await colegasDe(admin, userId);
  const fallar = (mensaje: string) =>
    admin.from('problemas').update({ fuentes_estado: 'error', fuentes_error: mensaje }).eq('id', problemaId);
  try {
    const { data: p, error } = await admin
      .from('problemas')
      .select('titulo, hechos, pretension, camino, por_que_camino, materia, contraparte')
      .eq('id', problemaId)
      .single();
    if (error || !p) throw error ?? new Error('problema');
    const problema = [
      `Problema: ${p.titulo}`,
      p.materia && `Materia: ${p.materia}`,
      p.contraparte && `Contraparte: ${p.contraparte}`,
      p.hechos && `Hechos: ${p.hechos}`,
      p.pretension && `Lo que pide el cliente: ${p.pretension}`,
      `Camino sugerido: ${p.camino}. ${p.por_que_camino ?? ''}`,
      'Jurisdicción: Tierra del Fuego, Argentina.',
    ]
      .filter(Boolean)
      .join('\n');

    // 1. Búsqueda web en sitios oficiales.
    const mensajes: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: problema }];
    const fragmentos: Fragmento[] = [];
    const vistas = new Set<string>();
    let informe = '';
    const usos: Uso[] = [];
    let modeloUsado = MODELO;
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      const r = await claude.beta.messages.create({
        model: MODELO,
        max_tokens: 16000,
        output_config: { effort: 'medium' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: INSTRUCCIONES_BUSQUEDA,
        tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 6, allowed_domains: DOMINIOS_OFICIALES }],
        messages: mensajes,
      });
      usos.push(r.usage);
      modeloUsado = r.model;
      if (r.stop_reason === 'refusal') {
        await fallar('La IA no pudo buscar fuentes para este problema.');
        return;
      }
      for (const b of r.content) {
        if (b.type === 'text') {
          informe += b.text;
          for (const c of b.citations ?? []) {
            if (c.type !== 'web_search_result_location' || !c.url) continue;
            const clave = `${c.url}|${c.cited_text}`;
            if (vistas.has(clave)) continue;
            vistas.add(clave);
            fragmentos.push({ ref: `W${fragmentos.length + 1}`, url: c.url, titulo: c.title ?? '', texto: c.cited_text });
          }
        }
      }
      if (r.stop_reason !== 'pause_turn') break;
      mensajes.push({ role: 'assistant', content: r.content });
    }

    // 2. Biblioteca del abogado (con enlace).
    const { data: biblioteca } = await admin
      .from('fuentes')
      .select('id, tipo, titulo, organismo, fecha, identificador, url, sumario')
      .in('user_id', colegas)
      .order('updated_at', { ascending: false })
      .limit(40);
    const deBiblioteca: Fragmento[] = (biblioteca ?? []).map((f, i) => ({
      ref: `B${i + 1}`,
      url: f.url,
      titulo: f.titulo,
      texto: [f.tipo, f.organismo, f.fecha, f.identificador, f.sumario].filter(Boolean).join(' · '),
    }));

    const todos = [...fragmentos, ...deBiblioteca];
    // La búsqueda ya se hizo: cuenta para el cupo aunque no haya fichas.
    const registrar = (extra: Uso[] = []) => registrarUso(admin, userId, 'fuentes', { modelo: modeloUsado, usos: [...usos, ...extra] });
    if (todos.length === 0) {
      await registrar();
      await admin
        .from('problemas')
        .update({
          fuentes: [],
          fuentes_huecos: 'La búsqueda en sitios oficiales no devolvió resultados citables para este problema. Conviene buscar a mano en los portales oficiales.',
          fuentes_estado: 'listas',
          fuentes_at: new Date().toISOString(),
        })
        .eq('id', problemaId);
      return;
    }

    // 3. Fichas: la IA elige entre fragmentos numerados; la URL la pone el servidor.
    const lista = todos.map((f) => `[${f.ref}] ${f.titulo}\n${f.url}\n${f.texto}`).join('\n\n');
    const r2 = await claude.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: ESQUEMA_FUENTES } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: INSTRUCCIONES_FICHAS,
      messages: [
        {
          role: 'user',
          content: `${problema}\n\n<informe_de_busqueda>\n${informe}\n</informe_de_busqueda>\n\n<fragmentos>\n${lista}\n</fragmentos>`,
        },
      ],
    });
    await registrar([r2.usage]);
    if (r2.stop_reason === 'refusal') {
      await fallar('La IA no pudo armar las fichas de las fuentes.');
      return;
    }
    const salida = JSON.parse(r2.content.map((b) => (b.type === 'text' ? b.text : '')).join('')) as {
      fuentes: { ref: string; tipo: string; cita: string; sumario: string; uso: string; voces: string[] }[];
      huecos: string;
    };
    const porRef = new Map(todos.map((f) => [f.ref, f]));
    const fuentes = salida.fuentes
      .filter((f) => porRef.has(f.ref.trim()))
      .map((f) => {
        const origen = porRef.get(f.ref.trim())!;
        return {
          tipo: f.tipo,
          cita: f.cita,
          url: origen.url,
          titulo_pagina: origen.titulo,
          extracto: origen.ref.startsWith('W') ? origen.texto : null,
          de_biblioteca: origen.ref.startsWith('B'),
          sumario: f.sumario,
          uso: f.uso,
          voces: f.voces,
        };
      });

    const { error: errorGuardar } = await admin
      .from('problemas')
      .update({
        fuentes,
        fuentes_huecos: salida.huecos || null,
        fuentes_estado: 'listas',
        fuentes_error: null,
        fuentes_at: new Date().toISOString(),
      })
      .eq('id', problemaId);
    if (errorGuardar) throw errorGuardar;
  } catch (err) {
    console.error('buscarFuentes', detalleDeError(err), err);
    await fallar(mensajeDeError(err, 'la búsqueda de fuentes'));
  }
}
