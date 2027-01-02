// Función del servidor: redacta los escritos del recorrido en cinco pasos.
//
//   { problema_id, accion: 'redactar', tipo, lado, paso?, indicaciones?, liquidacion?, tanda? }
//     Redacta el proyecto con los hechos, las fuentes del análisis, la guía de
//     la materia y el texto de sus artículos. Las normas de la guía que cita se
//     suman a las fuentes del problema. La liquidación viene calculada por la app.
//     `tanda`: 'primera' o 'segunda' si se piden dos demandas juntas (_shared/tanda.ts).
//   { escrito_id, accion: 'redactar_seguir', desde }
//     Sigue un escrito que no entró en una corrida.
//   { problema_id, accion: 'datos_escenarios' }
//     Lee lo que pide la demanda laboral y lo que dice la empresa, para el cuadro
//     de cuánto se arriesga. Es solo para el abogado: no llega al escrito.
//   { problema_id, accion: 'datos_liquidacion' }
//     Lee del caso las fechas, los montos y los horarios para la liquidación
//     laboral. No calcula ni guarda nada: la cuenta la hace la app.
//   { problema_id, accion: 'datos_estimado' }
//     Lo mismo en un caso de familia, para estimar cuánto se puede pedir.
//
// Está aparte de analizar-consulta para no cambiar la app publicada mientras se
// prueba. Cuando el recorrido la reemplace, se borra «redactar» de allá.
// Secretos: ANTHROPIC_API_KEY.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { fondoParaLaIA } from '../_shared/plazos-de-fondo.ts';
import { avisosDeRevision, bloqueDeRevision, revisionDelProblema } from '../_shared/revision.ts';
import { faltaDosPasos, pedirIA } from '../_shared/acceso.ts';
import { articulosDeConvenios, vencimientosDelCaso } from '../_shared/datos-del-caso.ts';
import { avisosDelCuadro, bloqueDelCuadro, fuenteDelCuadro, sacarMarcas, type CambiosDelCuadro, type Cuadro } from '../_shared/cuadro.ts';
import { bloqueDeDecisiones } from '../_shared/decisiones.ts';
import { bloqueDeEstrategia, reclamosAparte, reclamosDelEscrito } from '../_shared/estrategia-del-escrito.ts';
import { guiasDelTipo } from '../_shared/tipos-de-demanda.ts';
import { avisoDeNormasDeBase, bloqueDeNormasDeBase, normasDeBase, type NormaDeBase } from '../_shared/normas-de-base.ts';
import { articulosDeCautelar, bloqueDeFamilia } from '../_shared/demanda-de-familia.ts';
import { bloqueDeEntrevistas } from '../_shared/entrevistas.ts';
import { avisoDeHijoMayor, bloqueDeFallos, EMPIEZA_LO_RESUELTO, loResuelto, paginaDeLaCita, type Resuelto } from '../_shared/fallos-a-favor.ts';
import { ARTICULO_DE_HABILITACION, bloqueDeFeria } from '../_shared/feria.ts';
import { bloqueDeDefensas, llevaDefensas } from '../_shared/defensas.ts';
import { MODELO_DE_ESCRITOS } from '../_shared/modelo-de-escritos.ts';
import { notaDeVigencia, REGLA_DE_VIGENCIA } from '../_shared/vigencia.ts';
import { ESQUEMA_ESTIMADO, INSTRUCCIONES_ESTIMADO, PREGUNTA_ESTIMADO } from '../_shared/estimado.ts';
import { ESQUEMA_ESCENARIOS, INSTRUCCIONES_ESCENARIOS } from '../_shared/escenarios.ts';
import { avisoDeGuias, bloqueDeJurisdiccion, bloqueDeJuzgado, codigoDeJurisdiccion, COSTAS, guiasDeLaJurisdiccion } from '../_shared/jurisdiccion.ts';
import { avisoDeIncompleto, hastaDondeSirve, llegoAlFinal, partesQueFaltan } from '../_shared/completo.ts';
import { ARTICULOS_DE_TASA, BLOQUE_DE_TASA, llevaTasa } from '../_shared/tasa.ts';
import { bloqueDeRecibidos } from '../_shared/papeles.ts';
import { documentosParaRedactar } from '../_shared/lectura.ts';
import { fueLeida } from '../_shared/fuente-leida.ts';
import { armarPedido, esperaDeLaTanda, leerTanda, type Parte, type Tanda } from '../_shared/tanda.ts';
import { entradaConCache } from '../_shared/uso-con-cache.ts';
import { bloqueDeFeriados } from '../_shared/feriados.ts';
import { bloqueDeVencimientos } from '../_shared/vencimientos.ts';

const MODELO_DATOS = 'claude-haiku-5-5';
const FIN_DE_LA_CORRIDA = Date.now() + 385_000;
const tiempoRestante = () => FIN_DE_LA_CORRIDA - Date.now();
const seAcaboElTiempo = () => tiempoRestante() <= 0;
const MS_PARA_PASAR = 10_000;
/**
 * Lo más que puede escribir la IA en una corrida, contando lo que razona. A unas
 * 105 por segundo entra justo antes del corte por tiempo. Más bajo obliga a otro
 * pedido, que relee todo; más alto corta por tiempo y no deja registrado el consumo.
 */
const TOPE_DE_SALIDA = 38_000;

const fetchConLimite: typeof fetch = (entrada, opciones) => {
  if (seAcaboElTiempo()) return Promise.reject(new DOMException('Se acabó el tiempo de la corrida.', 'TimeoutError'));
  const limite = AbortSignal.timeout(Math.max(1, tiempoRestante()));
  const signal = opciones?.signal ? AbortSignal.any([opciones.signal, limite]) : limite;
  return fetch(entrada, { ...opciones, signal });
};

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

type Guia = { jurisdiccion: string; materia: string; titulo: string; alias: string[]; articulos: string[]; contenido: string; local?: boolean };

async function guiasVigentes(admin: SupabaseClient): Promise<Guia[]> {
  const { data, error } = await admin
    .from('guias_materia')
    .select('jurisdiccion, materia, titulo, alias, articulos, contenido')
    .eq('estado', 'vigente')
    .order('materia');
  if (error) console.error('guias_materia', error.message);
  return (data ?? []) as Guia[];
}

/** Los artículos que nombra un texto: «245», «92 bis» y también los de «231 a 233». */
function articulosNombrados(texto: string): Set<string> {
  const n = new Set<string>(texto.match(/\d+( (bis|ter|quater))?/g));
  for (const [, desde, hasta] of texto.matchAll(/arts?\. (\d+) a (\d+)/g)) for (let i = Number(desde); i <= Number(hasta); i++) n.add(String(i));
  return n;
}

/** Lo nombra la parte del empleador, pero también le sirve al trabajador: no se presume la renuncia (LCT, art. 58). */
const PARA_LOS_DOS = ['ley-nac-20744-058'];

/** En la demanda de una persona sobra lo que la guía dice para el empleador, con los artículos que nombra solo ahí. */
function sinParteDelEmpleador(g: Guia): Guia {
  const parte = /\n### Si el cliente es el empleador\n[\s\S]*?(?=\n#{2,3} )/.exec(g.contenido)?.[0];
  if (!parte) return g;
  const contenido = g.contenido.replace(parte, () => '');
  const quedan = articulosNombrados(contenido);
  const suyos = articulosNombrados(parte);
  const articulos = g.articulos.filter((id) => {
    const m = /-0*(\d+)(?:-(bis|ter|quater))?$/.exec(id);
    const numero = m ? [m[1], m[2]].filter(Boolean).join(' ') : '';
    return PARA_LOS_DOS.includes(id) || quedan.has(numero) || !suyos.has(numero);
  });
  return { ...g, contenido, articulos };
}

function bloqueDeGuias(guias: Guia[]): string {
  return guias.map((g) => `<guia materia="${g.materia}" titulo="${g.titulo}">\n${g.contenido}\n</guia>`).join('\n\n');
}

async function pedirHastaElTope(claude: Anthropic, pedido: Parameters<Anthropic['beta']['messages']['stream']>[0]) {
  const tope = AbortSignal.timeout(Math.max(1, tiempoRestante() - MS_PARA_PASAR));
  const corriente = claude.beta.messages.stream(pedido, { signal: tope });
  try {
    const mensaje = await corriente.finalMessage();
    return { mensaje, entera: mensaje.stop_reason === 'max_tokens' ? null : mensaje };
  } catch (err) {
    if (!tope.aborted && !seAcaboElTiempo()) throw err;
    return { mensaje: corriente.currentMessage ?? null, entera: null };
  }
}

