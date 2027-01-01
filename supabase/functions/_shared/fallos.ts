// Qué fallos lee la IA y cuánto de cada uno. Los usa analizar-consulta.

/** Un punto del caso que un fallo puede respaldar o contradecir, con cómo buscarlo. */
export type Cuestion = {
  cuestion: string;
  expresiones: string[];
  palabras: string;
  /** Para cuál de los reclamos del problema se busca, contando desde 1. Sin dato, el primero. */
  reclamo?: number;
};

export type FalloHallado = {
  fallo_id: string;
  grupo?: 'local' | 'nacion' | 'otra';
  puntaje?: number | null;
  resumen?: string | null;
};

export const LUGARES_DE_FALLOS = {
  /** Fallos distintos que lee la IA, sumando todas las cuestiones. */
  total: 20,
  /** Por cada cuestión. */
  porCuestion: 5,
  locales: 3,
  nacion: 1,
  /** Un fallo de afuera entra si llega a esta parte del puntaje del mejor de su cuestión. */
  minimo: 0.6,
};
/** «alternados»: uno de la provincia y uno de afuera por vez, para que una lista larga de un lado no deje al otro sin lugar. */
type Lugares = typeof LUGARES_DE_FALLOS & { alternados?: boolean };

/**
 * Los topes crecen con los reclamos del problema: con lugares fijos, uno que
 * junta tres reclamos dejaba a alguno sin fallos. Con uno solo queda como estaba.
 * «mostrar» es el máximo de Fallos del tablero; el de la app es el más alto.
 */
export function topesDeFallos(reclamos: number): { cuestiones: number; leer: number; mostrar: number } {
  if (reclamos <= 1) return { cuestiones: 8, leer: 20, mostrar: 10 };
  if (reclamos === 2) return { cuestiones: 10, leer: 24, mostrar: 12 };
  return { cuestiones: 12, leer: 26, mostrar: 15 };
}

/** Los reclamos del problema, sin repetir el nombre, con las voces del tesauro que dicen de qué es cada uno. */
export function reclamosValidos(x: unknown, voces: Set<number>, maximo = 6): { nombre: string; voces: number[] }[] {
  const vistos = new Set<string>();
  return (Array.isArray(x) ? x : [])
    .map((r) => ({
      nombre: limpio(String(r?.nombre ?? '')).replace(/[;«»]/g, '').slice(0, 50).trim(),
      voces: [...new Set((Array.isArray(r?.voces) ? r.voces : []).map(Number))].filter((n): n is number => voces.has(n as number)).slice(0, 3),
    }))
    .filter(({ nombre: n }) => n && !vistos.has(n.toLocaleLowerCase('es')) && !!vistos.add(n.toLocaleLowerCase('es')))
    .slice(0, maximo);
}

const limpio = (t: string) => t.replace(/\s+/g, ' ').trim();

/**
 * Las cuestiones que sirven para buscar: con nombre y alguna expresión, sin
 * repetir y hasta `maximo`. Con varios reclamos van alternadas (la primera de
 * cada uno, después la segunda), para que el corte no caiga siempre en el último.
 */
export function cuestionesValidas(x: unknown, maximo = 8, reclamos = 1): Cuestion[] {
  if (!Array.isArray(x)) return [];
  const vistas = new Set<string>();
  const validas = x
    .flatMap((c): Cuestion[] => {
      const cuestion = limpio(String(c?.cuestion ?? ''));
      const expresiones = [...new Set(((c?.expresiones ?? []) as unknown[]).map((e) => limpio(String(e))).filter(Boolean))].slice(0, 5);
      const clave = cuestion.toLocaleLowerCase('es');
      if (!cuestion || !expresiones.length || vistas.has(clave)) return [];
      vistas.add(clave);
      const n = Number(c?.reclamo);
      return [{ cuestion, expresiones, palabras: limpio(String(c?.palabras ?? '')), ...(reclamos > 1 ? { reclamo: Number.isInteger(n) && n >= 1 && n <= reclamos ? n : 1 } : {}) }];
    });
  const vuelta = new Map<number, number>();
  return validas
    .map((c) => {
      const r = c.reclamo ?? 1;
      const turno = reclamos > 1 ? (vuelta.get(r) ?? 0) : 0;
      vuelta.set(r, turno + 1);
      return { c, turno };
    })
    .sort((a, b) => a.turno - b.turno || (reclamos > 1 ? a.c.reclamo! - b.c.reclamo! : 0))
    .map(({ c }) => c)
    .slice(0, maximo);
}

