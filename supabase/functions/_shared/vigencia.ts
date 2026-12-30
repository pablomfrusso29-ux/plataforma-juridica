// Desde cuándo rige el texto de un artículo de la Biblioteca. Sale de las notas
// que trae la fuente oficial. Sirve para no aplicarle a un hecho una redacción
// posterior: el texto anterior casi nunca está cargado.

type Cambio = { parte: string | null; verbo: string; norma: string; fecha: string; orden: string };

// «Artículo sustituido por art. 9º de la Ley Nº 27.802 B.O. 6/3/2026» o «(Inciso b) sustituido por…».
// Empieza en el artículo o en una parte suya: el cambio de un capítulo vecino no es de este artículo.
const CAMBIO =
  /(art[ií]culo|(?:[a-záéíóú]+ )?p[aá]rrafo|inciso(?: [\wº°]+\)?)?|apartado(?: [\wº°]+\)?)?|punto(?: [\wº°]+\)?)?)[^.\n]{0,60}?\b(sustituid|incorporad|modificad|derogad)[oa]s?\b[^\n]{0,60}?\b(ley|decreto|dnu|resoluci[oó]n|acordada)\b[^\d\n]{0,20}(\d[\d.]*(?:\/\d+)?)[^\n]{0,40}?B\.? ?O\.?:? ?(\d{1,2})\/(\d{1,2})\/(\d{4})/gi;

const mayuscula = (t: string) => t.charAt(0).toLocaleUpperCase('es') + t.slice(1).toLocaleLowerCase('es');

function cambiosEn(t: string | null | undefined): Cambio[] {
  return [...(t ?? '').matchAll(CAMBIO)].map(([, parte, verbo, tipo, numero, d, m, a]) => ({
    parte: /^art/i.test(parte) ? null : parte.trim().toLocaleLowerCase('es'),
    verbo: verbo.toLocaleLowerCase('es'),
    norma: `${tipo.toLocaleLowerCase('es') === 'dnu' ? 'DNU' : mayuscula(tipo)} ${numero.replace(/\.$/, '')}`,
    fecha: `${Number(d)}/${Number(m)}/${a}`,
    orden: `${a}${m.padStart(2, '0')}${d.padStart(2, '0')}`,
  }));
}

const ultimo = (xs: Cambio[]) => xs.reduce<Cambio | null>((u, x) => (!u || x.orden >= u.orden ? x : u), null);

/** Cuando el cambio no rige desde que se publicó: «a partir de los 180 días de su publicación». */
function entradaDiferida(nota: string | null | undefined): string {
  const cuando = /Vigencia: ([^\n.]{0,200})/i.exec(nota ?? '')?.[1].trim() ?? '';
  return /\d+\)? *d[ií]as|\bmes(es)?\b|\baños?\b/i.test(cuando) ? `Entró o entra a regir así: ${cuando}. Fijate si ya regía.` : '';
}

/** Una línea para la IA con el último cambio del artículo; vacía si la fuente no marca ninguno. */
export function notaDeVigencia(a: { vigente_segun?: string | null; texto_vigente?: string | null }): string {
  const todos = [...cambiosEn(a.vigente_segun), ...cambiosEn(a.texto_vigente)];
  const entero = ultimo(todos.filter((x) => !x.parte));
  const parte = ultimo(todos.filter((x) => x.parte));
  const lineas: string[] = [];
  if (entero) {
    lineas.push(
      entero.verbo === 'incorporad'
        ? `Este artículo existe desde la ${entero.norma} (B.O. ${entero.fecha}).`
        : `Este texto es el de la ${entero.norma} (B.O. ${entero.fecha}). Antes regía otro, que no está en la Biblioteca.`,
    );
  }
  if (entero && entradaDiferida(a.vigente_segun)) lineas.push(entradaDiferida(a.vigente_segun));
  if (parte && (!entero || parte.orden > entero.orden)) lineas.push(`Cambió en parte (${(parte.parte ?? '').replace(/\)$/, '')}) por la ${parte.norma} (B.O. ${parte.fecha}).`);
  if (!lineas.length && /marcado como modificado/i.test(a.vigente_segun ?? '')) lineas.push('Fue modificado, y la Biblioteca no tiene desde cuándo rige este texto.');
  return lineas.length ? `Vigencia: ${lineas.join(' ')}`.replace(/\bde la (Decreto|DNU)/g, 'del $1').replace(/\bla (Decreto|DNU)/g, 'el $1') : '';
}

/** La misma regla para quien analiza y para quien redacta. */
export const REGLA_DE_VIGENCIA =
  'Si una norma trae «Vigencia: », comparala con la fecha del hecho al que la aplicás (el despido, el acto, el contrato, el accidente), no con la de hoy ni la de la demanda; en las de procedimiento cuenta la fecha del acto procesal. Si el hecho es anterior a ese cambio, ese texto no lo regía: no lo transcribas, no digas qué exige como si hubiera estado vigente y no cuentes de memoria qué decía el anterior.';
