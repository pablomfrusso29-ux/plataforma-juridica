// Las citas de un escrito, como las escribe un abogado: la norma va entera la
// primera vez y después abreviada («LCT, art. 245»), y las seguidas se juntan
// en un solo paréntesis. El servidor las pone siempre completas.
import { comillasRectas } from './comillas';
import type { FuenteProblema } from './tipos';

type Fuente = Pick<FuenteProblema, 'id' | 'clase' | 'cita' | 'titulo' | 'pagina'>;
/** Un fallo puede ir con otra página que la del pasaje («pp. 3 y 9»), o sin ninguna. */
type ConPagina = Omit<Fuente, 'pagina'> & { pagina: number | string | null };
type Articulo = { corta: string; entera: string; numero: string };

const PAGINAS = String.raw`(?:, pp?\. (\d+(?: y \d+)?))?`;
const enPagina = (p: ConPagina['pagina']) => (p ? `, ${String(p).includes(' y ') ? 'pp' : 'p'}. ${p}` : '');

const NUMERO = String.raw`\d+(?:\.\d+)*(?: (?:bis|ter|qu[aá]ter|quinquies|sexies))?`;
const FIN = new RegExp(`^(.*), art\\. (${NUMERO})(?: — .*)?$`);
const ES_NORMA = /^(Ley|Convenio colectivo|Decreto|Resolución|Constitución|Código|Disposición|Acordada|Ordenanza)/;
/** Las que tienen una sigla que usa todo el mundo. */
const SIGLAS: Record<string, { corta: string; entera: string }> = {
  'Ley 20.744': { corta: 'LCT', entera: 'Ley 20.744 de Contrato de Trabajo, LCT' },
  'Código Civil y Comercial de la Nación (Ley 26.994)': { corta: 'CCyC', entera: 'Código Civil y Comercial de la Nación, CCyC' },
  'Código Procesal Civil y Comercial de la Nación': { corta: 'CPCCN', entera: 'Código Procesal Civil y Comercial de la Nación, CPCCN' },
};
/** El Código comentado se cita seguido: después de la primera vez va abreviado. */
const COMENTADO = /^(Código Civil y Comercial de la Nación comentado \(Infojus\)), comentario al (art\. .+)$/;
/** El comentario leído lleva a quien lo firma: «Ana Pérez, comentario al art. 525, en Herrera…». */
const FIRMADO = /^(.+, comentario (?:al|a los) arts?\. .+?), (en Herrera, Caramelo y Picasso \(dirs\.\), .+)$/;

/** «Nacional, Ley 20.744 — Contrato de Trabajo (t.o. 1976), art. 245 — Indemnización…» → LCT, 245. Null si no es un artículo. */
function articuloDe(f: ConPagina): Articulo | null {
  const m = FIN.exec((f.cita || f.titulo).trim());
  if (!m) return null;
  let norma = m[1];
  const coma = norma.indexOf(', ');
  if (!ES_NORMA.test(norma) && coma > 0 && ES_NORMA.test(norma.slice(coma + 2))) norma = norma.slice(coma + 2);
  if (!ES_NORMA.test(norma)) return null;
  const [nombre, ...resto] = norma.split(' — ');
  const de = resto.join(', ').replace(/\s*\([^()]*\)/g, '').trim();
  const numero = m[2];
  if (SIGLAS[nombre]) return { ...SIGLAS[nombre], numero };
  if (!/^(Ley|Convenio colectivo|Decreto|Resolución)/.test(nombre)) return { corta: nombre, entera: nombre, numero };
  return { corta: nombre.replace(/^Ley provincial N\.º /, 'Ley '), entera: de ? `${nombre}, ${de}` : nombre, numero };
}

const larga = (f: ConPagina) => `(${(f.cita || f.titulo).trim()}${enPagina(f.pagina)})`;

/** La cita de un fallo o de doctrina sin el punto que queda suelto, y la que va cuando ya se citó «obra». */
function falloDe(f: ConPagina): { entera: string; repetida: string; obra?: string } {
  const base = (f.cita || f.titulo).trim().replace(/\.$/, '');
  const pagina = enPagina(f.pagina);
  const comentado = COMENTADO.exec(base);
  if (comentado) return { entera: `(${base}${pagina})`, repetida: `(CCyC comentado, ${comentado[2]}${pagina})`, obra: `(${comentado[1]}` };
  const firmado = FIRMADO.exec(base);
  if (firmado) return { entera: `(${base}${pagina})`, repetida: `(${firmado[1]}, en CCyC comentado${pagina})`, obra: firmado[2] };
  const caratula = /[«"](.+)[»"]/.exec(base)?.[1];
  if (!caratula) return { entera: `(${base}${pagina})`, repetida: `(${base}${pagina})` };
  const corta = caratula.length > 60 ? `${caratula.slice(0, 60).replace(/\s\S*$/, '')}…` : caratula;
  return { entera: `(${base}${pagina})`, repetida: `("${corta}", ya citado${pagina})`, obra: `(${base}` };
}

