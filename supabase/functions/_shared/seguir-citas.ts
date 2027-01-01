// Qué artículos aplican y qué fallos citan los fallos del análisis. Se leen de su
// texto, sin IA, para sumar lo que ya está en la Biblioteca y avisar lo que no.

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const corrido = (t: string) => llano(t).replace(/\s+/g, ' ').replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1');

// --- Artículos ------------------------------------------------------------------

/**
 * Las normas que se reconocen después de un artículo; gana la que aparece
 * primero. Con null, las que no se siguen: los códigos procesales, el Código
 * Civil derogado y las que un fallo nombra por costumbre.
 */
const NORMAS: [RegExp, string | null][] = [
  [/codigos? (?:de )?proc|cod\.? ?proc|\bc\.? ?p\.? ?(?:c|l|f|p|m)|\bcf?cpcc|ritual|constituci|\bc\.? ?n\b|const\.|cedaw|convenci|pacto|tratado|decreto|resoluci|acuerdo|acordada|reglament|directiva|dich[ao] (?:norma|codigo|ley|cuerpo)|(?:mismo|citado|mencionado) (?:cuerpo|codigo|ordenamiento)/i, null],
  [/codigo civil y comercial|cod\.? ?civ(?:il|\.)? ?y ?com|\bc\.?c\.? ?y ?c\.?(?:n\b|o\.?|\b)|\bc\.?c\.?c\.?n?\b/i, 'ccyc'],
  [/codigo civil|cod\.? ?civ|\bc\.? ?c(?:iv)?\b/i, null],
  [/\bl\.? ?c\.? ?t\b|ley de contrato/i, 'ley-nac-20744'],
  [/\bl\.? ?r\.? ?t\b|ley de riesgos/i, 'ley-nac-24557'],
  [/\bl\.? ?n\.? ?e\b|ley nacional de empleo/i, 'ley-nac-24013'],
  [/\bl\.? ?d\.? ?c\b|defensa del consumidor/i, 'ley-nac-24240'],
  [/\bley(?:es)? (?:provincial |nacional )?(?:n(?:ro|um)?[.º°o]* ?)?\d{2,5}/i, 'ley'],
];

/**
 * Las que no dicen nada del reclamo: la interpretación y la aplicación de la ley
 * en el tiempo, que están en casi cualquier sentencia.
 */
const DE_COSTUMBRE = new Set(['ccyc:1', 'ccyc:2', 'ccyc:3', 'ccyc:7']);

export type Aplicado = { norma: string; numero: string; /** Cuántos de los fallos lo aplican. */ fallos: number; veces: number };
export type FalloLeido = { id: string; texto: string; /** De un tribunal del caso: sus leyes provinciales son las del caso. */ local: boolean };

/** Los artículos que aplica un texto, como «ccyc:525» o «ley-nac-24013:8». */
function articulosEn(f: FalloLeido, jurisdiccion: string): string[] {
  const t = corrido(f.texto);
  return [...t.matchAll(/\b(?:arts?\b\.?|articulos?) ?(?=\d)/gi)].flatMap((m) => {
    const desde = m.index + m[0].length;
    const tramo = t.slice(desde, desde + 130).split(/[;]|\barts?\b|\barticulos?\b/i)[0];
    let mejor: { en: number; id: string | null; dicho: string } | null = null;
    for (const [r, id] of NORMAS) {
      const x = r.exec(tramo);
      if (x && (!mejor || x.index < mejor.en)) mejor = { en: x.index, id, dicho: x[0] };
    }
    if (!mejor?.id) return [];
    const norma = mejor.id === 'ley' ? deLey(mejor.dicho, f.local, jurisdiccion) : mejor.id;
    if (!norma) return [];
    const numeros = tramo
      .slice(0, mejor.en)
      .replace(/\b(?:inc(?:iso|s)?|ap(?:art(?:ado)?)?|pto|punto)s?\b\.? ?["“]?\w+["”]?\)?/gi, ' ')
      .replace(/\b\d+[º°]? ?(?:parrafo|parte|oracion)/gi, ' ');
    // Con un punto en el medio ya es otra oración.
    if (/\. (?:[A-Z]|\d+[º°])/.test(numeros)) return [];
    return [...numeros.matchAll(/\b(\d{1,4})(?: ?[º°])?( (?:bis|ter|quater))?\b/gi)].map(([, n, bis]) => `${norma}:${Number(n)}${(bis ?? '').toLowerCase()}`);
  });
}

/** La misma ley por número puede ser de la Nación o de una provincia: la que no se puede saber no se sigue. */
function deLey(dicho: string, local: boolean, jurisdiccion: string): string | null {
  const numero = /\d+/.exec(dicho)![0];
  if (/nacional/i.test(dicho) || Number(numero) >= 16000) return `ley-nac-${numero}`;
  return local && jurisdiccion !== 'nacion' ? `ley-${jurisdiccion}-${numero}` : null;
}

/** Los que aplican por lo menos dos de los fallos, o uno solo pero varias veces: eso es de lo que trata. */
export function articulosAplicados(fallos: FalloLeido[], jurisdiccion: string): Aplicado[] {
  const cuenta = new Map<string, Aplicado>();
  for (const f of fallos) {
    const suyos = new Map<string, number>();
    for (const a of articulosEn(f, jurisdiccion)) suyos.set(a, (suyos.get(a) ?? 0) + 1);
    for (const [a, veces] of suyos) {
      const [norma, numero] = a.split(':');
      const c = cuenta.get(a) ?? { norma, numero, fallos: 0, veces: 0 };
      cuenta.set(a, { ...c, fallos: c.fallos + 1, veces: c.veces + veces });
    }
  }
  return [...cuenta.values()]
    .filter((a) => (a.fallos > 1 || a.veces > 2) && !DE_COSTUMBRE.has(`${a.norma}:${a.numero}`))
    .sort((a, b) => b.fallos - a.fallos || b.veces - a.veces || a.numero.localeCompare(b.numero, 'es', { numeric: true }));
}