/**
 * Los de una cuestión, en el orden en que entran: primero los que obligan en el
 * caso, después el de la Nación y después los de otras provincias. Los de afuera
 * entran solo si tratan el tema casi tanto como el mejor. De varios con el mismo
 * resumen (el tribunal repite su doctrina) va uno.
 */
function enOrden<F extends FalloHallado>(filas: F[], lugares: Lugares): F[] {
  const nota = (f: F) => f.puntaje ?? 0;
  const mejor = Math.max(0, ...filas.map(nota));
  const doctrinas = new Set<string>();
  const distintas = [...filas]
    .sort((a, b) => nota(b) - nota(a))
    .filter((f) => {
      const doctrina = limpio(f.resumen ?? '').slice(0, 200);
      if (doctrina.length < 80) return true;
      return !doctrinas.has(doctrina) && !!doctrinas.add(doctrina);
    });
  const de = (grupo: F['grupo'], minimo: number) => distintas.filter((f) => f.grupo === grupo && nota(f) >= minimo);
  const locales = de('local', 0).slice(0, lugares.locales);
  const nacion = de('nacion', mejor * lugares.minimo).slice(0, lugares.nacion);
  const otras = de('otra', mejor * lugares.minimo);
  if (!lugares.alternados) return [...locales, ...nacion, ...otras];
  const largo = Math.max(locales.length, nacion.length, otras.length);
  return Array.from({ length: largo }, (_, i) => [locales[i], otras[i], nacion[i]])
    .flat()
    .filter((f): f is F => !!f);
}

/**
 * Reparte los lugares entre las cuestiones, una vuelta por vez, para que ninguna
 * se quede sin fallos porque otra tiene muchos. `cuestiones[i]` son los hallados
 * para la cuestión i; devuelve cada fallo una vez, con las cuestiones para las
 * que apareció. Los que ya estaban (`previos`) ocupan lugar y no se repiten.
 */
export function repartirPorCuestion<F extends FalloHallado>(
  previos: string[],
  cuestiones: F[][],
  lugares: Lugares = LUGARES_DE_FALLOS,
): { fallo: F; para: number[] }[] {
  const listas = cuestiones.map((filas) => enOrden(filas, lugares));
  const usados = new Set(previos);
  const elegidos: F[] = [];
  for (let vuelta = 0; vuelta < lugares.porCuestion; vuelta++) {
    for (const lista of listas) {
      if (usados.size >= lugares.total) break;
      const f = lista.find((x) => !usados.has(x.fallo_id));
      if (!f) continue;
      usados.add(f.fallo_id);
      elegidos.push(f);
    }
  }
  return elegidos.map((fallo) => ({
    fallo,
    para: cuestiones.flatMap((filas, i) => (filas.some((f) => f.fallo_id === fallo.fallo_id) ? [i] : [])),
  }));
}

/** De cuántos fallos se elige: la IA más barata mira el resumen y el final de cada uno. */
export const LUGARES_PARA_REVISAR: Lugares = { total: 96, porCuestion: 12, locales: 5, nacion: 2, minimo: 0.6, alternados: true };

/**
 * De esos, los que se guardan para los que no tienen las palabras buscadas pero
 * comparten una voz con un reclamo. Son pocos: la voz suele ser sugerida.
 */
export const LUGARES_POR_VOZ: Lugares = { total: 18, porCuestion: 6, locales: 3, nacion: 1, minimo: 0, alternados: true };

/** Los que sirven para una cuestión, del más útil al menos útil. */
export type Seleccion = { a_favor: string[]; en_contra: string[] };

const POR_LADO = 4;

/**
 * Pasa los números que devolvió la IA a ids. Lo que no está en la lista, no es
 * una cuestión o ella misma marcó como que apenas nombra el tema, se descarta.
 */
export function seleccionValida(x: unknown, ids: string[], cuestiones: number): Seleccion[] {
  const salida: Seleccion[] = Array.from({ length: cuestiones }, () => ({ a_favor: [], en_contra: [] }));
  const deLaLista = (n: unknown) =>
    Array.isArray(n) ? [...new Set(n.flatMap((x) => (x?.decide_el_punto === true ? (ids[Number(x.fallo) - 1] ?? []) : [])))].slice(0, POR_LADO) : [];
  for (const c of Array.isArray(x) ? x : []) {
    const destino = salida[Number(c?.cuestion) - 1];
    if (!destino) continue;
    destino.a_favor = deLaLista(c.a_favor);
    destino.en_contra = deLaLista(c.en_contra);
  }
  return salida;
}