const literal = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const enLista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0]);

/** Todas las formas en que un escrito puede traer la cita entera de una fuente, con comillas angulares o rectas. */
function formasDe(f: ConPagina): string[] {
  const { entera, repetida } = falloDe(f);
  return [...new Set([larga(f), ...(articuloDe(f) ? [] : [entera, repetida, repetida.replace(/"(.+)"/, '«$1»')])].flatMap((t) => [t, comillasRectas(t)]))];
}

/** Las mismas formas, como patrón. Las de un fallo valen con cualquier página. */
function patronesDe(f: Fuente): string[] {
  if (f.clase !== 'Fallos') return formasDe(f).map(literal);
  return formasDe({ ...f, pagina: null }).map((t) => `${literal(t.slice(0, -1))}${PAGINAS.replace('(\\d', '(?:\\d')}\\)`);
}

/** El fallo, una vez por cada página con que lo cita el texto. */
function conSusPaginas(texto: string, f: Fuente): ConPagina[] {
  if (f.clase !== 'Fallos') return [f];
  const citas = texto.matchAll(new RegExp(`${literal(larga({ ...f, pagina: null }).slice(0, -1))}${PAGINAS}\\)`, 'g'));
  return [...new Set([...citas].map((m) => m[1] ?? null))].map((pagina) => ({ ...f, pagina }));
}

/** Lo que tiene sigla va entero una vez. Alcanza también a lo que sumó la charla con una fuente que la app todavía no cargó. */
function unaSolaForma(texto: string, yaNombradas = ''): string {
  return Object.entries(SIGLAS).reduce((t, [nombre, { corta, entera }]) => {
    let dicha = yaNombradas.includes(`${entera}, art`);
    return t.replace(new RegExp(`(\\(|; )(?:${literal(nombre)}|${literal(entera)})(?=, arts?\\. \\d)`, 'g'), (_m, antes: string) => {
      const forma = dicha ? corta : entera;
      dicha = true;
      return antes + forma;
    });
  }, texto);
}

/** Para el Word y el PDF: la forma entera va en la primera cita, aunque un cambio haya quedado antes. */
export function citasEnOrden(original: string): string {
  const texto = puntuarListas(original);
  return Object.values(SIGLAS).reduce((t, { corta, entera }) => {
    if (!t.includes(`${entera}, art`)) return t;
    let dicha = false;
    return t.replace(new RegExp(`(\\(|; )(?:${literal(entera)}|${literal(corta)})(?=, arts?\\. \\d)`, 'g'), (_m, antes: string) => {
      const forma = dicha ? corta : entera;
      dicha = true;
      return antes + forma;
    });
  }, texto);
}

const INCISO = /^([a-zñ])\) /;

/** La lista de incisos termina en punto y los del medio en punto y coma, aunque se haya sumado o sacado uno. */
export function puntuarListas(texto: string): string {
  const renglones = texto.split('\n');
  const conTexto = renglones.flatMap((r, i) => (r.trim() ? [i] : []));
  conTexto.forEach((i, n) => {
    if (!INCISO.test(renglones[i])) return;
    const sigue = (k: number) => INCISO.test(renglones[conTexto[k]] ?? '') && !renglones[conTexto[k]].startsWith('a) ');
    // Los del medio se tocan solo si el resto de la lista usa punto y coma.
    if (!sigue(n + 1)) renglones[i] = renglones[i].replace(/;\s*$/, '.');
    else if (sigue(n) && /;\s*$/.test(renglones[conTexto[n - 1]])) renglones[i] = renglones[i].replace(/\.\s*$/, ';');
  });
  return renglones.join('\n');
}

/** Las citas de un cambio de la charla, como van en ese escrito. Da lo mismo antes de aceptarlo que después. */
export function acortarEnElEscrito(cambio: { antes: string; texto: string }, citadas: Fuente[], escrito: string): string {
  const solo = acortarCitas(cambio.texto, citadas);
  const suyos = new Set([comillasRectas(cambio.antes), ...solo.split('\n')]);
  return unaSolaForma(solo, escrito.split('\n').filter((l) => !suyos.has(l)).join('\n'));
}