/** Las leyes de honorarios y de procedimiento se aplican en todo juicio: no fundan un reclamo. */
export const NO_FUNDA_EL_RECLAMO = /honorari|arancel|procesal|procedimiento|tasa de justicia|organica del poder judicial|orgánica del poder judicial/i;

const nombreDeNorma = (id: string) => (id === 'ccyc' ? 'Código Civil y Comercial' : `ley ${id.replace(/^ley-[a-z]+-/, '').replace(/(\d)(?=(\d{3})+$)/g, '$1.')}`);

/** Los que aplican varios fallos y no están cargados, en un solo renglón: son para buscarlos afuera. */
export function avisoDeArticulosQueFaltan(faltan: Aplicado[], maximo = 3): string[] {
  const varios = faltan.filter((a) => a.fallos > 1);
  const normas = [...new Set(varios.map((a) => a.norma))].slice(0, maximo).map((n) => {
    const numeros = varios.filter((a) => a.norma === n).map((a) => a.numero).sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).slice(0, 4);
    return `${nombreDeNorma(n)} (${numeros.length > 1 ? 'arts.' : 'art.'} ${numeros.join(', ')})`;
  });
  return normas.length ? [`Los fallos elegidos aplican normas que no están en la Biblioteca: ${normas.join('; ')}. Fijate si siguen vigentes antes de usarlas.`] : [];
}

// --- Fallos ---------------------------------------------------------------------

export type Citado = { /** Como puede estar escrito en la Biblioteca. */ variantes: string[]; /** El texto alrededor de la cita. */ contexto: string; /** El número ya dice cuál es, sin mirar la carátula. */ seguro: boolean };

/** Los expedientes de otros fallos que nombra un texto, según cómo los numera cada tribunal. */
export function expedientesCitados(texto: string, jurisdiccion: string | null): Citado[] {
  const t = corrido(texto);
  const con = (en: number, largo: number) => t.slice(Math.max(0, en - 220), en + largo + 60);
  if (jurisdiccion === 'Mendoza') return [...t.matchAll(/\b13-\d{6,8}-\d(?:\/\d+)?/g)].map((m) => ({ variantes: [m[0]], contexto: con(m.index, m[0].length), seguro: true }));
  if (jurisdiccion === 'Buenos Aires')
    return [...t.matchAll(/\b(Rc|Rp|Rl|[ABCILPQ])\.? ?(\d{5,6})\b/g)].map((m) => ({
      variantes: [...new Set([m[1], m[1].toLowerCase(), m[1].toUpperCase()].flatMap((l) => [`${l} ${m[2]}`, `${l}. ${m[2]}`]))],
      contexto: con(m.index, m[0].length),
      seguro: true,
    }));
  // Tierra del Fuego numera «2744/20» en cada tribunal: hace falta que coincida también la carátula.
  if (jurisdiccion === null || jurisdiccion === 'Tierra del Fuego')
    return [...t.matchAll(/(?<![\d/-])(\d{2,5})\/(?:20)?(\d{2})(?![\d/])/g)].map((m) => ({ variantes: [`${m[1]}/${m[2]}`, `${m[1]}/20${m[2]}`], contexto: con(m.index, m[0].length), seguro: false }));
  return [];
}

const palabras = (t: string): string[] => llano(t).toLowerCase().match(/[a-z]+/g) ?? [];
const COMUNES = new Set('contra otros otras provincia tierra fuego municipalidad despido accion recurso queja sobre danos perjuicios sucesion banco instituto seguros compania sociedad anonima ordinario amparo administrativo contencioso ejecutivo laboral trabajo familia incidente apelacion divorcio alimentos demanda'.split(' '));

/** Si alrededor de la cita se nombra a las partes: por un apellido o, en familia, por las iniciales. */
export function coincideCaratula(caratula: string, contexto: string): boolean {
  const partes = palabras(caratula.split(/\bs\s?\//i)[0]);
  const alrededor = palabras(contexto);
  if (partes.some((p) => p.length > 4 && !COMUNES.has(p) && alrededor.includes(p))) return true;
  const iniciales = partes.filter((p) => p.length <= 2).slice(0, 4);
  return iniciales.length === 4 && ` ${alrededor.join(' ')} `.includes(` ${iniciales.join(' ')} `);
}

/** Se citan en casi toda sentencia para decir que el juez no tiene que tratar cada argumento: no aportan nada al reclamo. */
const DE_FORMULA = new Set(['258:304', '262:222', '265:301', '272:225', '274:113', '276:132', '280:320', '280:3201', '291:390', '297:140', '301:602']);

/** Los de la Corte citados por tomo y página que nombran por lo menos dos fallos. */
export function fallosDeLaCorte(textos: string[]): string[] {
  const cuenta = new Map<string, number>();
  for (const t of textos)
    for (const c of new Set([...corrido(t).matchAll(/\bfallos?["”»]?:? ?["“«]?((?:\d{3}: ?\d{1,4}(?:[,;y ]+)?)+)/gi)].flatMap((m) => [...m[1].matchAll(/(\d{3}): ?(\d{1,4})/g)].map((x) => `${x[1]}:${x[2]}`))))
      cuenta.set(c, (cuenta.get(c) ?? 0) + 1);
  return [...cuenta].filter(([c, n]) => n > 1 && !DE_FORMULA.has(c)).sort((a, b) => b[1] - a[1]).map(([c]) => c);
}
