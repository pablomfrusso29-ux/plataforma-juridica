// Los fallos a favor que eligió el análisis tienen que llegar al escrito: quien
// redacta los recibe numerados, con los de la provincia primero, y «Antes de
// firmar» nombra los que quedaron afuera sin explicación.

export type FalloElegido = { clase: string; posicion: string; titulo: string; cita?: string | null; por_que: string; pasaje?: string | null; decision?: string | null; fuente_id?: string | null; resuelto?: Resuelto | null };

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
  const renglon = (titulo: string, xs: F[]) => xs.length > 0 && `${titulo}:\n${xs.map((f) => `- ${marca(f)} ${f.titulo}: ${f.por_que}${esDeHijoMayor(f) ? ' Aplica la regla del hijo mayor que estudia, hasta los 25 años (art. 663): si el del caso es menor, decilo así al citarlo.' : ''}`).join('\n')}`;
  return `<fallos_a_favor>
El análisis eligió estos fallos para este escrito. Usalos todos, cada uno en el punto que sostiene y con su marca:
${[renglon('De la provincia, van primero en su punto', propios), renglon('De otros tribunales', otros)].filter(Boolean).join('\n')}
- Decí qué resolvió cada uno y por qué sirve acá, con el hecho que se parece. Alcanza con una o dos oraciones. Si dos dicen lo mismo, citalos juntos.
- Si el caso era distinto (matrimonio en lugar de convivencia, otra provincia, otra parte), decilo en pocas palabras y explicá por qué el criterio sirve igual. Mirá en especial la edad de los hijos, la norma que se aplicó y el plazo que se dio. No escribas que el supuesto es análogo, similar o igual sin nombrar la diferencia: la otra parte va a leer el fallo. No atribuyas al fallo nada que no esté en su pasaje, en cómo terminó o en lo que se explica de él.
- La página de la cita tiene que traer lo que afirmás. La marca sola lleva la página del pasaje verificado: usala cuando decís lo que dice ese pasaje. Para contar qué resolvió, usá la marca con la página que figura en «Cómo terminó», por ejemplo [[F3 p. 9]]. Si lo que contás sale solo de la explicación, como los hechos de aquel caso, usá [[F3 sin página]].
- Dejá uno afuera solo si no toca ningún punto de este escrito, o si citarlo perjudica al cliente más de lo que lo ayuda. En ese caso nombralo en faltantes con sus partes y el motivo, en un solo punto para todos.
</fallos_a_favor>`;
}

/** «S. M. S. c/ V. J. O. s/ Compensación» → las partes, como se las nombra en un texto. */
const partesDe = (titulo: string) => titulo.split(/\s+s\/|\s+p\/|\s+[-–—]\s+/i)[0].trim();
const junto = (t: string) => llano(t).replace(/[^a-z0-9ñ]+/g, '');

/** El fallo aplica la regla del hijo mayor que estudia: no es el caso de un chico. */
const HIJO_MAYOR = /\bart[a-z]*\.? ?663\b|hasta (que cumplan? )?los (veinticinco|25) anos/;
const esDeHijoMayor = (f: FalloElegido) => HIJO_MAYOR.test(llano(`${f.pasaje ?? ''}\n${f.resuelto?.texto ?? ''}`).replace(/\s+/g, ' '));

/** El escrito habla de un niño y cita un fallo de hijos mayores sin decirlo en ese párrafo. */
export function avisoDeHijoMayor(citados: FalloElegido[], texto: string): string[] {
  if (!/\bnin[oa]s?\b/.test(llano(texto))) return [];
  const parrafos = texto.split('\n');
  return citados
    .filter((f) => esDeHijoMayor(f) && parrafos.some((p) => junto(p).includes(junto(f.cita || f.titulo)) && !/mayor(es)? de edad|\b(21|25) anos|veinti(un|cinco) anos|\b663\b/.test(llano(p))))
    .map((f) => `Confirmá: el fallo «${partesDe(f.titulo)}» aplica la regla del hijo mayor que estudia, hasta los 25 años (CCyC, art. 663), y el escrito no lo aclara. Decilo donde se cita, o sacalo.`);
}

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

// --- En qué página está lo que resolvió ------------------------------------------------

/** Así empieza lo que se decide. Sirve también para pedirle a la base solo esas páginas. */
export const EMPIEZA_LO_RESUELTO = String.raw`R ?E ?S ?U ?E ?L ?V ?[EO]|SENTENCIA ?:|F ?A ?L ?L ?[AO] ?:`;
const LARGO_RESUELTO = 900;
export type Resuelto = { pagina: number; texto: string };

/** `hojas`: las que traen esas palabras. Más atrás de las tres últimas puede ser la sentencia apelada, y no se toma. */
export function loResuelto(hojas: { pagina: number; texto: string }[], total: number): Resuelto | null {
  const hoja = [...hojas].sort((a, b) => b.pagina - a.pagina)[0];
  if (!hoja || hoja.pagina < total - 2) return null;
  const texto = hoja.texto.replace(/\u00AD/g, '').replace(/\s+/g, ' ').trim();
  const desde = [...texto.matchAll(new RegExp(EMPIEZA_LO_RESUELTO, 'g'))].pop()?.index;
  const dicho = desde === undefined ? '' : texto.slice(desde);
  return dicho.length < 60 ? null : { pagina: hoja.pagina, texto: dicho.length > LARGO_RESUELTO ? `${dicho.slice(0, LARGO_RESUELTO).replace(/\s\S*$/, '')}…` : dicho };
}

const CUENTA_QUE_RESOLVIO = /\b(confirm|revoc|rechaz|admiti|concedi|conden|reconoci|atribuy|fij)(o|aron|eron|ando|endo)\b|\bhizo lugar\b/;

/**
 * La página que va en la cita de un fallo. `pedida`: la que puso quien redacta,
 * 0 si pidió sin página, null si no dijo nada. Solo sale una que se haya leído.
 * `frase`: lo que viene antes de la cita.
 */
export function paginaDeLaCita(f: { pagina: number | null; resuelto?: Resuelto | null }, pedida: number | null, frase: string): string {
  const fin = f.resuelto?.pagina;
  if (pedida !== null) return pedida && (pedida === f.pagina || pedida === fin) ? `p. ${pedida}` : '';
  if (!f.pagina) return '';
  // Sin comillas y contando qué resolvió: el pasaje solo no lo muestra.
  const oracion = llano(frase.split(/(?<=[a-záéíóúñ0-9)»"]{2}\.)\s+(?=[A-ZÁÉÍÓÚ])|\n/).pop() ?? '');
  if (fin && fin !== f.pagina && !/["«]/.test(oracion.replace(/"[^"]* [cs]\/ [^"]*"/g, '')) && CUENTA_QUE_RESOLVIO.test(oracion)) return `pp. ${[f.pagina, fin].sort((a, b) => a - b).join(' y ')}`;
  return `p. ${f.pagina}`;
}
