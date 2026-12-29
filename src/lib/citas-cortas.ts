// Las citas de un escrito, como las escribe un abogado: la norma va entera la
// primera vez y después abreviada («LCT, art. 245»), y las seguidas se juntan
// en un solo paréntesis. El servidor las pone siempre completas.
import type { FuenteProblema } from './tipos';

type Fuente = Pick<FuenteProblema, 'id' | 'clase' | 'cita' | 'titulo' | 'pagina'>;
type Articulo = { corta: string; entera: string; numero: string };

const NUMERO = String.raw`\d+(?:\.\d+)*(?: (?:bis|ter|qu[aá]ter|quinquies|sexies))?`;
const FIN = new RegExp(`^(.*), art\\. (${NUMERO})(?: — .*)?$`);
const ES_NORMA = /^(Ley|Convenio colectivo|Decreto|Resolución|Constitución|Código|Disposición|Acordada|Ordenanza)/;
/** Las que tienen una sigla que usa todo el mundo. */
const SIGLAS: Record<string, { corta: string; entera: string }> = {
  'Ley 20.744': { corta: 'LCT', entera: 'Ley 20.744 de Contrato de Trabajo, LCT' },
};

/** «Nacional, Ley 20.744 — Contrato de Trabajo (t.o. 1976), art. 245 — Indemnización…» → LCT, 245. Null si no es un artículo. */
function articuloDe(f: Fuente): Articulo | null {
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

const larga = (f: Fuente) => {
  const base = (f.cita || f.titulo).trim();
  return `(${f.pagina ? `${base}, p. ${f.pagina}` : base})`;
};

/** La cita de un fallo sin el punto que queda suelto, y la que va cuando ya se lo citó. */
function falloDe(f: Fuente): { entera: string; repetida: string } {
  const base = (f.cita || f.titulo).trim().replace(/\.$/, '');
  const pagina = f.pagina ? `, p. ${f.pagina}` : '';
  const caratula = /«(.+)»/.exec(base)?.[1];
  if (!caratula) return { entera: `(${base}${pagina})`, repetida: `(${base}${pagina})` };
  const corta = caratula.length > 60 ? `${caratula.slice(0, 60).replace(/\s\S*$/, '')}…` : caratula;
  return { entera: `(${base}${pagina})`, repetida: `(«${corta}», ya citado${pagina})` };
}

const literal = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const enLista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0]);

/** Acorta las citas que puso el servidor. Lo que escribió el abogado no se toca, y pasarla dos veces no cambia nada. */
export function acortarCitas(texto: string, citadas: Fuente[]): string {
  const todas = citadas.map((f) => ({ texto: larga(f), articulo: articuloDe(f), fallo: falloDe(f) })).sort((a, b) => b.texto.length - a.texto.length);
  if (todas.length === 0) return texto;
  const una = todas.map((c) => literal(c.texto)).join('|');
  const suelta = new RegExp(una, 'g');
  const nombradas = new Set<string>();
  return texto.replace(new RegExp(`(?:${una})(?:[ ,;]*(?:${una}))*`, 'g'), (tramo: string, lugar: number) => {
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
      const repetido = nombradas.has(p.fallo.entera) || texto.slice(0, lugar).includes(p.fallo.entera);
      nombradas.add(p.fallo.entera);
      salida.push(repetido ? p.fallo.repetida : p.fallo.entera);
    }
    cerrar();
    return salida.join(' ');
  });
}

/** Las formas en que puede estar escrita la cita de cada fuente, para poder tocarla. */
export function buscadorDeCitas<F extends Fuente>(citadas: F[]): { patron: RegExp; fuenteDe: (t: string) => F | undefined } {
  const enteras = citadas.flatMap((f) => {
    const { entera, repetida } = falloDe(f);
    return [larga(f), ...(articuloDe(f) ? [] : [entera, repetida])].map((texto) => ({ texto, f }));
  });
  const articulos = citadas.flatMap((f) => {
    const a = articuloDe(f);
    return a ? [{ a, f }] : [];
  });
  const alternativas = [...new Set(enteras.map((x) => x.texto))].sort((a, b) => b.length - a.length).map(literal);
  const patron = new RegExp([...alternativas, String.raw`\([^()\n]*\barts?\. \d[^()\n]*\)`].join('|'), 'g');
  const fuenteDe = (t: string) => {
    const exacta = enteras.find((x) => x.texto === t)?.f;
    if (exacta) return exacta;
    const m = new RegExp(`^\\((.+?), arts?\\. (${NUMERO})`).exec(t);
    return m ? articulos.find(({ a }) => (a.corta === m[1] || a.entera === m[1]) && a.numero === m[2])?.f : undefined;
  };
  return { patron, fuenteDe };
}
