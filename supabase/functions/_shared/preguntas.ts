/**
 * Las preguntas de «Falta saber», igual en la app y en el servidor: cómo se
 * separan y cuáles son las que pueden cambiar la decisión.
 */

/** Una respuesta posible, con lo que hay que avisar si se la elige. */
export type OpcionDeRespuesta = {
  texto: string;
  /** Con qué papel no coincide, en una frase. Vacío si con ninguno. */
  choca: string;
  /** Reconocerla en un escrito le juega en contra al cliente. */
  perjudica: boolean;
};

export type ClaseGuardada = {
  pregunta: string;
  quien: 'cliente' | 'papel' | 'abogado';
  clave: boolean;
  /** Qué cambia según la respuesta, en las decisivas. Null: el análisis la miró y no lo es. Falta en los análisis anteriores. */
  decide?: string | null;
  /** Por qué hay que preguntarlo: qué dicen los papeles y qué no. Falta en los análisis anteriores. */
  porque?: string;
  /** Falta si la respuesta es abierta y en los análisis anteriores. «No se sabe» lo suma la app. */
  opciones?: OpcionDeRespuesta[];
};

/** Lo que sumó la IA a una pregunta, sin vacíos ni repetidas. Una sola opción no es elegir. */
export function opcionesLimpias(q: { porque?: string; opciones?: OpcionDeRespuesta[] }): Pick<ClaseGuardada, 'porque' | 'opciones'> {
  const limpio = (t: string | undefined) => igualarPregunta(t ?? '');
  const opciones = (q.opciones ?? [])
    // El punto final separa la opción del detalle: no va en el texto.
    .map((o) => ({ texto: limpio(o.texto).replace(/\.+$/, ''), choca: limpio(o.choca), perjudica: !!o.perjudica }))
    .filter((o, i, xs) => o.texto && !/^no (se|lo) sabe$/i.test(o.texto) && xs.findIndex((x) => x.texto.toLowerCase() === o.texto.toLowerCase()) === i)
    .slice(0, 5);
  return { ...(limpio(q.porque) ? { porque: limpio(q.porque) } : {}), ...(opciones.length > 1 ? { opciones } : {}) };
}

/** Cuántas se muestran primero. */
export const MAXIMO_DECISIVAS = 2;

export const igualarPregunta = (t: string) => t.replace(/\s+/g, ' ').trim();

/** «1) … 2) … 3) …» en un solo renglón: cada número, si siguen el orden, abre el suyo. */
function enRenglones(texto: string): string {
  if (!/^\s*1[.)]\s/.test(texto)) return texto;
  let sigue = 2;
  return texto.replace(/\s+(\d{1,2})([.)])\s+/g, (m, n: string, cierre: string) => (Number(n) === sigue ? `\n${sigue++}${cierre} ` : m));
}

/** «Confirmar la fecha.», «Hay que pedir el legajo.», «Falta el recibo.», «Si firmó algo.»: otra cosa por averiguar, no una aclaración. */
const ES_TAREA = /^(\p{L}*[aei]r(lo|la|los|las|le|les|se)?|hay|falta|faltan|si|verificá|confirmá|revisá|controlá|pedí|preguntá)(?!\p{L})/iu;

/**
 * Separa «Falta saber» en renglones para tildar, sin perder texto: lo que no es
 * pregunta queda como renglón propio, y una introducción («Sobre el pago, ¿…?»)
 * va con su pregunta.
 */
export function separarPreguntas(texto: string | null): string[] {
  const lineas = enRenglones(texto ?? '')
    .split(/\n+/)
    .map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);
  const items: string[] = [];
  for (const linea of lineas) {
    let intro = '';
    // Con una sola pregunta en el renglón, lo que la sigue la explica.
    const unaSola = linea.split('¿').length === 2;
    let preguntada = false;
    for (const [parte] of linea.matchAll(/¿[^?]*\??|[^¿]+/g)) {
      if (parte.startsWith('¿')) {
        items.push((intro + parte).trim());
        intro = '';
        preguntada = true;
        continue;
      }
      // Restos sin letras (un paréntesis o un punto que cierra) van con lo anterior.
      if (!/[\p{L}\d]/u.test(parte) && items.length > 0 && !parte.includes('(')) {
        items[items.length - 1] += parte.trimEnd();
        continue;
      }
      const corte = Math.max(...['. ', '! ', '; '].map((x) => parte.lastIndexOf(x))) + 1;
      // «Control: se entendió «tomaría».» presenta a la pregunta que sigue.
      if (/^control:/i.test(parte)) {
        intro = parte;
        continue;
      }
      const cerrada = /[.!;]\s*$/.test(parte);
      const suelto = (cerrada ? parte : parte.slice(0, corte)).trim();
      // «Confirmalo con los comprobantes.» habla de la pregunta de antes: sola no se entiende.
      const deLaAnterior = /^(confirm|verific|control|revis|ped|preguntá)\p{L}*(lo|la|los|las)\b/iu.test(suelto);
      // «¿Entraste en abril o antes? Dijiste «casi diez años».» es una sola pregunta.
      const laExplica = unaSola && preguntada && !ES_TAREA.test(suelto);
      if (suelto && items.length > 0 && (deLaAnterior || laExplica)) items[items.length - 1] += ` ${suelto}`;
      else if (suelto) items.push(suelto);
      intro = cerrada ? '' : parte.slice(corte);
    }
    if (intro.trim()) items.push(intro.trim());
  }
  return [...new Set(items)];
}