/** Acorta las citas que puso el servidor y deja las comillas rectas. Pasarla dos veces no cambia nada. */
export function acortarCitas(original: string, conAngulares: Fuente[]): string {
  const texto = comillasRectas(original);
  const citadas = conAngulares.map((f) => ({ ...f, cita: comillasRectas(f.cita ?? ''), titulo: comillasRectas(f.titulo) })).flatMap((f) => conSusPaginas(texto, f));
  const todas = citadas.map((f) => ({ texto: larga(f), articulo: articuloDe(f), fallo: falloDe(f) })).sort((a, b) => b.texto.length - a.texto.length);
  if (todas.length === 0) return unaSolaForma(texto);
  const una = todas.map((c) => literal(c.texto)).join('|');
  const suelta = new RegExp(una, 'g');
  const nombradas = new Set<string>();
  const corto = texto.replace(new RegExp(`(?:${una})(?:[ ,;]*(?:${una}))*`, 'g'), (tramo: string, lugar: number) => {
    const partes = (tramo.match(suelta) ?? []).map((t) => todas.find((c) => c.texto === t)!);
    const salida: string[] = [];
    let normas: { a: Articulo; numeros: string[] }[] = [];
    const cerrar = () => {
      if (normas.length === 0) return;
      const dichas = normas.map(({ a, numeros }) => {
        const primera = !nombradas.has(a.corta) && !texto.slice(0, lugar).includes(`(${a.entera}, art`);
        nombradas.add(a.corta);
        return `${primera ? a.entera : a.corta}, art${numeros.length > 1 ? 's' : ''}. ${enLista([...numeros].sort((x, y) => parseFloat(x) - parseFloat(y)))}`;
      });
      salida.push(`(${dichas.join('; ')})`);
      normas = [];
    };
    for (const p of partes) {
      if (p.articulo) {
        const a = p.articulo;
        const ya = normas.find((n) => n.a.corta === a.corta);
        if (!ya) normas.push({ a, numeros: [a.numero] });
        else if (!ya.numeros.includes(a.numero)) ya.numeros.push(a.numero);
        continue;
      }
      cerrar();
      const clave = p.fallo.obra ?? p.fallo.entera;
      const repetido = nombradas.has(clave) || texto.slice(0, lugar).includes(clave);
      nombradas.add(clave);
      salida.push(repetido ? p.fallo.repetida : p.fallo.entera);
    }
    cerrar();
    return salida.join(' ');
  });
  return unaSolaForma(corto);
}

/** Las formas en que puede estar escrita la cita de cada fuente, para poder tocarla. */
export function buscadorDeCitas<F extends Fuente>(citadas: F[]): { patron: RegExp; fuenteDe: (t: string) => F | undefined } {
  // Lo presentado antes puede tener las angulares.
  const enteras = citadas.flatMap((f) => patronesDe(f).map((patron) => ({ patron, entero: new RegExp(`^${patron}$`), f })));
  const articulos = citadas.flatMap((f) => {
    const a = articuloDe(f);
    return a ? [{ a, f }] : [];
  });
  const alternativas = [...new Set(enteras.map((x) => x.patron))].sort((a, b) => b.length - a.length);
  const patron = new RegExp([...alternativas, String.raw`\([^()\n]*\barts?\. \d[^()\n]*\)`].join('|'), 'g');
  const fuenteDe = (t: string) => {
    const exacta = enteras.find((x) => x.entero.test(t))?.f;
    if (exacta) return exacta;
    const m = new RegExp(`^\\((.+?), arts?\\. (${NUMERO})`).exec(t);
    return m ? articulos.find(({ a }) => (a.corta === m[1] || a.entera === m[1]) && a.numero === m[2])?.f : undefined;
  };
  return { patron, fuenteDe };
}

/** Las fuentes que el escrito cita, sin contar lo que dice la lista guardada. */
export function citadasEnElTexto<F extends Fuente>(texto: string, fuentes: F[]): F[] {
  return fuentes.filter((f) => patronesDe(f).some((t) => new RegExp(t).test(texto)));
}

/** El texto sin las citas de esas fuentes. La frase queda igual. */
export function sinCitasDe(texto: string, fuentes: Fuente[]): string {
  const formas = [...new Set(fuentes.flatMap(patronesDe))].sort((a, b) => b.length - a.length);
  return formas.length ? texto.replace(new RegExp(`[ \\t]*(?:${formas.join('|')})`, 'g'), '') : texto;
}