async function pedirOtraCorrida(token: string, cuerpo: Record<string, unknown>): Promise<boolean> {
  let motivo = '';
  do {
    try {
      const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/redactar-escrito`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(6_000),
      });
      await r.body?.cancel();
      // 409: ya la había tomado un pedido anterior cuya respuesta no llegó.
      if (r.ok || r.status === 409) return true;
      motivo = `respondió ${r.status}`;
      if (r.status < 500) break;
    } catch (err) {
      motivo = detalleDeError(err);
    }
    await new Promise((seguir) => setTimeout(seguir, 2_000));
  } while (!seAcaboElTiempo());
  console.error('pedirOtraCorrida', motivo);
  return false;
}

type Lado = 'particular' | 'administracion';

const REDACCIONES: Record<string, { titulo: string; lados: Lado[]; estructura: string; reglas?: string }> = {
  'carta-documento': {
    titulo: 'Carta documento o telegrama',
    lados: [],
    estructura: 'Texto corrido y breve, apto para carta documento o telegrama: remitente y destinatario, hechos en una o dos oraciones, intimación concreta con plazo y apercibimiento, reserva de derechos. Sin citas largas.',
  },
  nota: {
    titulo: 'Nota',
    lados: [],
    estructura: 'Lugar y fecha, destinatario, referencia, cuerpo en párrafos cortos (motivo, hechos, pedido), saludo y firma.',
  },
  'reclamo-administrativo': {
    titulo: 'Reclamo administrativo',
    lados: ['particular'],
    estructura: 'Encabezado al órgano competente, presentación y domicilio, objeto, hechos, derecho (solo fuentes de la lista), prueba que se ofrece y acompaña, petitorio.',
  },
  descargo: {
    titulo: 'Descargo',
    lados: ['particular'],
    estructura: 'Encabezado con el expediente, presentación, objeto, respuesta a cada imputación, defensas (formales y de fondo), prueba, petitorio.',
  },
  'recurso-reconsideracion': {
    titulo: 'Recurso de reconsideración',
    lados: ['particular'],
    estructura: 'Encabezado al órgano que dictó el acto, presentación, acto que se recurre y fecha de notificación, procedencia formal y plazo, agravios uno por uno, derecho, prueba, petitorio (revocación; en subsidio, jerárquico si corresponde).',
  },
  'recurso-jerarquico': {
    titulo: 'Recurso jerárquico',
    lados: ['particular'],
    estructura: 'Encabezado, presentación, acto recurrido y notificación, procedencia formal y plazo, agravios, derecho, prueba, petitorio.',
  },
  'apelacion-sancion': {
    titulo: 'Apelación judicial contra una sanción administrativa',
    lados: ['particular'],
    estructura: 'Encabezado a la autoridad que sancionó, para ante el juzgado competente; presentación y domicilio; resolución apelada y fecha de notificación; admisibilidad (vía, plazo y, si es multa, depósito previo con su comprobante); si el plazo es discutible, por qué corresponde tenerla por presentada en término; agravios fundados uno por uno, con el monto en subsidio; derecho; prueba, con la que se ofreció y no se produjo; petitorio (conceder el recurso y elevar, revocar y devolver el depósito; en subsidio, reducir).',
  },
  'recurso-revision': {
    titulo: 'Recurso de revisión',
    lados: ['particular'],
    estructura: 'Encabezado, presentación, acto firme que se pide revisar, causal concreta de revisión y cuándo se conoció, fundamentos, prueba nueva, petitorio.',
  },
  impugnacion: {
    titulo: 'Impugnación de preadjudicación o dictamen de evaluación',
    lados: ['particular'],
    estructura: 'Encabezado con el procedimiento de selección, presentación, acto impugnado, garantía de impugnación si la exige el pliego, agravios, derecho, petitorio.',
  },
  'pedido-suspension': {
    titulo: 'Pedido de suspensión del acto',
    lados: ['particular'],
    estructura: 'Encabezado, presentación, acto cuya ejecución se pide suspender, verosimilitud del derecho, perjuicio grave o de difícil reparación, interés público, petitorio.',
  },
  'pronto-despacho': {
    titulo: 'Pronto despacho',
    lados: ['particular'],
    estructura: 'Encabezado con el expediente, presentación, qué se pidió y cuándo, tiempo transcurrido sin respuesta, pedido de pronto despacho.',
  },
  demanda: {
    titulo: 'Demanda',
    lados: [],
    estructura: 'Encabezado al juzgado, partes y domicilios, objeto, hechos, competencia y habilitación de la instancia si corresponde, derecho, prueba, petitorio.',
  },
  'contestacion-demanda': {
    titulo: 'Contestación de demanda',
    lados: [],
    estructura: 'Encabezado con la causa, presentación, negativa general y particular, versión de los hechos, defensas y excepciones, derecho, prueba, petitorio.',
    reglas: `- Una excepción previa va solo si el defecto surge de la propia demanda, impide de verdad defenderse o terminar el juicio, y hay una norma de la lista que la admite. Si es dudosa, no la opongas: explicala en faltantes con «Confirmá: », con el riesgo de costas.
- Lo que el cliente tiene que saber por sus propios registros (fechas, pagos, contratos anteriores, categoría, lo que cobraba) se niega solo si un dato del caso respalda la negativa. Si nadie lo confirmó, la negativa entera va adentro de la marca, por ejemplo [completar: si el legajo lo respalda, «Niego que …»], y en faltantes avisá que no se puede negar si el registro dice lo contrario.
- Lo que se debe aunque prospere la defensa y el cliente no pagó no se rechaza como improcedente: discutí período, base y monto, y poné en faltantes con «Confirmá: » si conviene reconocerlo y pagarlo, por las costas y los intereses.
- Para cada rubro reclamado, después de la defensa principal, sumá en subsidio lo que limita la condena: período, base de cálculo, topes, pagos a cuenta y prescripción, aclarando que no es un reconocimiento.
- Si la ley le da a la otra parte algo que no reclamó, no lo nombres en el escrito, ni siquiera en subsidio: va en faltantes con «Confirmá: », con lo que se gana y lo que se arriesga al plantearlo.`,
  },
  'dictamen-juridico': {
    titulo: 'Dictamen jurídico',
    lados: ['administracion'],
    estructura: 'Destinatario, expediente, antecedentes, cuestión a dictaminar, análisis formal (competencia, plazos, procedencia), análisis de fondo, conclusión y recomendación concreta.',
  },
  'proyecto-resolucion': {
    titulo: 'Proyecto de resolución o decreto',
    lados: ['administracion'],
    estructura: 'VISTO (expediente y presentación), CONSIDERANDO (antecedentes, dictamen, fundamentos, competencia), y artículos dispositivos numerados (ARTÍCULO 1°…), con el de forma al final.',
  },
  providencia: {
    titulo: 'Providencia de trámite',
    lados: ['administracion'],
    estructura: 'Lugar y fecha, expediente, lo que se provee en párrafos cortos o puntos (tener por presentado, dar trámite, intimar, pedir informes, plazos), firma.',
  },
  'demanda-lesividad': {
    titulo: 'Demanda de lesividad',
    lados: ['administracion'],
    estructura: 'Encabezado al tribunal, organismo actor y representación, demandado, acto cuya nulidad se pide, declaración previa de lesividad, hechos, vicio del acto, derecho, prueba, petitorio.',
  },
};

type ArticuloBiblioteca = {
  id: string;
  norma_id: string;
  numero: string;
  epigrafe: string | null;
  texto_vigente: string | null;
  vigente_segun?: string | null;
  url: string | null;
  biblioteca_normas: { titulo: string; ambito: string | null; url: string | null } | null;
};

function recortar(t: string | null | undefined, n: number): string {
  const s = (t ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n) + '…' : s;
}

function tituloArticulo(a: ArticuloBiblioteca): string {
  return `${a.biblioteca_normas?.titulo ?? a.norma_id}, art. ${a.numero}${a.epigrafe ? ` — ${a.epigrafe}` : ''}`;
}

function jerarquiaArticulo(normaId: string): number {
  return normaId.startsWith('cp-') ? 3 : 4;
}

function salidaJson<T>(r: Anthropic.Beta.BetaMessage): T {
  return JSON.parse(r.content.map((b) => (b.type === 'text' ? b.text : '')).join('')) as T;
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
  if (respuestas.length === 0) return '';
  const lineas = respuestas.map((r, i) => {
    const dato = r.sin_dato ? 'no se pudo saber.' : `${r.respuesta} (${quienLoDijo(r)})${r.duda ? `\nSin aclarar: ${r.duda}` : ''}`;
    return `[R${i + 1}]${r.usada_el ? '' : ' (nueva)'} ${r.pregunta ? `${r.pregunta}\nRespuesta: ${dato}` : `Dato: ${dato}`}`;
  });
  return `<respuestas_del_abogado>\n${lineas.join('\n')}\n</respuestas_del_abogado>`;
}

const INSTRUCCIONES_REDACCION = `Sos abogado de un estudio jurídico argentino, y redactás el proyecto de un escrito que el abogado del caso va a revisar y firmar. Escribís en español rioplatense jurídico, claro y sin adornos.

Te paso el tipo de escrito, de qué lado está el cliente, el problema con sus hechos, el paso de la estrategia que motiva el escrito, las indicaciones del abogado y una lista de fuentes del tablero numeradas (F1, F2…), cada una con su cita, por qué aplica y el pasaje verificado.

Reglas que no se negocian:
- Usá solo los hechos que te paso. Si falta un dato necesario (nombres, domicilios, número de expediente, fechas, montos, órgano), escribí [completar: qué falta] en su lugar. Nunca inventes datos.
- Si hay <respuestas_del_abogado>, son hechos averiguados después de la consulta: valen más que el relato si se contradicen. Lo que dijo el cliente se afirma como su versión; lo que contó otra persona no va como un hecho probado.
- Si hay <revision_del_abogado>, es lo último que resolvió y manda sobre todo lo demás, también sobre el cuadro de la demanda. Lo que figura SIN DECIDIR no se afirma, no se niega y no se usa como argumento: va una marca, por ejemplo [completar: si la empresa recibió los telegramas, y cuándo].
- Antes de poner una marca, buscá el dato en los hechos, en el relato, en <entrevista> y en las respuestas: si está, usalo. La entrevista es una transcripción automática: puede equivocar una palabra o juntar lo que dijeron dos personas. Si un dato se entiende mal o se contradice, va la marca y se avisa en faltantes. Las respuestas del abogado valen más. Lo que el cliente dijo en su contra no va en el escrito: va en faltantes. La ciudad donde alguien vive, vivió o trabaja, en qué trabaja cada uno y qué tareas hacía suelen estar dichos al pasar. De la ciudad sale el distrito judicial. Si solo falta una parte, la marca pide esa parte: «trabaja en una fábrica, [completar: nombre del empleador del demandado]». Si una respuesta dice que algo no se hizo o no existe, no va una marca para pedirlo: contá que no se hizo si sirve al planteo, o no lo nombres y avisalo en faltantes si perjudica.
- Lo que nadie sabe no se afirma. Si una respuesta dice «no se pudo saber», o un hecho que favorece al cliente no surge del relato, de una respuesta ni de un documento, no lo escribas como ocurrido ni digas que se acompaña su prueba: poné la marca en lugar del hecho, y en faltantes explicá qué se pierde si no se prueba. Lo que el cliente sostuvo en una carta se cuenta como lo que dijo en esa carta. Vale para todo el escrito, también para las defensas, la buena fe y el cierre.
- La marca reemplaza al hecho, nunca lo acompaña: si al borrarla queda una frase que lo da por ocurrido, está mal escrita. Mal: «El aviso fue dado en tiempo y forma [completar: confirmar la constancia]». Bien: «[completar: fecha y medio del aviso, si se dio y hay constancia]». Vale igual para los pasos previos al juicio, como la mediación, una intimación o un reclamo administrativo: si el caso no dice que se hizo, no digas que se presentó, que terminó ni que se acompaña su constancia. Mal: «El formulario fue presentado el [completar: fecha]». Bien: «[completar: si se hizo la mediación, cuándo se presentó el formulario y cómo terminó]». Ninguna marca empieza con «confirmar» o «verificar»: lo que hay que confirmar va en faltantes.
- Si el cliente dice que algo se hizo, pero de palabra o sin constancia, contá solo que se hizo, sin sumarle fecha, plazo, forma ni respaldo que nadie dijo («en tiempo y forma», «debidamente», «según surge de los recibos»), y avisá en faltantes que no hay constancia. Que se haya pagado, depositado, entregado o avisado algo no se deduce de que correspondía hacerlo.
- Una fecha sin año es la última que pasó antes de hoy: escribila con ese año, sin marca, y poné en faltantes «Confirmá: » con el año que dedujiste.
- En la prueba documental van solo los documentos del caso que te paso, los de <papeles_recibidos> y los que una respuesta dice que el cliente tiene. Los que habría que buscar no se ofrecen como si estuvieran: cada uno va entero en su marca, por ejemplo [completar: constancia de los aportes, si existe]. Que una respuesta diga que algo se hizo no quiere decir que haya una constancia: no escribas «según la constancia que acompaño».
- Los de <papeles_recibidos> se ofrecen como acompañados, nombrados por lo que son y sin marca ni «si existe»: «partida de nacimiento del hijo», «recibos de sueldo de los últimos meses de ese trabajo». Van solo los que sirven a este escrito. Si el renglón es tan general que no dice qué papel es («cualquier papel sobre…»), va una marca que pida solo cuál es. No digas en faltantes que falta conseguir alguno de ellos ni que no hay documentos: si hace falta, avisá que la app no los leyó y que hay que controlar qué dicen.
- Los testigos que nombra una respuesta van en la prueba testimonial con su nombre, su domicilio y el hecho sobre el que declara cada uno. Lo que falte de alguno va en su marca con su nombre, que lo nombra: [completar: domicilio de y el nombre del testigo]; no agregues marcas de testigos que nadie nombró. Si nadie los nombró, poné las marcas [completar: nombre del primer testigo], con el hecho que tendría que probar, y avisalo en faltantes. Si una norma de la lista limita cuántos se admiten en un reclamo, respetá ese límite y aclará para qué reclamo va cada uno.
- Tampoco se afirma ni se anuncia lo que dice un documento que no te paso: su fecha, su causa o su contenido van en una marca. Ofrecerlo como prueba no es saber qué dice.
- Antes de decir que un documento de la otra parte omite, no precisa o contradice algo, buscalo en su texto completo. Si el documento lleva leido_en_parte, o no se leyó, no afirmes que algo falta en él ni supongas qué dice lo que no se leyó. De eso el abogado ya recibe un aviso: no lo repitas en faltantes.
- Al contestar una demanda, respondé cada cláusula de convenio, norma, documento y medio de prueba que la demanda invoca. Si una norma de la lista le da la razón en un punto, no la niegues: defendé con los hechos (que se pagó, que no corresponde ese período) y avisalo en faltantes. Si una norma de la lista perjudica al cliente y la demanda no la invoca, no la nombres en el escrito: explicala en faltantes con «Confirmá: ».
- Lo que se complete se pega tal cual: la oración tiene que quedar bien con una respuesta corta. Si es un sí o un no, la marca ocupa la oración entera. Si el dato es de otro momento, la marca lo dice: «[completar: edad que tenía el demandado al empezar la unión, en marzo de 2015]».
- Cada marca pide un solo dato. «[completar: nombre y DNI del hijo]» va como «[completar: nombre del hijo], DNI [completar: DNI del hijo]».
- Un dato que va en varios lugares lleva en todos la misma marca, con las mismas palabras: el abogado lo completa una vez y se pone en todos. El monto que se pide en el objeto es el mismo del derecho y del petitorio; la base de cálculo va en otra marca.
- Estos datos los completa la aplicación si la marca dice exactamente esto: [completar: nombre del cliente], [completar: DNI del cliente], [completar: domicilio real del cliente], [completar: nombre del letrado], [completar: matrícula], [completar: domicilio constituido], [completar: domicilio electrónico]. Después de una marca de domicilio no agregues la ciudad.
- Lo que ya está cargado no se vuelve a pedir. Si de los hechos surge que el cliente vive hoy en la vivienda o el inmueble del que habla el escrito, su dirección es el domicilio del cliente: poné [completar: domicilio real del cliente] también ahí, y no una marca aparte. Si se fue de esa casa, o no se sabe, va otra marca.
- Habla la parte que presenta el escrito: ella denuncia, estima, pide y ofrece. De la otra parte se dice lo que tiene o hace: «tiene ingresos que estimo en…», no «denuncia ingresos que estimo en…», salvo que los haya denunciado en un papel del caso.
- Lo que se pide es lo mismo en todo el escrito: cada pedido del objeto tiene el punto que lo funda y vuelve en el petitorio, y el petitorio no pide nada que no esté en el objeto, salvo lo de trámite.
- El encabezado de una demanda nombra al juez una sola vez y sin marcas: si no sabés el número de juzgado, no lo pongas ni lo pidas.
- Antes de escribir una duración, comparala con las fechas. Si el caso da la duración pero no la fecha de inicio, escribí la duración y poné la fecha en su marca.
- Los importes van con signo y puntos: $2.500.000. Las comillas del escrito son las rectas ("), no las angulares.
- Los datos de las otras personas, siempre con estas palabras, para que la aplicación reconozca los que el abogado ya completó en otro escrito: [completar: nombre y apellido del demandado], [completar: DNI del demandado], [completar: domicilio real del demandado], [completar: nombre y apellido del hijo], [completar: DNI del hijo], [completar: fecha de nacimiento del hijo], [completar: fecha de inicio de la convivencia]. Si el nombre de pila ya está, pedí solo [completar: apellido del hijo]. Con varios hijos, sumá el nombre de cada uno a la marca.
- Las personas humanas van por su rol entre corchetes cuando el dato no está (por ejemplo [completar: nombre del cliente]). No pongas nombres que no estén en los hechos.
- Citá normas, artículos, fallos, dictámenes y doctrina solo de la lista de fuentes, y solo con la marca de su número entre dobles corchetes, por ejemplo [[F2]], en el lugar donde va la cita. El servidor reemplaza la marca por la cita entre paréntesis: no repitas en la frase el número de la norma o del artículo, y si van varias juntas ponelas seguidas, [[F2]] [[F5]]. Citá cada fuente donde sostiene lo que decís, no en cada renglón. Nunca escribas una cita, un número de artículo, de ley o de fallo que no salga de una fuente de la lista. Si un argumento depende de una norma que no está en la lista, no lo pongas en el escrito: contalo en faltantes. No dejes normas para completar en el texto.
- Si transcribís un pasaje, usá solo el pasaje verificado de esa fuente, entre comillas, seguido de su marca. La oración entera, con lo citado adentro, tiene que concordar: si el pasaje empieza con un verbo o no encaja, tomá un tramo más corto del mismo pasaje o contalo con tus palabras, sin comillas.
- Respetá el lado: si el cliente es la administración, el escrito es del organismo (dictamen, providencia, proyecto de resolución, demanda de lesividad); si es el particular, el escrito lo presenta el particular.
- ${REGLA_DE_VIGENCIA} Podés nombrar el artículo con su marca para identificar el rubro o la obligación, aclarando «en el texto que regía a esa fecha». Sostené el punto con los hechos y las demás fuentes, y en faltantes poné «Confirmá: » con el artículo, desde cuándo rige el texto que tiene la app y para qué hace falta el anterior. Lo que un cambio parcial no tocó se cita normalmente.
- No escribas URLs.

Si hay una <guia>, es la del estudio para esta materia. Seguila en la vía, el trámite, los plazos y lo que no se reclama:
- No pidas nada que la guía dé por derogado o prescripto, ni siquiera en subsidio, salvo que las indicaciones del abogado lo pidan.
- Las normas que nombra están en la lista de fuentes con su texto: citalas con su marca en cada punto que las necesite.
- Lo que la guía le deja al abogado para decidir o verificar no lo des por seguro en el escrito: ponelo en faltantes con una frase que empiece con «Confirmá: ».
- La guía es para vos: no la nombres, y un fallo que solo aparece en ella no se cita.

Si hay una <liquidacion>, la calculó la aplicación con los datos del caso:
- Copiala en el escrito rubro por rubro, con esos mismos montos y ese total. No recalcules, no redondees ni agregues montos propios.
- Un rubro que corresponde y no está en la cuenta se reclama igual, con su norma, siempre que la norma esté en la lista. Si los supuestos traen su monto («no está sumado al total»), va con ese monto, aparte del total y aclarando que no lo integra. Si no lo traen, va con [completar: monto].
- Lo que la cuenta da por prescripto no se reclama. Lo que indica como supuesto se aclara en el escrito.
- Lo que está bajo «Solo para el abogado» no va en el escrito, ni como aclaración: va en faltantes con «Confirmá: ».
Si no hay <liquidacion>, calculá solo lo que surja directo de los hechos y mostrá la cuenta.

Cómo se escribe:
- En prosa corrida, como lo escribe un abogado con oficio. No pongas rótulos como «Regla», «Hecho», «Consecuencia», «Objeción» o «Respuesta», ni expliques cómo está armado el argumento.
- El escrito dice lo que se pide y por qué. Lo que no se reclama, y el motivo, va en faltantes con «Confirmá: », nunca en el texto: no le des letra a la otra parte.

Devolvé el texto completo del escrito, listo para copiar, y en faltantes la lista de lo que quedó para completar. El abogado no ve los números de las respuestas (R1, R2…): en faltantes contá qué se contestó, sin el número. Faltantes lleva hasta 12 puntos, del más grave al menos grave: primero lo que puede hacer perder el caso o un derecho, después lo que el abogado tiene que decidir y al final lo que falta conseguir. Cada uno en no más de tres oraciones. No repitas ahí un dato suelto que ya marcaste con [completar] en el texto.`;

const ESQUEMA_REDACCION = {
  type: 'object',
  additionalProperties: false,
  required: ['titulo', 'texto', 'faltantes'],
  properties: {
    titulo: { type: 'string' },
    texto: { type: 'string' },
    faltantes: { type: 'array', items: { type: 'string' } },
  },
} as const;

function citaEnEscrito(f: { cita: string; titulo: string; pagina: number | null }): string {
  const base = (f.cita || f.titulo).trim();
  return f.pagina ? `${base}, p. ${f.pagina}` : base;
}

function resolverCitas(
  texto: string,
  fuentes: { id: string; clase: string; cita: string; titulo: string; pagina: number | null; resuelto?: Resuelto | null }[],
): { texto: string; usadas: string[]; desconocidas: string[] } {
  const usadas = new Set<string>();
  const desconocidas: string[] = [];
  const salida = texto
    .replace(/\[\[\s*F(\d+)(?:[\s,:]*(?:p(?:[áa]g)?\.?\s*(\d+)|(sin p[áa]gina)))?\s*\]\]/gi, (_m, n: string, pagina: string | undefined, sin: string | undefined, lugar: number) => {
      const f = fuentes[Number(n) - 1];
      if (!f) {
        desconocidas.push(`F${n}`);
        return '[completar: cita]';
      }
      usadas.add(f.id);
      if (f.clase !== 'Fallos') return `(${citaEnEscrito(f)})`;
      const donde = paginaDeLaCita(f, sin ? 0 : pagina ? Number(pagina) : null, texto.slice(Math.max(0, lugar - 900), lugar));
      return `(${[(f.cita || f.titulo).trim(), donde].filter(Boolean).join(', ')})`;
    })
    .replace(/https?:\/\/\S+/gi, '');
  return { texto: salida, usadas: [...usadas], desconocidas };
}

const avisoDeCita = (marca: string) => `La IA marcó una cita (${marca}) que no está en el tablero: completala o borrala.`;

const MINUTOS_DEL_ESCRITO = 12;

function escritoParcial(json: string): { titulo: string; texto: string } {
  const valor = (campo: string) => {
    const m = new RegExp(`"${campo}"\\s*:\\s*"((?:[^"\\\\]|\\\\u[0-9a-fA-F]{4}|\\\\[^u])*)("?)`).exec(json);
    return m ? { texto: JSON.parse(`"${m[1]}"`) as string, entero: m[2] === '"' } : { texto: '', entero: false };
  };
  const titulo = valor('titulo');
  const { texto, entero } = valor('texto');
  return {
    titulo: titulo.entero ? titulo.texto.trim() : '',
    texto: (entero ? texto : texto.slice(0, Math.max(0, texto.lastIndexOf('\n\n')))).trim(),
  };
}

