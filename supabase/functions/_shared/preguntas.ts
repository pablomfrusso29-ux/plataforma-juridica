/**
 * Las preguntas de «Falta saber», igual en la app y en el servidor: cómo se
 * separan y cuáles son las que pueden cambiar la decisión.
 */

export type ClaseGuardada = {
  pregunta: string;
  quien: 'cliente' | 'papel' | 'abogado';
  clave: boolean;
  /** Qué cambia según la respuesta, en las decisivas. Null: el análisis la miró y no lo es. Falta en los análisis anteriores. */
  decide?: string | null;
};

/** Cuántas se muestran primero. */
export const MAXIMO_DECISIVAS = 2;

export const igualarPregunta = (t: string) => t.replace(/\s+/g, ' ').trim();

/** «1) … 2) … 3) …» en un solo renglón: cada número, si siguen el orden, abre el suyo. */
function enRenglones(texto: string): string {
  if (!/^\s*1[.)]\s/.test(texto)) return texto;
  let sigue = 2;
  return texto.replace(/\s+(\d{1,2})([.)])\s+/g, (m, n: string, cierre: string) => (Number(n) === sigue ? `\n${sigue++}${cierre} ` : m));
}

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
    for (const [parte] of linea.matchAll(/¿[^?]*\??|[^¿]+/g)) {
      if (parte.startsWith('¿')) {
        items.push((intro + parte).trim());
        intro = '';
        continue;
      }
      // Restos sin letras (un paréntesis o un punto que cierra) van con lo anterior.
      if (!/[\p{L}\d]/u.test(parte) && items.length > 0 && !parte.includes('(')) {
        items[items.length - 1] += parte.trimEnd();
        continue;
      }
      const corte = Math.max(...['. ', '! ', '; '].map((x) => parte.lastIndexOf(x))) + 1;
      const cerrada = /[.!;]\s*$/.test(parte);
      const suelto = (cerrada ? parte : parte.slice(0, corte)).trim();
      if (suelto) items.push(suelto);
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

/** Las clases con las decisivas del último análisis; las de antes dejan de serlo. */
export function marcarDecisivas(clases: ClaseGuardada[], preguntas: string[], decisivas: { pregunta: string; decide: string }[]): ClaseGuardada[] {
  const van = decisivas
    .filter((d, i, xs) => d.decide.trim() && preguntas.includes(d.pregunta) && xs.findIndex((x) => x.pregunta === d.pregunta) === i)
    .slice(0, MAXIMO_DECISIVAS);
  const suyas = van.map((d): ClaseGuardada => ({ pregunta: d.pregunta, quien: claseDe(clases, d.pregunta)?.quien ?? 'cliente', clave: true, decide: d.decide.trim() }));
  const otras = clases.filter((c) => !suyas.some((s) => igualarPregunta(s.pregunta) === igualarPregunta(c.pregunta)));
  return [...suyas, ...otras.map((c) => ({ ...c, decide: null }))];
}