/** Junta lo elegido en varias listas: uno de cada una por vez, empezando por la primera. */
export function juntarSelecciones(listas: Seleccion[][], cuestiones: number): Seleccion[] {
  const alternar = (xs: string[][]) => Array.from({ length: Math.max(0, ...xs.map((x) => x.length)) }, (_, i) => xs.flatMap((x) => x[i] ?? [])).flat();
  return Array.from({ length: cuestiones }, (_, i) => ({ a_favor: alternar(listas.map((l) => l[i].a_favor)), en_contra: alternar(listas.map((l) => l[i].en_contra)) }));
}

/**
 * Reparte los lugares entre los que eligió la IA: el mejor a favor de cada
 * cuestión, después el que más complica en cada una, y así. No completa con
 * otros: un fallo que no sirve ocupa lectura y no aporta.
 */
export function repartirSeleccion<F extends FalloHallado>(previos: string[], fallos: F[], seleccion: Seleccion[], total = LUGARES_DE_FALLOS.total): { fallo: F; para: number[] }[] {
  const de = new Map(fallos.map((f) => [f.fallo_id, f]));
  const usados = new Set(previos);
  const elegidos: F[] = [];
  const vueltas = Math.max(0, ...seleccion.flatMap((s) => [s.a_favor.length, s.en_contra.length]));
  for (let i = 0; i < vueltas; i++) {
    for (const lado of ['a_favor', 'en_contra'] as const) {
      for (const s of seleccion) {
        const f = de.get(s[lado][i]);
        if (!f || usados.has(f.fallo_id) || usados.size >= total) continue;
        usados.add(f.fallo_id);
        elegidos.push(f);
      }
    }
  }
  return elegidos.map((fallo) => ({
    fallo,
    para: seleccion.flatMap((s, i) => (s.a_favor.includes(fallo.fallo_id) || s.en_contra.includes(fallo.fallo_id) ? [i] : [])),
  }));
}

export type FalloDeReclamo = { ref: string; id: string; reclamos: string[]; lado: 'a_favor' | 'en_contra' };

/** Los que la primera lectura marcó para ese lado de ese reclamo y nadie eligió. */
export function sinElegir(reclamo: string, lado: FalloDeReclamo['lado'], leidos: FalloDeReclamo[], elegidos: Set<string>): string[] {
  return leidos.filter((f) => f.reclamos.includes(reclamo) && f.lado === lado && !elegidos.has(f.id)).map((f) => f.ref);
}

