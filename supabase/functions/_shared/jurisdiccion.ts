/**
 * La provincia de cada caso, para las funciones que usan IA. Los códigos son los
 * de `expedientes.jurisdiccion` (src/lib/portales/portales.ts). Para sumar una
 * provincia: su código acá, en la app y en los controles de la base.
 */

export const LUGARES: Record<string, string> = {
  tdf: 'Tierra del Fuego',
  nacion: 'Justicia nacional o federal',
  caba: 'Ciudad Autónoma de Buenos Aires',
  pba: 'Provincia de Buenos Aires',
  cordoba: 'Córdoba',
  mendoza: 'Mendoza',
};

/** Un código conocido, «otra», o «tdf» si no vino nada (la base sin la migración de la provincia del caso). */
export function codigoDeJurisdiccion(valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return 'tdf';
  return typeof valor === 'string' && Object.hasOwn(LUGARES, valor) ? valor : 'otra';
}

/** Lo que se le dice a la IA sobre la jurisdicción. Va en el mensaje, no en las instrucciones fijas. */
export function bloqueDeJurisdiccion(j: string): string {
  if (!Object.hasOwn(LUGARES, j)) {
    return 'Jurisdicción: una provincia argentina cuyas normas todavía no están cargadas en la Biblioteca. Rige el derecho nacional. No apliques ni des por buenas las normas, los plazos ni los trámites de otra provincia: decí qué hay que verificar en la norma local.';
  }
  if (j === 'nacion') {
    return 'Jurisdicción: Justicia nacional o federal, Argentina. Rigen el derecho nacional y los códigos procesales de la Nación. No apliques normas, plazos ni trámites de una provincia.';
  }
  const propio =
    j === 'caba'
      ? ' Lo civil, lo comercial y lo de familia tramitan ante la justicia nacional, con el Código Procesal Civil y Comercial de la Nación; lo laboral, ante la justicia nacional del trabajo, con la Ley 18.345; lo contencioso administrativo y lo de consumo, ante la justicia de la Ciudad.'
      : '';
  return `Jurisdicción: ${LUGARES[j]}, Argentina. Rigen el derecho nacional y el de esta jurisdicción: no apliques normas, plazos, tribunales ni trámites de otra provincia.${propio}`;
}

/** En qué ámbitos de la Biblioteca se busca. En la Ciudad, también el código procesal nacional. */
export function busquedasDe(j: string): string[] {
  return j === 'caba' ? ['caba', 'nacion'] : [j];
}

// --- Guías por materia ---------------------------------------------------------

type GuiaLocal = { materia: string; titulo: string; articulos: string[]; contenido: string };

