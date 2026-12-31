// La ficha del expediente: qué vencimientos son el mismo, qué escrito cumple
// cada uno y qué hay que controlar. Funciones puras, para probarlas con node.
import { procesoDe } from './cedula/flujo';
import type { Expediente, Parte, TipoMovimiento, Vencimiento } from './tipos';

// --- El mismo vencimiento, anotado dos veces ---------------------------------------

type Comparable = Pick<Vencimiento, 'id' | 'expediente_id' | 'fecha' | 'plazo_dias' | 'norma'>;

/** La norma del plazo, sin la del cómputo: «Ley 147 (TDF), art. 431.1». */
export const normaDelPlazo = (norma: string | null) => (norma ?? '').split('. Cómputo:')[0].trim();

const esElMismo = (a: Comparable, b: Comparable) =>
  a.fecha === b.fecha && !!a.plazo_dias && a.plazo_dias === b.plazo_dias && !!normaDelPlazo(a.norma) && normaDelPlazo(a.norma) === normaDelPlazo(b.norma);

/**
 * Los que anotó el análisis en el caso (sin expediente) y son el mismo plazo que
 * `v`: igual día, días y norma. Dos del expediente nunca se juntan, porque pueden
 * venir de dos cédulas; si hay más de un candidato, tampoco.
 */
export function copiasDe<T extends Comparable>(v: Comparable, delCaso: T[]): T[] {
  if (!v.expediente_id || delCaso.some((x) => x.id !== v.id && x.expediente_id && esElMismo(x, v))) return [];
  return delCaso.filter((x) => !x.expediente_id && esElMismo(x, v));
}

export type VencimientoUnido = Vencimiento & { copias: Vencimiento[] };
const pendientesPrimero = (a: Vencimiento, b: Vencimiento) => Number(a.cumplido) - Number(b.cumplido) || a.fecha.localeCompare(b.fecha);
export const AVISO_COPIA = 'También está en el análisis del caso';

/**
 * Para las listas con vencimientos de uno o más casos (Hoy, el calendario, la
 * ficha del caso): saca las copias y las deja dentro del que repiten.
 */
export function juntarRepetidos<T extends Vencimiento>(lista: T[]): (T & { copias: T[] })[] {
  const unidos = lista.map((v) => ({ v, copias: copiasDe(v, lista.filter((x) => x.caso_id === v.caso_id)) }));
  const repetidos = new Set(unidos.flatMap((u) => u.copias.map((c) => c.id)));
  return unidos.filter((u) => !repetidos.has(u.v.id)).map(({ v, copias }) => ({ ...v, copias, cumplido: v.cumplido && copias.every((c) => c.cumplido) })).sort(pendientesPrimero);
}

/** Los del expediente, cada uno con sus copias. Está cumplido solo si lo están todas. */
export function unirVencimientos(delExpediente: Vencimiento[], delCaso: Vencimiento[]): VencimientoUnido[] {
  return delExpediente
    .map((v) => {
      const copias = copiasDe(v, delCaso);
      return { ...v, copias, cumplido: v.cumplido && copias.every((c) => c.cumplido) };
    })
    .sort(pendientesPrimero);
}

// --- El escrito que cumple el vencimiento --------------------------------------------

const JUDICIALES: [RegExp, string][] = [
  [/pronto despacho/, 'pronto-despacho'],
  [/perici|perit/, 'impugna-pericia'],
  [/contest\w*.*(demanda|reconvencion)|presentar la contestacion/, 'contesta-demanda'],
  [/(contest\w*|traslado|vista).*cautelar/, 'contesta-cautelar'],
  [/contest\w*|traslado/, 'contesta-traslado'],
  [/oponer excepciones/, 'excepciones-ejecutivo'],
  [/aclaratoria|aclaracion/, 'aclaratoria'],
  [/reposicion/, 'reposicion'],
  [/casacion/, 'casacion'],
  [/apela.*sentencia/, 'apelacion-definitiva'],
  [/^(apelacion|apelar)/, 'apelacion-interlocutoria'],
];
const ADMINISTRATIVOS: [RegExp, string][] = [
  [/aclaratoria|aclaracion/, 'aclaratoria-administrativa'],
  [/reconsideracion/, 'reconsideracion'],
  [/jerarquico/, 'jerarquico'],
  [/alzada/, 'alzada'],
  [/alegato/, 'alegato-administrativo'],
  [/fundamentos/, 'mejora-fundamentos'],
  [/contest|vista|traslado/, 'contesta-vista-administrativa'],
];

/** El modelo de escrito para ese vencimiento, por su título. Null si no hay uno: no se ofrece otro parecido. */
export function modeloDelVencimiento(titulo: string, tipo: Expediente['tipo']): string | null {
  const t = titulo.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  // Se contesta o se prueba en la audiencia, o es un aviso y no un escrito.
  if (/ofrecer|^audiencia/.test(t)) return null;
  return (tipo === 'judicial' ? JUDICIALES : ADMINISTRATIVOS).find(([r]) => r.test(t))?.[1] ?? null;
}

type ParaControlar = Pick<Expediente, 'tipo' | 'tipo_proceso' | 'fuero' | 'organismo' | 'jurisdiccion'>;

/** En lo laboral de Tierra del Fuego el plazo escrito no es la regla de la ley: depende de lo que ordene la cédula. */
export function controlDeContestacion(e: ParaControlar, v: Pick<Vencimiento, 'norma'>): string | null {
  if (e.jurisdiccion !== 'tdf' || e.tipo !== 'judicial' || procesoDe(e) !== 'laboral' || !/art\. 431\.1\b/.test(v.norma ?? '')) return null;
  return 'Controlá que la cédula ordene contestar por escrito. En lo laboral, la Ley 147 prevé contestar en la audiencia (art. 642.2); los 10 días del art. 431.1 son del sumario.';
}

// --- Partes ---------------------------------------------------------------------------

/** Solo quien está enfrente: un codemandado o un tercero no es la contraparte. */
export const esContraparte = (p: Pick<Parte, 'rol' | 'es_cliente'>, rolCliente: Expediente['rol_cliente']) =>
  !p.es_cliente && ((rolCliente === 'actora' && p.rol === 'demandada') || (rolCliente === 'demandada' && p.rol === 'actora'));

// --- Títulos frecuentes de cada movimiento ----------------------------------------------

export const TITULOS_FRECUENTES: Record<TipoMovimiento, string[]> = {
  cedula: ['Traslado de la demanda', 'Notifica la apertura a prueba', 'Notifica la sentencia'],
  providencia: ['Primer despacho', 'Corre traslado', 'Abre a prueba'],
  resolucion: ['Sentencia definitiva', 'Resuelve excepciones', 'Regula honorarios'],
  escrito_propio: ['Contesta la demanda', 'Ofrece prueba', 'Solicita pronto despacho'],
  escrito_contraparte: ['Contesta la demanda', 'Contesta el traslado', 'Interpone recurso'],
  audiencia: ['Audiencia de conciliación', 'Audiencia preliminar', 'Audiencia de testigos'],
  nota: ['Llamado al juzgado', 'Consulta en mesa de entradas', 'Reunión con el cliente'],
  otro: ['Presentación de la pericia', 'Respuesta de un oficio', 'Diligencia del oficial de justicia'],
};
