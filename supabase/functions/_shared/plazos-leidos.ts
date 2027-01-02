/**
 * Los plazos que fija una cédula o un proveído: qué se le pide a la IA y con qué
 * forma. Lo usan «leer-cedula» y «leer-proveido». Un acto puede fijar varios, para
 * personas distintas: se piden todos, y los que no se entienden van igual.
 */

export type PlazoIA = {
  texto: string;
  que_hacer: string;
  dias: number;
  unidad: string;
  fecha: string;
  obligado: string;
  quien: string;
  norma_citada: string;
  corre_desde: string;
  corre_desde_texto: string;
  regla_id: string;
};

export const PEDIDO_DE_PLAZOS = `- "plazos": todos los plazos, audiencias y fechas límite que el acto fija de ahora en adelante, uno por cada uno, aunque sean para otra persona. Un mismo acto suele fijar varios en párrafos distintos (por ejemplo, un traslado a una parte y un informe a un organismo): recorrelo entero, párrafo por párrafo, y no te quedes con el primero ni con el más importante. No incluyas los que solo cuentan algo que ya pasó, ni los de las normas transcriptas que el acto no aplica. Si no fija ninguno, lista vacía. En cada uno:
  - "texto": la frase del documento que lo fija, copiada textualmente, con los días y a quién se dirige.
  - "que_hacer": lo que hay que cumplir, en una frase corta que empiece con un verbo en infinitivo, por ejemplo "Contestar el traslado de la medida cautelar".
  - "dias" y "unidad": el número y si son dias (lo común: hábiles, o sin aclarar), dias_corridos, horas, meses o fecha (una audiencia o un día fijo). Si es una fecha, o si el plazo está pero no se lee o no se entiende cuánto dura, "dias" va en 0. Un plazo que no entendés va igual en la lista.
  - "fecha": AAAA-MM-DD, solo si el acto fija un día. Si no, vacío. No calcules vencimientos.
  - "obligado": a qué parte del juicio le toca cumplirlo: actora, demandada, tercero (perito, organismo o persona que no es parte), tribunal, todas, o no_se_sabe. Si dice "la contraria", fijate quién pidió lo que se sustancia. El organismo demandado y sus autoridades son la demandada.
  - "quien": quién lo cumple, como lo dice el documento y por su función, por ejemplo "la presidencia del organismo demandado".
  - "norma_citada": el artículo que el documento cita para ese plazo, o vacío.
  - "corre_desde": esta_notificacion si corre desde que se notifica este acto a quien lo tiene que cumplir por esta misma cédula; otro_acto si corre desde otra cosa (que se reciba un oficio, que venza otro plazo, que se cumpla algo); no_se_sabe si no surge.
  - "corre_desde_texto": si es otro_acto, qué es, en pocas palabras, por ejemplo "que el organismo recibe el oficio". Si no, vacío.
  - "regla_id": el de <plazos_cargados> que corresponde a ese plazo, con el mismo criterio que para una sola: solo si encaja claramente. Si no, "ninguna".`;

const TEXTO = { type: 'string' } as const;
const CAMPOS = {
  texto: TEXTO,
  que_hacer: TEXTO,
  dias: { type: 'integer' },
  unidad: { type: 'string', enum: ['dias', 'dias_corridos', 'horas', 'meses', 'fecha'] },
  fecha: TEXTO,
  obligado: { type: 'string', enum: ['actora', 'demandada', 'tercero', 'tribunal', 'todas', 'no_se_sabe'] },
  quien: TEXTO,
  norma_citada: TEXTO,
  corre_desde: { type: 'string', enum: ['esta_notificacion', 'otro_acto', 'no_se_sabe'] },
  corre_desde_texto: TEXTO,
  regla_id: TEXTO,
} as const;

export const ESQUEMA_PLAZOS = {
  type: 'array',
  items: { type: 'object', additionalProperties: false, required: Object.keys(CAMPOS), properties: CAMPOS },
} as const;

export type ReglaResumida = { id: string; fuero: string; titulo: string; desde: string; norma: string };

const corto = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Los plazos cargados que manda la app, recortados. */
export function leerReglas(v: unknown): ReglaResumida[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 500)
    .map((r) => ({
      id: corto(r?.id, 60),
      fuero: corto(r?.fuero, 60),
      titulo: corto(r?.titulo, 160),
      desde: corto(r?.desde, 160),
      norma: corto(r?.norma, 80),
    }))
    .filter((r) => /^[a-z0-9-]+$/.test(r.id));
}

export const listaDeReglas = (reglas: ReglaResumida[]) =>
  `<plazos_cargados>\n${reglas.map((r) => `- ${r.id} (${r.fuero}): ${r.titulo}; corre desde ${r.desde}${r.norma ? `; norma: ${r.norma}` : ''}`).join('\n') || '(no hay plazos cargados)'}\n</plazos_cargados>`;

/** Con qué nombre termina el fuero de cada plazo, según de qué justicia es. */
export const NOMBRE_JUSTICIA: Record<string, string> = { tdf: 'Tierra del Fuego', nacion: 'justicia nacional o federal', caba: 'Ciudad de Buenos Aires', pba: 'Buenos Aires', cordoba: 'Córdoba', mendoza: 'Mendoza' };

/**
 * Los plazos de esas justicias. La lista entera es casi todo lo que se paga al leer
 * una cédula. Los nacionales y federales van siempre: hay juzgados federales en
 * todas las provincias. Lo que no se reconoce también va.
 */
export function reglasDeJusticias(reglas: ReglaResumida[], justicias: string[]): ReglaResumida[] {
  const nombres = Object.entries(NOMBRE_JUSTICIA);
  const de = (r: ReglaResumida) => nombres.find(([, n]) => r.fuero.endsWith(`, ${n}`))?.[0];
  return reglas.filter((r) => {
    const j = de(r);
    return !j || j === 'nacion' || justicias.includes(j);
  });
}

/** Las justicias que pidió la app, o null si es una versión que no las manda: ahí van todos los plazos. */
export function leerJusticias(v: unknown): string[] | null {
  const suyas = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && Object.hasOwn(NOMBRE_JUSTICIA, x)) : [];
  return suyas.length ? suyas : null;
}

/** Si la cédula es de una justicia cuyos plazos no se mandaron, hay que leerla de nuevo con los suyos. */
export const faltanSusPlazos = (justicia: unknown, mandadas: string[] | null): justicia is string =>
  !!mandadas && typeof justicia === 'string' && justicia !== 'nacion' && Object.hasOwn(NOMBRE_JUSTICIA, justicia) && !mandadas.includes(justicia);