/** Lo que en las guías es de Tierra del Fuego: sus leyes por número, sus tribunales y las reglas de su motor de plazos. */
const DE_TIERRA_DEL_FUEGO =
  /Tierra del Fuego|fuegu?in|TDF|\bla Provincia\b|\bprovincial(?:es)?\b|Superior Tribunal|Cámara (?:Norte|Sur)|\bJuris\b|\bLey (?:N\.º )?(?:110|133|141|147|162|521|531|804|962|1015|1022|1384)\b|`(?:adm|ca|civ|eje|lab)-/i;

/** De aplicación supletoria solo en el empleo público fueguino: en otra provincia no rigen. */
const SOLO_AHI = /^(?:ley-nac-22140|dto-nac-1797-80)-/;

const PREGUNTAS = 'Qué preguntar primero';

/** Las partes de una guía: lo que va antes del primer «## » lleva nombre vacío. */
const partesDe = (contenido: string) =>
  contenido.split(/^(?=## )/m).map((p) => {
    const m = /^## (.+)\n?/.exec(p);
    return { nombre: m?.[1] ?? '', texto: (m ? p.slice(m[0].length) : p).trim() };
  });

const soloNacional = (texto: string) =>
  texto
    .split('\n')
    .filter((l) => !DE_TIERRA_DEL_FUEGO.test(l))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/**
 * La guía de una materia en la jurisdicción del caso. Con una escrita para esa
 * provincia, va esa; en lo laboral, que es casi todo nacional, se suma a la parte
 * nacional. Sin ella queda solo lo nacional de la fueguina: de la laboral, lo que
 * no es del juicio local; de las demás, las preguntas del comienzo.
 */
export function guiaPara<G extends GuiaLocal>(guia: G, j: string, local?: G): G & { local?: boolean } {
  if (j === 'tdf') return guia;
  if (local && guia.materia !== 'laboral') return { ...local, local: true };
  const suyas = local ? partesDe(local.contenido) : [];
  const partes = partesDe(guia.contenido)
    .filter((p) => guia.materia === 'laboral' || p.nombre === PREGUNTAS)
    .map((p) => {
      const suma = suyas.find((x) => x.nombre === p.nombre)?.texto;
      const texto = [soloNacional(p.texto), suma].filter(Boolean).join('\n\n');
      // Sin guía local, el título que habla de la Provincia no dice nada.
      const titulo = p.nombre && (suma || !DE_TIERRA_DEL_FUEGO.test(p.nombre)) ? `## ${p.nombre}\n\n` : '';
      return texto && titulo + texto;
    });
  return {
    ...guia,
    titulo: local?.titulo ?? guia.titulo.replace(/ en (?:la provincia de )?Tierra del Fuego/i, ''),
    articulos: [...guia.articulos.filter((id) => !/-tdf-/.test(id) && !SOLO_AHI.test(id)), ...(local?.articulos ?? [])],
    contenido: partes.filter(Boolean).join('\n\n'),
    ...(local && { local: true }),
  };
}

/** De todas las guías vigentes, las que se leen en un caso de esa jurisdicción. */
export function guiasDeLaJurisdiccion<G extends GuiaLocal & { jurisdiccion: string }>(todas: G[], j: string): (G & { local?: boolean })[] {
  return todas
    .filter((g) => g.jurisdiccion === 'tdf')
    .map((g) => guiaPara(g, j, todas.find((x) => x.jurisdiccion === j && x.materia === g.materia)))
    .filter((g) => g.contenido || g.articulos.length);
}

/** El aviso de las guías que no están escritas para la provincia del caso, si hay alguna. */
export function avisoDeGuias(guias: (GuiaLocal & { local?: boolean })[], j: string): string {
  const faltan = j === 'tdf' ? [] : guias.filter((g) => !g.local);
  if (!faltan.length) return '';
  const cuales = faltan.length === guias.length ? 'La guía trae' : `De estas materias, la guía trae (${faltan.map((g) => g.materia).join(', ')})`;
  return `${cuales} solo la parte nacional: lo que cambia en cada provincia (plazos del juicio, tribunales, mediación previa, tasas) no está y hay que buscarlo entre las fuentes o avisarlo en los huecos.`;
}

// --- Costas ----------------------------------------------------------------------

/** El principio general de costas de cada código procesal civil: va en toda demanda y en toda contestación. */
export const COSTAS: Record<string, string> = {
  tdf: 'ley-tdf-147-078',
  nacion: 'ley-nac-17454-068',
  caba: 'ley-nac-17454-068',
  pba: 'ley-pba-7425-068',
  cordoba: 'ley-cba-8465-130',
  mendoza: 'ley-mza-9001-036',
};

// --- A quién se dirige -------------------------------------------------------------

const DE_FAMILIA = /familia|alimento|divorcio|convivenc|convivient|cuidado personal|filiacion|adopcion/i;

/** Cómo se llama el juzgado de familia. En Tierra del Fuego, Ley 110, arts. 54 y 60 bis. Sin la norma cargada, no se dice nada. */
export function bloqueDeJuzgado(j: string, tipo: string, materia: string | null): string {
  if (j !== 'tdf' || tipo !== 'demanda' || !DE_FAMILIA.test((materia ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) return '';
  return 'Juzgado: en Tierra del Fuego las causas de familia van al Juzgado de Familia y Minoridad. El encabezado es «Señor/a Juez/a de Familia y Minoridad:». Si el caso es de Tolhuin, poné en faltantes: «Confirmá: qué juzgado interviene, porque la Ley 110 (art. 60 bis) prevé uno de competencia integral».';
}