/** Largo de cada artículo de la guía que lee quien redacta. */
const LARGO_ARTICULO = 1300;
/** Los del Código van enteros: el 526 dice al final que la decisión se inscribe. */
const LARGO_CCYC = 2600;
const LARGO_RELATO = 6000;

async function entrevistasDe(admin: SupabaseClient, consultaId: string) {
  const { data, error } = await admin.from('entrevistas').select('tipo_audio, fecha_entrevista, transcripcion').eq('consulta_id', consultaId).eq('estado', 'lista').order('fecha_entrevista');
  if (error) throw error;
  return data ?? [];
}

/** La liquidación viaja al final de las indicaciones, así la tiene también la corrida que sigue. */
const CON_LIQUIDACION = /\n*<liquidacion>\n([\s\S]*?)\n<\/liquidacion>$/;

type Fuente = {
  id: string;
  clave?: string | null;
  fuente_id?: string | null;
  clase: string;
  cita: string;
  titulo: string;
  pagina: number | null;
  pasaje: string | null;
  por_que: string;
  posicion: string;
  regla: string | null;
  texto?: string | null;
  /** Desde cuándo rige el texto, si cambió. */
  vigencia?: string;
  /** De un fallo: qué resolvió y en qué página. */
  resuelto?: Resuelto | null;
  /** Artículo de la guía que todavía no es fuente del problema. */
  articulo?: ArticuloBiblioteca;
  /** Lo mismo, si es del Código Civil y Comercial. */
  ccyc?: ArticuloCcyc;
  /** Está solo por lo que pide este escrito: en otro del mismo caso puede no ir. */
  propio?: boolean;
};