/** La página que trata el tema: la que tiene más de las expresiones. Null si ninguna las nombra. */
export function paginaDelTema<P extends { texto: string | null }>(paginas: P[], expresiones: string[]): P | null {
  const patrones = expresiones.flatMap((e) => patron(e) ?? []);
  let mejor: { p: P; nota: number } | null = null;
  for (const p of paginas) {
    const t = sinTildes(p.texto ?? '');
    const veces = patrones.map((r) => [...t.matchAll(r)].length);
    const nota = veces.filter(Boolean).length * 10 + Math.min(9, veces.reduce((a, b) => a + b, 0));
    if (nota > (mejor?.nota ?? 0)) mejor = { p, nota };
  }
  return mejor?.p ?? null;
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Las raíces de las palabras que dicen de qué es un reclamo o un tema: «Compensación económica» → compens, economi. */
const raices = (t: string) => [...new Set((sinTildes(t).match(/[a-zñ]{6,}/g) ?? []).map((x) => x.slice(0, 7)))];

/**
 * Los de la provincia cuyo tema, anotado en la Biblioteca, es el del reclamo: se
 * leen siempre, aunque la primera lectura los pase por alto. Primero los que más
 * coinciden y los del tribunal más alto; `fallos` viene por orden de puntaje.
 */
export function delTemaDelReclamo(reclamo: string, fallos: { fallo_id: string; tribunal: string | null; tema: string }[], maximo = 3): string[] {
  const suyas = raices(reclamo);
  if (!suyas.length) return [];
  const supremo = (t: string | null) => Number(/^(Superior Tribunal|Suprema Corte|Tribunal Superior)/.test(t ?? ''));
  return fallos
    .map((f) => ({ f, cuantas: suyas.filter((x) => raices(f.tema).includes(x)).length }))
    .filter((x) => x.cuantas > 0 && x.cuantas * 2 >= suyas.length)
    .sort((a, b) => b.cuantas - a.cuantas || supremo(b.f.tribunal) - supremo(a.f.tribunal))
    .slice(0, maximo)
    .map((x) => x.f.fallo_id);
}

const paraRegex = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** «contrato a plazo fijo» encuentra también «contratos a plazo fijo» y con un salto de línea en el medio. */
function patron(expresion: string): RegExp | null {
  const partes = sinTildes(expresion).match(/[a-z0-9ñ]+/g);
  if (!partes) return null;
  return new RegExp(partes.map((p) => (p.length > 5 ? `${paraRegex(p.slice(0, -2))}[a-z]*` : `${paraRegex(p)}(?:e?s)?`)).join('[^a-z0-9]+'), 'g');
}

/**
 * El tramo de la página que trata el tema: el que junta más de las expresiones.
 * Si no aparece ninguna, el comienzo. «…» marca que está cortado.
 */
export function extractoDe(texto: string | null | undefined, expresiones: string[], largo: number): string {
  // Compuesto, cada letra con tilde ocupa un lugar y sacarla no corre los demás.
  const t = (texto ?? '').normalize('NFC');
  if (t.length <= largo) return t.trim();
  const plano = [...t].length === t.length ? Array.from(t, (c) => sinTildes(c)[0] ?? ' ').join('') : t.toLowerCase();
  const lugares = expresiones.flatMap((e, i) => {
    const p = patron(e);
    return p ? [...plano.matchAll(p)].map((m) => ({ i, en: m.index, fin: m.index + m[0].length })) : [];
  });
  let desde = 0;
  let mejor = -1;
  for (const a of lugares) {
    const dentro = lugares.filter((b) => b.en >= a.en && b.fin <= a.en + largo * 0.6);
    const puntos = new Set(dentro.map((b) => b.i)).size * 10 + Math.min(dentro.length, 9);
    if (puntos > mejor) {
      mejor = puntos;
      desde = a.en - largo * 0.3;
    }
  }
  desde = Math.round(Math.max(0, Math.min(desde, t.length - largo)));
  let hasta = desde + largo;
  // Sin cortar palabras.
  if (desde > 0) desde = t.indexOf(' ', desde) + 1 || desde;
  if (hasta < t.length) hasta = Math.max(t.lastIndexOf(' ', hasta), desde + 1);
  return `${desde > 0 ? '…' : ''}${t.slice(desde, hasta).trim()}${hasta < t.length ? '…' : ''}`;
}

export type ParteDeFallo = { pagina: number; texto: string };

/** Palabras que están en cualquier fallo o que hablan de este caso: no dicen en qué parte está lo citado. */
const SIN_PESO = new Set('tribunal camara corte suprema provincia jurisdiccion fallo orienta obliga cliente empresa actor demanda demandada cuando porque aunque tambien donde sobre desde hasta entre'.split(' '));

/**
 * Las partes del fallo donde puede estar lo que se dijo de él: las que juntan
 * más de sus palabras, contando más las que aparecen en pocas partes, y la
 * última, que es donde se resuelve. En el orden del fallo.
 */
export function partesDelPasaje(partes: ParteDeFallo[], dicho: string, cuantas = 3): ParteDeFallo[] {
  if (partes.length <= cuantas) return partes;
  const raices = (t: string) => new Set((sinTildes(t).match(/[a-z0-9ñ]+/g) ?? []).filter((x) => (x.length > 4 || /^\d{2,}$/.test(x)) && !SIN_PESO.has(x)).map((x) => x.slice(0, 7)));
  const buscadas = [...raices(dicho)];
  const deCada = partes.map((p) => raices(p.texto));
  const peso = new Map(buscadas.map((b) => [b, Math.log(1 + partes.length / (1 + deCada.filter((d) => d.has(b)).length))]));
  const nota = deCada.map((d) => buscadas.reduce((n, b) => n + (d.has(b) ? peso.get(b)! : 0), 0));
  const ultima = partes.length - 1;
  const mejores = partes.map((_, i) => i).filter((i) => i !== ultima).sort((a, b) => nota[b] - nota[a] || a - b).slice(0, cuantas - 1);
  return [...mejores, ultima].sort((a, b) => a - b).map((i) => partes[i]);
}
