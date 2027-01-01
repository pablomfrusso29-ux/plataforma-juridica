// Los fallos a favor que eligió el análisis tienen que llegar al escrito: quien
// redacta los recibe numerados, con los de la provincia primero, y «Antes de
// firmar» nombra los que quedaron afuera sin explicación.

export type FalloElegido = { clase: string; posicion: string; titulo: string; cita?: string | null; por_que: string; pasaje?: string | null; decision?: string | null; fuente_id?: string | null };

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** De qué reclamo trata, en familia. Una «compensación por el uso» es la renta de la vivienda. */
const TEMAS: [string, RegExp][] = [
  ['alimentos', /\baliment|\bcuota\b|litis ?expensas/],
  ['compensacion', /\bcompensacion(es)?\b(?! por el uso)/],
  ['vivienda', /\bviviendas?\b|\binmueble\b|\bcanon\b|\bdesalojo\b|hogar conyugal|\b(atribu\w+|uso) (de|a) (la|su) casa\b|\bcasa del\b|compensacion por el uso/],
  ['reembolso', /\breembols|\breintegr/],
  ['cuidado', /\bcuidado personal\b|regimen de (comunicacion|visitas)/],
];
const temasDe = (t: string) => TEMAS.flatMap(([tema, r]) => (r.test(llano(t)) ? [tema] : []));

/** Si sirve a los reclamos de este escrito. Con un solo reclamo, o si no se sabe de qué trata, sirve. */
function esDeEsteEscrito(f: FalloElegido, reclamos: string[] | null): boolean {
  const van = reclamos?.length ? [...new Set(reclamos.flatMap(temasDe))] : [];
  if (!van.length) return true;
  // La explicación dice para qué se eligió. El título, qué se discutía: a veces otra cosa.
  const suyos = temasDe(f.por_que);
  const temas = suyos.length ? suyos : temasDe(f.titulo);
  return !temas.length || temas.some((x) => van.includes(x));
}

/** «fallo de Córdoba: orienta» o, por su identificador, de otra provincia. */
const PROVINCIA: Record<string, RegExp> = { tdf: /^(juris|tdf)-/, mendoza: /^mza-/, cordoba: /^cba-/, pba: /^(pba|scba)-/, caba: /^caba-/ };
export const esDeLaProvincia = (f: FalloElegido, jurisdiccion: string) => !!PROVINCIA[jurisdiccion]?.test(f.fuente_id ?? '');

export const fallosAFavor = <F extends FalloElegido>(fuentes: F[], reclamos: string[] | null): F[] =>
  fuentes.filter((f) => f.clase === 'Fallos' && f.posicion === 'a_favor' && f.decision !== 'descartada' && !!f.pasaje?.trim() && esDeEsteEscrito(f, reclamos));

/** `marca`: el número con que se cita, por ejemplo [[F3]]. */
export function bloqueDeFallos<F extends FalloElegido>(fuentes: F[], reclamos: string[] | null, jurisdiccion: string, marca: (f: F) => string): string {
  const van = fallosAFavor(fuentes, reclamos);
  if (!van.length) return '';
  const propios = van.filter((f) => esDeLaProvincia(f, jurisdiccion));
  const otros = van.filter((f) => !propios.includes(f));
  const renglon = (titulo: string, xs: F[]) => xs.length > 0 && `${titulo}:\n${xs.map((f) => `- ${marca(f)} ${f.titulo}: ${f.por_que}`).join('\n')}`;
  return `<fallos_a_favor>
El análisis eligió estos fallos para este escrito. Usalos todos, cada uno en el punto que sostiene y con su marca:
${[renglon('De la provincia, van primero en su punto', propios), renglon('De otros tribunales', otros)].filter(Boolean).join('\n')}
- Decí qué resolvió cada uno y por qué sirve acá, con el hecho que se parece. Alcanza con una o dos oraciones. Si dos dicen lo mismo, citalos juntos.
- Si el caso era distinto (matrimonio en lugar de convivencia, otra provincia, otra parte), decilo en pocas palabras y explicá por qué el criterio sirve igual. No atribuyas al fallo nada que no esté en su pasaje o en lo que se explica de él.
- Dejá uno afuera solo si no toca ningún punto de este escrito, o si citarlo perjudica al cliente más de lo que lo ayuda. En ese caso nombralo en faltantes con sus partes y el motivo, en un solo punto para todos.
</fallos_a_favor>`;
}

/** «S. M. S. c/ V. J. O. s/ Compensación» → las partes, como se las nombra en un texto. */
const partesDe = (titulo: string) => titulo.split(/\s+s\/|\s+p\/|\s+[-–—]\s+/i)[0].trim();
const junto = (t: string) => llano(t).replace(/[^a-z0-9ñ]+/g, '');

/** Los que no se citan en el texto ni se explican en los avisos. */
export function fallosSinUsar<F extends FalloElegido & { id: string }>(fuentes: F[], reclamos: string[] | null, citados: string[], texto: string, avisos: string[]): F[] {
  const dicho = junto([texto, ...avisos].join(' '));
  return fallosAFavor(fuentes, reclamos).filter((f) => {
    const partes = junto(partesDe(f.titulo));
    return !citados.includes(f.id) && !(partes.length > 3 && dicho.includes(partes));
  });
}

/** Qué resolvió y en qué se diferencia: el resto está en la ficha del fallo. */
const loPrimero = (t: string) => t.trim().split(/(?<=[a-záéíóúñ0-9)»]{2}\.)\s+(?=[A-ZÁÉÍÓÚ])/).slice(0, 2).join(' ').replace(/\.?$/, '.');

export function avisoDeFallosSinUsar(fallos: FalloElegido[]): string[] {
  if (!fallos.length) return [];
  const uno = fallos.length === 1;
  return [`${uno ? 'Quedó afuera un fallo a favor' : `Quedaron afuera ${fallos.length} fallos a favor`} que encontró el análisis. ${fallos.map((f) => `«${partesDe(f.titulo)}»: ${loPrimero(f.por_que)}`).join(' ')} Pedí que ${uno ? 'lo sume' : 'los sume'} en la charla del escrito, o ${uno ? 'dejalo' : 'dejalos'} afuera si no te ${uno ? 'conviene' : 'convienen'}.`];
}