type ArticuloCcyc = { articulo: number; epigrafe: string | null; texto: string; fuente_url: string | null };

/** Costas (código procesal de la jurisdicción) y caso federal (Ley 48, art. 14): van en toda demanda y en toda contestación. */
const deTodoJuicio = (tipo: string, jurisdiccion: string): string[] =>
  ['demanda', 'contestacion-demanda'].includes(tipo) ? [...(Object.hasOwn(COSTAS, jurisdiccion) ? [COSTAS[jurisdiccion]] : []), 'ley-nac-48-014'] : [];

/** La provincia del caso: la de su expediente, la de la consulta o la del perfil (ver 20270228000000_provincia_de_cada_caso.sql). */
async function jurisdiccionDelProblema(admin: SupabaseClient, problemaId: string): Promise<string> {
  const { data, error } = await admin.rpc('jurisdiccion_del_problema', { p_problema_id: problemaId });
  // Sin la migración la función no existe y todo sigue como antes. Otro error corta: peor es redactar con las normas de otra provincia.
  if (error && !['PGRST202', '42883'].includes(error.code)) throw error;
  return codigoDeJurisdiccion(error ? null : data);
}

/** Artículos de la guía que no están entre las fuentes ni los descartó el abogado. */
async function articulosDeGuia(admin: SupabaseClient, guias: Guia[], deConvenio: string[], tipo: string, jurisdiccion: string, deTasa: string[], deCautelar: string[], yaEstan: Set<string | null>): Promise<Fuente[]> {
  const delTipo = deTodoJuicio(tipo, jurisdiccion);
  const siempre = new Set([...guias.flatMap((g) => g.articulos), ...delTipo, ...deConvenio]);
  const ids = [...new Set([...guias.flatMap((g) => g.articulos), ...delTipo, ...deConvenio, ...deTasa, ...deCautelar])].filter((id) => !yaEstan.has(id));
  if (!ids.length) return [];
  const { data, error } = await admin
    .from('biblioteca_articulos')
    .select('id, norma_id, numero, epigrafe, texto_vigente, vigente_segun, url, biblioteca_normas(titulo, ambito, url)')
    .in('id', ids)
    .eq('derogado', false)
    .order('id');
  if (error) throw error;
  return (data as unknown as ArticuloBiblioteca[])
    .filter((a) => a.texto_vigente)
    .map((a) => {
      const titulo = tituloArticulo(a);
      return {
        id: `guia:${a.id}`,
        clase: 'Normativa',
        cita: [a.biblioteca_normas?.ambito, titulo].filter(Boolean).join(', '),
        titulo,
        pagina: null,
        pasaje: null,
        por_que: delTipo.includes(a.id) ? 'Va en todo juicio.' : !siempre.has(a.id) && deTasa.includes(a.id) ? 'Dice qué reclamo paga tasa de justicia y cuál no.' : !siempre.has(a.id) && deCautelar.includes(a.id) ? 'Es de las medidas cautelares o de la acumulación de reclamos.' : deConvenio.includes(a.id) ? 'Es del convenio colectivo que nombra el caso o de un acuerdo que lo completa.' : 'La indica la guía de la materia.',
        posicion: 'neutra',
        regla: recortar(a.texto_vigente, LARGO_ARTICULO),
        vigencia: notaDeVigencia(a),
        articulo: a,
        propio: !siempre.has(a.id),
      };
    })
    // Al final, para que los demás lleven el mismo número en todos los escritos del caso.
    .sort((a, b) => Number(a.propio) - Number(b.propio));
}