/** La clase de una pregunta: la suya o, si el análisis juntó dos en una entrada («¿Cobró? ¿Cuánto?»), la de esa entrada. */
export function claseDe<C extends { pregunta: string }>(clases: C[], pregunta: string): C | undefined {
  const q = igualarPregunta(pregunta);
  return clases.find((c) => igualarPregunta(c.pregunta) === q) ?? clases.find((c) => igualarPregunta(c.pregunta).includes(q));
}

/** Las opciones de una pregunta, solo si es esa misma: las de «¿Cobró? ¿Cuánto?» no sirven para «¿Cuánto?». */
export const opcionesDe = (clases: ClaseGuardada[], pregunta: string): OpcionDeRespuesta[] => clases.find((c) => igualarPregunta(c.pregunta) === igualarPregunta(pregunta))?.opciones ?? [];

/** Las clases con las decisivas del último análisis; las de antes dejan de serlo. */
export function marcarDecisivas(clases: ClaseGuardada[], preguntas: string[], decisivas: { pregunta: string; decide: string }[]): ClaseGuardada[] {
  const van = decisivas
    .filter((d, i, xs) => d.decide.trim() && preguntas.includes(d.pregunta) && xs.findIndex((x) => x.pregunta === d.pregunta) === i)
    .slice(0, MAXIMO_DECISIVAS);
  const suyas = van.map((d): ClaseGuardada => ({ quien: 'cliente', ...claseDe(clases, d.pregunta), pregunta: d.pregunta, clave: true, decide: d.decide.trim() }));
  const otras = clases.filter((c) => !suyas.some((s) => igualarPregunta(s.pregunta) === igualarPregunta(c.pregunta)));
  return [...suyas, ...otras.map((c) => ({ ...c, decide: null }))];
}

// --- Testigos ---------------------------------------------------------------------

/** Una sola pregunta: separarPreguntas la deja en un renglón. */
export const PREGUNTA_TESTIGOS = '¿Quiénes pueden declarar como testigos, con nombre y domicilio, y qué vio o sabe cada uno?';
const PARA_EL_CLIENTE = '¿Quiénes podrían declarar como testigos? Decime el nombre, el domicilio y qué vio o sabe cada uno.';
const POR_QUE_TESTIGOS = 'Lo que no está en un papel, como un acuerdo de palabra, suele probarse con testigos. Lo que anotes acá va a la prueba del escrito.';
const VA_A_JUICIO = ['conciliacion', 'accion_judicial', 'contestacion_demanda'];

type ConPreguntas = {
  camino: string;
  estado?: string;
  preguntas: string | null;
  clases_preguntas?: ClaseGuardada[];
  preguntas_cliente?: { pregunta: string; texto: string | null }[];
};

/**
 * Suma quién puede declarar, si nadie lo preguntó: en la demanda ya es tarde.
 * Va una sola vez por consulta, en el primer problema que puede terminar en juicio.
 */
export function conTestigos<T extends ConPreguntas>(problemas: T[]): T[] {
  const abiertos = problemas.filter((p) => p.estado !== 'descartado');
  if (abiertos.some((p) => /\btestigos?\b/i.test(p.preguntas ?? ''))) return problemas;
  const primero = abiertos.find((p) => VA_A_JUICIO.includes(p.camino));
  return problemas.map((p) => {
    if (p !== primero) return p;
    const clases = p.clases_preguntas ?? [];
    return {
      ...p,
      preguntas: [p.preguntas?.trim(), PREGUNTA_TESTIGOS].filter(Boolean).join('\n'),
      // Si ninguna está marcada como clave, se ven todas: marcar esta escondería las demás.
      clases_preguntas: [...clases, { pregunta: PREGUNTA_TESTIGOS, quien: 'cliente' as const, clave: clases.some((c) => c.clave), porque: POR_QUE_TESTIGOS }],
      ...(p.preguntas_cliente ? { preguntas_cliente: [...p.preguntas_cliente, { pregunta: PREGUNTA_TESTIGOS, texto: PARA_EL_CLIENTE }] } : {}),
    };
  });
}