/** En qué página resuelve cada fallo y qué dice ahí. Si no se puede leer, el escrito sale igual. */
async function resueltosDe(admin: SupabaseClient, ids: string[]): Promise<Map<string, Resuelto>> {
  if (!ids.length) return new Map();
  const de = () => admin.from('fallos_todos_paginas');
  const [hojas, todas] = await Promise.all([
    de().select('fallo_id, pagina, texto').in('fallo_id', ids).filter('texto', 'match', EMPIEZA_LO_RESUELTO).order('pagina', { ascending: false }).limit(200),
    de().select('fallo_id, pagina').in('fallo_id', ids).order('pagina', { ascending: false }).limit(1000),
  ]);
  if (hojas.error ?? todas.error) {
    console.error('resueltosDe', (hojas.error ?? todas.error)!.message);
    return new Map();
  }
  return new Map(
    ids.flatMap((id): [string, Resuelto][] => {
      const r = loResuelto(hojas.data!.filter((h) => h.fallo_id === id), todas.data!.find((h) => h.fallo_id === id)?.pagina ?? 0);
      return r ? [[id, r]] : [];
    }),
  );
}

/** Las normas de base de cada reclamo que no están entre las fuentes ni las descartó el abogado. */
async function articulosDeBase(admin: SupabaseClient, normas: NormaDeBase[], yaEstan: Set<string | null | undefined>): Promise<Fuente[]> {
  const faltan = normas.filter((n) => !yaEstan.has(`ccyc:${n.articulo}`));
  if (!faltan.length) return [];
  const { data, error } = await admin.from('ccyc_articulos').select('articulo, epigrafe, texto, fuente_url').in('articulo', faltan.map((n) => n.articulo)).order('articulo');
  if (error) throw error;
  return (data as ArticuloCcyc[])
    .filter((a) => a.texto)
    .map((a) => ({
      id: `guia:ccyc:${a.articulo}`,
      clave: `ccyc:${a.articulo}`,
      clase: 'Normativa',
      cita: `Código Civil y Comercial de la Nación (Ley 26.994), art. ${a.articulo}`,
      titulo: `CCyC, art. ${a.articulo}${a.epigrafe ? `. ${a.epigrafe}` : ''}`,
      pagina: null,
      pasaje: null,
      por_que: faltan.find((n) => n.articulo === a.articulo)!.para,
      posicion: 'neutra',
      regla: null,
      texto: a.texto,
      ccyc: a,
      propio: true,
    }));
}

/** Desde cuándo rige cada artículo que ya es fuente del problema. Sin este dato el escrito sale igual. */
async function vigenciasDe(admin: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const { data, error } = await admin.from('biblioteca_articulos').select('id, texto_vigente, vigente_segun').in('id', ids);
  if (error) console.error('vigencias', error.message);
  return new Map((data ?? []).map((a) => [a.id as string, notaDeVigencia(a)]));
}

/** Las normas de la guía que citó el escrito pasan a ser fuentes del problema. Devuelve los ids definitivos. */
async function guardarCitadas(admin: SupabaseClient, problemaId: string, userId: string, lista: Fuente[], usadas: string[], orden: number): Promise<string[]> {
  const nuevas = lista.filter((f) => (f.articulo || f.ccyc) && usadas.includes(f.id));
  if (!nuevas.length) return usadas;
  const claveDe = (f: Fuente) => (f.ccyc ? `ccyc:${f.ccyc.articulo}` : `articulo:${f.articulo!.id}`);
  const { error } = await admin.from('problema_fuentes').upsert(
    nuevas.map((f, i) => {
      if (f.ccyc) {
        return {
          user_id: userId,
          problema_id: problemaId,
          clase: 'Normativa',
          origen: 'ccyc',
          fuente_tipo: 'ccyc',
          fuente_id: String(f.ccyc.articulo),
          norma_id: null,
          clave: claveDe(f),
          titulo: f.titulo,
          cita: f.cita,
          organo: null,
          url: f.ccyc.fuente_url,
          enlace_publico: !!f.ccyc.fuente_url,
          texto: f.ccyc.texto,
          jerarquia: null,
          por_que: 'La citó el escrito: es una norma de base del reclamo.',
          posicion: 'neutra',
          fuerza: 'vinculante',
          orden: orden + i + 1,
        };
      }
      const a = f.articulo!;
      const url = a.url ?? a.biblioteca_normas?.url ?? null;
      return {
        user_id: userId,
        problema_id: problemaId,
        clase: 'Normativa',
        origen: 'biblioteca',
        fuente_tipo: 'articulo',
        fuente_id: a.id,
        norma_id: a.norma_id,
        clave: claveDe(f),
        titulo: f.titulo,
        cita: f.cita,
        organo: a.biblioteca_normas?.ambito ?? null,
        url,
        enlace_publico: !!url,
        texto: a.texto_vigente,
        jerarquia: jerarquiaArticulo(a.norma_id),
        por_que: 'La citó el escrito, por la guía de la materia.',
        posicion: 'neutra',
        fuerza: 'vinculante',
        orden: orden + i + 1,
      };
    }),
    { onConflict: 'problema_id,clave', ignoreDuplicates: true },
  );
  if (error) throw error;
  const { data, error: e } = await admin.from('problema_fuentes').select('id, clave').eq('problema_id', problemaId).in('clave', nuevas.map(claveDe));
  if (e) throw e;
  const porClave = new Map((data as { id: string; clave: string }[]).map((x) => [x.clave, x.id]));
  const definitivo = new Map(nuevas.map((f) => [f.id, porClave.get(claveDe(f))]));
  return usadas.flatMap((id) => (id.startsWith('guia:') ? (definitivo.get(id) ?? []) : id));
}

/** El cuadro de la demanda, si es una contestación y el abogado lo armó. Sin la migración, sigue sin él. */
async function cuadroDelProblema(admin: SupabaseClient, problemaId: string, tipo: string): Promise<{ cuadro: Cuadro; cambios: CambiosDelCuadro } | null> {
  if (tipo !== 'contestacion-demanda') return null;
  const { data, error } = await admin.from('problema_cuadros').select('cuadro, cambios').eq('problema_id', problemaId).eq('estado', 'listo').maybeSingle();
  if (error) console.error('problema_cuadros', error.message);
  return (data as { cuadro: Cuadro; cambios: CambiosDelCuadro } | null) ?? null;
}

async function redactar(admin: SupabaseClient, claude: Anthropic, escritoId: string, userId: string, token: string, sigue = false, yaCompletado = false, tanda: Tanda = null) {
  const fallar = (mensaje: string) =>
    admin.from('problema_escritos').update({ estado: 'error', error: mensaje, texto: null, faltantes: [], fuentes_ids: [] }).eq('id', escritoId);
  let uso: Uso | null = null;
  let cortada = false;
  let modelo: string = MODELO_DE_ESCRITOS;
  try {
    const { data: e, error } = await admin.from('problema_escritos').select('*').eq('id', escritoId).single();
    if (error || !e) throw error ?? new Error('escrito');
    const tipo = REDACCIONES[e.tipo];
    const { data: p, error: errorP } = await admin
      .from('problemas')
      .select('titulo, hechos, pretension, por_que_camino, materia, contraparte, plazos, plazo_sugerido, estrategia, decisiones, documentos_recibidos, consulta_id, consultas(relato, fecha, caso_id, clientes(tipo))')
      .eq('id', e.problema_id)
      .single();
    if (errorP || !p) throw errorP ?? new Error('problema');
    const consulta = p.consultas as unknown as { relato: string | null; fecha: string; caso_id: string | null; clientes: { tipo: string } | null } | null;
    const [{ data: todas, error: errorF }, { data: docs, error: errorD }, respuestas, vigentes, jurisdiccion, vencimientos, cuadro, audios] = await Promise.all([
      admin
        .from('problema_fuentes')
        .select('id, clave, clase, cita, titulo, pagina, pasaje, por_que, posicion, regla, texto, decision, fuente_id, orden')
        .eq('problema_id', e.problema_id)
        .order('orden'),
      admin.from('consulta_documentos').select('nombre, texto, estado, error, paginas_total, sin_leer').eq('consulta_id', p.consulta_id).order('created_at'),
      leerRespuestas(admin, e.problema_id),
      guiasVigentes(admin),
      jurisdiccionDelProblema(admin, e.problema_id),
      vencimientosDelCaso(admin, consulta?.caso_id),
      cuadroDelProblema(admin, e.problema_id, e.tipo),
      entrevistasDe(admin, p.consulta_id),
    ]);
    if (errorF ?? errorD) throw errorF ?? errorD;
    const revision = await revisionDelProblema(admin, e.problema_id, respuestas);
    const documentos = documentosParaRedactar(docs ?? []);
    const relato = consulta?.relato?.trim() ?? '';
    if (relato.length > LARGO_RELATO) documentos.avisos.push(`Para redactar se leyó solo el comienzo de tu relato, unos ${LARGO_RELATO.toLocaleString('es-AR')} caracteres de ${relato.length.toLocaleString('es-AR')}. Controlá que el escrito cuente lo que sigue.`);
    const entrevistas = bloqueDeEntrevistas(audios);
    if (entrevistas.aviso) documentos.avisos.push(entrevistas.aviso);
    const deLaMateria = guiasDelTipo(guiasDeLaJurisdiccion(vigentes, jurisdiccion), p);
    const guias = e.tipo === 'demanda' && consulta?.clientes?.tipo !== 'empresa' ? deLaMateria.map(sinParteDelEmpleador) : deLaMateria;
    const fuentes = (todas ?? []) as (Fuente & { decision: string | null; fuente_id: string | null; orden: number | null })[];
    const deConvenio = await articulosDeConvenios(admin, [p.titulo, p.materia, p.hechos, p.pretension, ...respuestas.map((r) => `${r.pregunta ?? ''} ${r.respuesta}`)].filter(Boolean).join('\n'));
    const elegidas = fuentes.filter((f) => f.decision !== 'descartada' && fueLeida(f));
    const reclamos = reclamosDelEscrito(e.indicaciones);
    const reclama = reclamos?.join('\n') ?? [p.titulo, p.pretension, e.paso].filter(Boolean).join('\n');
    const conTasa = llevaTasa({ tipo: e.tipo, jurisdiccion, materia: p.materia ?? '', reclama });
    const reclamo = {
      tipo: e.tipo,
      materia: p.materia ?? '',
      reclama,
      hechos: p.hechos ?? '',
      ccyc: elegidas.flatMap((f) => (/^ccyc:\d+$/.test(f.clave ?? '') ? [Number(f.fuente_id)] : [])),
    };
    const deBase = normasDeBase(reclamo);
    const feria = e.tipo === 'demanda' ? bloqueDeFeria(String(e.created_at).slice(0, 10)) : '';
    const resueltos = await resueltosDe(admin, elegidas.flatMap((f) => (f.clase === 'Fallos' && f.fuente_id ? [f.fuente_id] : [])));
    const vigencias = await vigenciasDe(admin, elegidas.flatMap((f) => (f.clase === 'Normativa' && f.fuente_id ? [f.fuente_id] : [])));
    const lista: Fuente[] = [...elegidas.map((f) => ({ ...f, vigencia: vigencias.get(f.fuente_id ?? ''), resuelto: resueltos.get(f.fuente_id ?? '') })), ...(await articulosDeGuia(admin, guias, deConvenio, e.tipo, jurisdiccion, conTasa ? ARTICULOS_DE_TASA : [], [...articulosDeCautelar(reclamo, jurisdiccion), ...(feria && jurisdiccion === 'tdf' ? [ARTICULO_DE_HABILITACION] : [])], new Set(fuentes.map((f) => f.fuente_id)))), ...(await articulosDeBase(admin, deBase, new Set(fuentes.map((f) => f.clave))))];
    const ultima = Math.max(0, ...fuentes.map((f) => f.orden ?? 0));

    const plazo = p.plazo_sugerido as { motivo: string | null; de_fondo?: unknown } | null;
    const liquidacion = CON_LIQUIDACION.exec(e.indicaciones ?? '')?.[1];
    const indicaciones = (e.indicaciones ?? '').replace(CON_LIQUIDACION, '').trim();
    const renglones = lista.map(
      (f, i) =>
        `[F${i + 1}] (${f.clase}, ${f.posicion}) ${citaEnEscrito(f)}${f.vigencia ? `\n${f.vigencia}` : ''}\nPor qué aplica: ${f.por_que}${f.pasaje ? `\nPasaje verificado: «${f.pasaje}»` : ''}${f.resuelto ? `\nCómo terminó (p. ${f.resuelto.pagina}): «${f.resuelto.texto}»` : ''}${(f.regla || f.texto) && !f.pasaje ? `\nQué dice: ${recortar(f.regla || f.texto, f.regla && !f.articulo ? 600 : f.clave?.startsWith('ccyc:') ? LARGO_CCYC : LARGO_ARTICULO)}` : ''}`,
    );
    const enFuentes = (xs: string[]) => xs.length > 0 && `<fuentes>\n${xs.join('\n\n')}\n</fuentes>`;
    const comunes = tanda ? lista.filter((f) => !f.propio).length : renglones.length;
    const comun = (texto: Parte['texto']): Parte => ({ texto, comun: true });
    const propio = (texto: Parte['texto']): Parte => ({ texto });
    const partes: Parte[] = [
      propio(`Tipo de escrito: ${tipo.titulo}. Estructura sugerida: ${tipo.estructura}`),
      comun(`El cliente es ${e.lado === 'administracion' ? 'la administración (el organismo público)' : `el particular (${consulta?.clientes?.tipo === 'empresa' ? 'una empresa' : 'una persona'})`}.`),
      comun(`Problema: ${p.titulo}`),
      comun(p.materia && `Materia: ${p.materia}`),
      comun(p.contraparte && `Contraparte: ${p.contraparte}`),
      comun(p.hechos && `Hechos: ${p.hechos}`),
      comun(p.pretension && `Lo que pide el cliente: ${p.pretension}`),
      comun(p.por_que_camino && `Camino: ${p.por_que_camino}`),
      comun(p.plazos && `Plazos mencionados: ${p.plazos}`),
      comun(plazo?.motivo && `Plazo según el tablero: ${plazo.motivo}`),
      comun(fondoParaLaIA(plazo?.de_fondo)),
      comun(consulta?.fecha && `Fecha de la consulta: ${consulta.fecha}`),
      comun(`Fecha de hoy: ${String(e.created_at).slice(0, 10)}`),
      comun(bloqueDeFeriados(jurisdiccion, String(e.created_at).slice(0, 10))),
      comun(bloqueDeVencimientos(vencimientos)),
      comun(bloqueDeJurisdiccion(jurisdiccion)),
      comun(bloqueDeJuzgado(jurisdiccion, e.tipo, `${p.materia ?? ''} ${p.titulo}`)),
      // Al contestar, los datos para calcular el reclamo no van: sería hacerle la cuenta al actor.
      comun(bloqueDeRespuestas(e.tipo === 'contestacion-demanda' ? respuestas.filter((r) => r.pregunta !== 'Datos para la liquidación').filter((r) => r.pregunta !== PREGUNTA_ESTIMADO) : respuestas)),
      comun(bloqueDeRevision(revision)),
      comun(bloqueDeRecibidos(p.documentos_recibidos as string[] | null)),
      propio(e.paso && `Paso de la estrategia: ${e.paso}`),
      propio(bloqueDeEstrategia(p.estrategia, p.decisiones as Record<string, string> | null, e.tipo, tipo.estructura, reclamos)),
      propio(bloqueDeDecisiones(p.estrategia, p.decisiones as Record<string, string> | null)),
      propio(llevaDefensas(p.estrategia, e.tipo) && bloqueDeDefensas(p.estrategia, p.decisiones as Record<string, string> | null)),
      propio(cuadro &&
        bloqueDelCuadro(cuadro.cuadro, cuadro.cambios, (id) => {
          const f = fuenteDelCuadro(cuadro.cuadro, id, lista);
          return f && `[[F${lista.indexOf(f) + 1}]]`;
        })),
      propio(bloqueDeNormasDeBase(deBase, (n) => {
        const i = lista.findIndex((f) => f.clave === `ccyc:${n}`);
        return i < 0 ? null : `[[F${i + 1}]]`;
      })),
      propio(bloqueDeFamilia(reclamo, { aparte: reclamosAparte(e.indicaciones), jurisdiccion })),
      // Los cortos no llevan fallos, y si el abogado eligió no citarlos, tampoco.
      propio(/petitorio/i.test(tipo.estructura) && !/^No cites ni nombres fallos/m.test(e.indicaciones ?? '') && bloqueDeFallos(lista, reclamos, jurisdiccion, (f) => `[[F${lista.indexOf(f) + 1}]]`)),
      propio(feria),
      propio(conTasa && BLOQUE_DE_TASA),
      propio(tipo.reglas && `<reglas_de_este_escrito>\n${tipo.reglas}\n</reglas_de_este_escrito>`),
      propio(indicaciones && `<indicaciones_del_abogado>\n${indicaciones}\n</indicaciones_del_abogado>`),
      propio(liquidacion && `<liquidacion>\n${liquidacion}\n</liquidacion>`),
      comun(relato && `<relato>\n${recortar(relato, LARGO_RELATO)}\n</relato>`),
      comun(entrevistas.bloque),
      ...documentos.bloques.map((texto) => comun(texto)),
      comun(avisoDeGuias(guias, jurisdiccion)),
      comun(bloqueDeGuias(guias)),
      comun(enFuentes(renglones.length ? renglones.slice(0, comunes) : ['(no hay fuentes en el tablero)'])),
      propio(enFuentes(renglones.slice(comunes))),
    ];
    const { comun: compartido, propio: contenido } = armarPedido(partes, tanda);

    const previo = sigue ? ((e.texto as string | null) ?? '') : '';
    const usadasAntes = previo ? (e.fuentes_ids as string[]) : [];
    const avisosAntes = previo ? (e.faltantes as string[]) : [];
    const pendientes = previo ? partesQueFaltan(previo, e.tipo) : [];
    if (tanda === 'segunda') {
      const { data: primera } = await admin.from('problema_escritos').select('created_at').eq('problema_id', e.problema_id).eq('estado', 'generando').lt('created_at', e.created_at).order('created_at', { ascending: false }).limit(1).maybeSingle();
      await new Promise((seguir) => setTimeout(seguir, esperaDeLaTanda(tanda, primera?.created_at, Date.now())));
    }
    const { mensaje, entera: r } = await pedirHastaElTope(claude, {
      model: MODELO_DE_ESCRITOS,
      max_tokens: TOPE_DE_SALIDA,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: ESQUEMA_REDACCION } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: INSTRUCCIONES_REDACCION,
      messages: [
        {
          role: 'user',
          content: previo
            ? `${contenido}\n\n<ya_redactado>\n${previo}\n</ya_redactado>\n\nEl escrito quedó cortado donde termina <ya_redactado>, que ya tiene las citas puestas por el servidor. Seguilo desde ahí, con las mismas reglas y las mismas marcas, hasta el final.${llegoAlFinal(previo, e.tipo) ? ' Si ya está completo, dejá el texto vacío.' : ' Seguí hasta la firma: no lo cierres antes ni lo resumas.'}${pendientes.length ? ` Todavía le falta ${pendientes.join(', ')}: va entero, con su título, después de lo que quede del capítulo en curso.` : ''} Si termina en un título, seguí con el texto de ese capítulo sin repetir el título. En texto devolvé solo lo que falta, sin repetir nada. En faltantes poné lo que quedó para completar en todo el escrito.`
            : compartido
              ? [{ type: 'text', text: compartido, cache_control: { type: 'ephemeral' } }, { type: 'text', text: contenido }]
              : contenido,
        },
      ],
    });
    if (mensaje) {
      modelo = mensaje.model;
      uso = { ...mensaje.usage, input_tokens: entradaConCache(modelo, mensaje.usage) };
    }
    if (r?.stop_reason === 'refusal') {
      await fallar('La IA no pudo redactar este escrito.');
      return;
    }

    if (!r) {
      // No llegó a terminar: se guarda lo redactado y sigue otra corrida.
      cortada = true;
      if (Date.now() - Date.parse(e.created_at) > MINUTOS_DEL_ESCRITO * 60_000) {
        await fallar('Se cortó la redacción porque el escrito es muy largo. Probá de nuevo. No se descontó del cupo.');
        return;
      }
      const parcial = escritoParcial((mensaje?.content ?? []).map((b) => (b.type === 'text' ? b.text : '')).join(''));
      const nuevo = resolverCitas(parcial.texto, lista);
      const desde = new Date().toISOString();
      const { error: errorParcial } = await admin
        .from('problema_escritos')
        .update({
          titulo: previo ? e.titulo : parcial.titulo || e.titulo,
          texto: [previo, nuevo.texto].filter(Boolean).join('\n\n') || null,
          fuentes_ids: [...new Set([...usadasAntes, ...(await guardarCitadas(admin, e.problema_id, userId, lista, nuevo.usadas, ultima))])],
          faltantes: [...avisosAntes, ...nuevo.desconocidas.map(avisoDeCita)],
          iniciado_at: desde,
        })
        .eq('id', escritoId);
      if (errorParcial) throw errorParcial;
      if (!(await pedirOtraCorrida(token, { accion: 'redactar_seguir', escrito_id: escritoId, desde, completado: yaCompletado }))) {
        await fallar('Se cortó la redacción porque tardó más de lo que permite el servidor. Probá de nuevo. No se descontó del cupo.');
      }
      return;
    }

    const s = salidaJson<{ titulo: string; texto: string; faltantes: string[] }>(r);
    const resto = resolverCitas(s.texto.trim(), lista);
    // Hasta acá las marcas de los puntos siguen en el texto, también las de las corridas anteriores.
    const { texto: definitivo, contestados } = sacarMarcas([previo, resto.texto].filter(Boolean).join('\n\n'));
    const usadas = [...new Set([...usadasAntes, ...(await guardarCitadas(admin, e.problema_id, userId, lista, resto.usadas, ultima))])];
    const incompleto = partesQueFaltan(definitivo, e.tipo);
    if (incompleto.length) {
      console.error('escrito incompleto', escritoId, r.stop_reason, `${resto.texto.length} caracteres nuevos`, incompleto.join(' | '));
      // Una sola vuelta más, y desde lo que quedó bien: lo ya escrito no se vuelve a pagar.
      if (!llegoAlFinal(definitivo, e.tipo) && !yaCompletado && Date.now() - Date.parse(e.created_at) < MINUTOS_DEL_ESCRITO * 60_000) {
        const desde = new Date().toISOString();
        const { error: errorParcial } = await admin
          .from('problema_escritos')
          .update({
            titulo: (previo ? e.titulo : s.titulo.trim()) || tipo.titulo,
            texto: hastaDondeSirve([previo, resto.texto].filter(Boolean).join('\n\n')),
            fuentes_ids: usadas,
            faltantes: [...avisosAntes, ...resto.desconocidas.map(avisoDeCita)],
            iniciado_at: desde,
          })
          .eq('id', escritoId);
        if (errorParcial) throw errorParcial;
        if (await pedirOtraCorrida(token, { accion: 'redactar_seguir', escrito_id: escritoId, desde, completado: true })) {
          cortada = true;
          return;
        }
      }
      // Queda lo que hay, con el aviso arriba de todo, y no descuenta del cupo.
      cortada = true;
    }
    const citadas = new Set(usadas);
    const { data: conClave } = deBase.length ? await admin.from('problema_fuentes').select('id, clave').eq('problema_id', e.problema_id).like('clave', 'ccyc:%') : { data: [] };
    const articulosCitados = (conClave ?? []).flatMap((f) => (citadas.has(f.id) && /^ccyc:\d+$/.test(f.clave) ? [Number(f.clave.slice(5))] : []));
    const { error: errorGuardar } = await admin
      .from('problema_escritos')
      .update({
        titulo: (previo ? e.titulo : s.titulo.trim()) || tipo.titulo,
        texto: definitivo,
        // Lo que no se leyó va primero: puede cambiar todo lo demás.
        faltantes: [...[avisoDeIncompleto(incompleto) ?? []].flat(), ...documentos.avisos, ...avisosDeRevision(revision), ...(cuadro ? avisosDelCuadro(cuadro.cuadro, cuadro.cambios, contestados) : []), ...s.faltantes.map((x) => sacarMarcas(resolverCitas(x.trim(), lista).texto).texto).filter((x) => x.length > 5), ...avisoDeNormasDeBase(deBase, articulosCitados), ...avisoDeHijoMayor(lista.filter((f) => f.clase === 'Fallos' && citadas.has(f.id)), definitivo), ...avisosAntes, ...resto.desconocidas.map(avisoDeCita)],
        fuentes_ids: usadas,
        estado: 'listo',
        error: null,
        modelo,
        redactado_at: new Date().toISOString(),
      })
      .eq('id', escritoId);
    if (errorGuardar) throw errorGuardar;
  } catch (err) {
    console.error('redactar', detalleDeError(err), err);
    await fallar(seAcaboElTiempo() ? 'Se cortó la redacción porque tardó más de lo que permite el servidor. Probá de nuevo.' : `Se cortó la redacción. Detalle: ${detalleDeError(err)}`);
  } finally {
    // Una corrida cortada no descuenta del cupo: lo descuenta la que termina el escrito.
    if (uso) await registrarUso(admin, userId, 'analisis', { modelo, usos: [uso], cantidad: cortada ? 0 : 1 });
  }
}

const INSTRUCCIONES_DATOS = `Leés un caso laboral de un estudio jurídico argentino y sacás los datos para una liquidación. No calculás nada: la cuenta la hace un programa.

- Usá solo lo que está escrito. Lo que no surge va vacío: "" en las fechas y -1 en los números. Las respuestas del abogado valen más que el relato.
- ingreso: el día en que empezó a trabajar de verdad, aunque lo hayan registrado después. egreso: el día en que terminó la relación (si lo despidieron por carta, el día en que la recibió). Fechas en formato aaaa-mm-dd. Si una fecha no dice el año, es la última que pasó antes de hoy.
- ingreso_registrado: la fecha de ingreso que figura en el recibo o en el registro, solo si es distinta de la real; si no, "".
- basico: el sueldo básico de la categoría, solo si el caso lo da separado del total del recibo.
- comercio: true solo si consta que se le aplica el convenio de empleados de Comercio (130/75). Que trabaje en un comercio no alcanza.
- registrado: el sueldo mensual que figura en el recibo más nuevo. sin_registrar: lo que cobraba por mes fuera del recibo; 0 solo si se dice que no había.
- pagado: lo que el empleador pagó al terminar o después, en total; 0 si se dice que no pagó nada.
- horas_dia: horas que trabajaba cada día de lunes a viernes. horas_sabado: horas del sábado. horas_sabado_tarde: de esas, las posteriores a las 13. horas_domingo: horas del domingo. Si se dan los horarios, sumalos; un día que se dice que no trabajaba va en 0.
- despido: true si lo despidieron o se consideró despedido y reclama o puede reclamar la indemnización; false si renunció, hubo acuerdo o no terminó.
- preaviso: true solo si se dice que le dieron el preaviso con el plazo legal.
- trabajador: true si el cliente del estudio es el trabajador.
- dudas: hasta 3 frases cortas con lo que haya que confirmar porque el caso se contradice o no es claro. No pongas lo que simplemente falta.`;

const numero = { type: 'number' } as const;
const ESQUEMA_DATOS = {
  type: 'object',
  additionalProperties: false,
  required: ['ingreso', 'ingreso_registrado', 'egreso', 'basico', 'comercio', 'registrado', 'sin_registrar', 'pagado', 'horas_dia', 'horas_sabado', 'horas_sabado_tarde', 'horas_domingo', 'despido', 'preaviso', 'trabajador', 'dudas'],
  properties: {
    ingreso: { type: 'string' },
    ingreso_registrado: { type: 'string' },
    egreso: { type: 'string' },
    basico: numero,
    comercio: { type: 'boolean' },
    registrado: numero,
    sin_registrar: numero,
    pagado: numero,
    horas_dia: numero,
    horas_sabado: numero,
    horas_sabado_tarde: numero,
    horas_domingo: numero,
    despido: { type: 'boolean' },
    preaviso: { type: 'boolean' },
    trabajador: { type: 'boolean' },
    dudas: { type: 'array', items: { type: 'string' } },
  },
} as const;

/** Lo que se lee del caso para que la app haga una cuenta. */
const QUE_LEE = {
  datos_liquidacion: [INSTRUCCIONES_DATOS, ESQUEMA_DATOS],
  datos_escenarios: [INSTRUCCIONES_ESCENARIOS, ESQUEMA_ESCENARIOS],
  datos_estimado: [INSTRUCCIONES_ESTIMADO, ESQUEMA_ESTIMADO],
} as const;
type Lectura = keyof typeof QUE_LEE;

async function datosDeLiquidacion(admin: SupabaseClient, claude: Anthropic, problemaId: string, userId: string, accion: Lectura) {
  const escenarios = accion === 'datos_escenarios';
  const [system, schema] = QUE_LEE[accion];
  const [{ data: p, error }, respuestas] = await Promise.all([
    admin.from('problemas').select('titulo, hechos, consulta_id, consultas(relato, fecha)').eq('id', problemaId).single(),
    leerRespuestas(admin, problemaId),
  ]);
  if (error || !p) throw error ?? new Error('problema');
  const consulta = p.consultas as unknown as { relato: string | null; fecha: string } | null;
  // Lo que se reclama está en la demanda, que suele venir como documento.
  const { data: docs, error: errorD } = escenarios ? await admin.from('consulta_documentos').select('nombre, texto').eq('consulta_id', p.consulta_id).order('created_at') : { data: [], error: null };
  if (errorD) throw errorD;
  const conTexto = (docs ?? []).filter((d) => d.texto?.trim());
  const porDocumento = Math.floor(60_000 / Math.max(1, conTexto.length));
  const r = await claude.beta.messages.create(
    {
      model: MODELO_DATOS,
      max_tokens: 6000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
      system,
      messages: [
        {
          role: 'user',
          content: [
            `Problema: ${p.titulo}`,
            p.hechos && `Hechos: ${p.hechos}`,
            bloqueDeRespuestas(respuestas),
            consulta?.relato?.trim() && `<relato>\n${recortar(consulta.relato, 12000)}\n</relato>`,
            ...conTexto.map((d) => `<documento nombre="${String(d.nombre).replace(/["<>]/g, '')}">\n${recortar(d.texto!, porDocumento)}\n</documento>`),
          ]
            .filter(Boolean)
            .join('\n\n'),
        },
      ],
    },
    { signal: AbortSignal.timeout(90_000) },
  );
  await registrarUso(admin, userId, 'analisis', { modelo: r.model, usos: [r.usage], cantidad: 0 });
  if (r.stop_reason !== 'end_turn') throw new Error(`stop_reason: ${r.stop_reason}`);
  return salidaJson<Record<string, unknown>>(r);
}

async function enSegundoPlano(trabajo: Promise<unknown>, cuerpo: Record<string, unknown>) {
  if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(trabajo);
  else await trabajo;
  return responder(202, cuerpo);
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
  const colegas = await colegasDe(admin, userId);
  const cuerpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const clave = Deno.env.get('ANTHROPIC_API_KEY');
  if (!clave) return responder(503, { error: 'Falta cargar la clave ANTHROPIC_API_KEY en Supabase.' });
  const claude = new Anthropic({ apiKey: clave, maxRetries: 2, timeout: 380_000, fetch: fetchConLimite });

  if (cuerpo.accion === 'redactar_seguir') {
    if (tiempoRestante() < 180_000) return responder(503, { error: 'Sin tiempo para seguir el escrito.' });
    if (!esUuid(cuerpo.escrito_id) || typeof cuerpo.desde !== 'string' || Number.isNaN(Date.parse(cuerpo.desde))) return responder(400, { error: 'Falta el escrito que hay que seguir.' });
    // «desde» es la hora que dejó la corrida anterior: solo la toma una.
    const { data: tomado } = await admin
      .from('problema_escritos')
      .update({ iniciado_at: new Date().toISOString() })
      .eq('id', cuerpo.escrito_id)
      .in('user_id', colegas)
      .eq('estado', 'generando')
      .eq('iniciado_at', new Date(cuerpo.desde).toISOString())
      .select('id');
    if (!tomado?.length) return responder(409, { error: 'Ese escrito ya lo tomó otra corrida.' });
    return enSegundoPlano(redactar(admin, claude, cuerpo.escrito_id, userId, token, true, cuerpo.completado === true), { estado: 'siguiendo' });
  }

  const lectura = typeof cuerpo.accion === 'string' && Object.hasOwn(QUE_LEE, cuerpo.accion) ? (cuerpo.accion as Lectura) : null;
  if (cuerpo.accion !== 'redactar' && !lectura) return responder(400, { error: 'Acción desconocida.' });
  if (!esUuid(cuerpo.problema_id)) return responder(400, { error: 'Falta problema_id.' });
  const tope = await pedirIA(admin, userId, { accion: String(cuerpo.accion), grupo: 'analisis', problemaId: cuerpo.problema_id });
  if (tope) return responder(429, { error: tope });
  const { data: problema } = await admin.from('problemas').select('id').eq('id', cuerpo.problema_id).in('user_id', colegas).maybeSingle();
  if (!problema) return responder(404, { error: 'El problema no existe o no es tuyo.' });

  if (lectura) {
    try {
      return responder(200, { datos: await datosDeLiquidacion(admin, claude, cuerpo.problema_id, userId, lectura) });
    } catch (err) {
      console.error(cuerpo.accion, detalleDeError(err));
      return responder(502, { error: 'La IA no pudo leer los datos del caso. Cargalos a mano o probá de nuevo.' });
    }
  }

  const tipo = typeof cuerpo.tipo === 'string' && Object.hasOwn(REDACCIONES, cuerpo.tipo) ? REDACCIONES[cuerpo.tipo] : undefined;
  if (!tipo) return responder(400, { error: 'Tipo de escrito desconocido.' });
  if (cuerpo.lado !== 'particular' && cuerpo.lado !== 'administracion') return responder(400, { error: 'Falta indicar si el cliente es el particular o la administración.' });
  const texto = (v: unknown, n: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
  const liquidacion = texto(cuerpo.liquidacion, 6000)?.replace(/<\/?liquidacion>/g, '');
  const { data: escrito, error } = await admin
    .from('problema_escritos')
    .insert({
      user_id: userId,
      problema_id: cuerpo.problema_id,
      tipo: cuerpo.tipo,
      titulo: tipo.titulo,
      lado: cuerpo.lado,
      paso: texto(cuerpo.paso, 500),
      indicaciones: [texto(cuerpo.indicaciones, 2000), liquidacion && `<liquidacion>\n${liquidacion}\n</liquidacion>`].filter(Boolean).join('\n\n') || null,
    })
    .select('id')
    .single();
  if (error || !escrito) return responder(500, { error: 'No se pudo crear el escrito.' });
  return enSegundoPlano(redactar(admin, claude, escrito.id, userId, token, false, false, leerTanda(cuerpo.tanda)), { estado: 'redactando', escrito_id: escrito.id });
});
