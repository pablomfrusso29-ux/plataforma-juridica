// Las normas del Código Civil y Comercial sin las que un reclamo de familia
// queda mal fundado. El análisis elige sus fuentes cada vez, y a veces las deja
// afuera: acá se suman a las que lee quien redacta la demanda y a las candidatas
// del análisis, que solo miraba una docena de artículos y se llenaba con los de
// fondo.

export type NormaDeBase = {
  articulo: number;
  para: string;
  /** Cómo avisar si el escrito no la cita. Solo en las que no pueden faltar. */
  avisar?: string;
};

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const varias = (para: string, ...articulos: number[]): NormaDeBase[] => articulos.map((articulo) => ({ articulo, para }));

const UNION: NormaDeBase[] = [
  { articulo: 509, para: 'Define la unión convivencial. Mostrá con los hechos que fue singular, pública, notoria, estable y permanente.', avisar: 'qué es una unión convivencial' },
  { articulo: 510, para: 'Son los requisitos de la unión convivencial. Recorrelos uno por uno con los hechos, y marcá los que nadie confirmó.', avisar: 'los requisitos de la unión convivencial' },
  { articulo: 512, para: 'Dice cómo se prueba la unión convivencial.' },
  { articulo: 523, para: 'Dice cuándo cesa la unión convivencial.' },
];

const ALIMENTOS: NormaDeBase = {
  articulo: 544,
  para: 'Permite pedir alimentos provisorios desde el comienzo y también las expensas del pleito (litisexpensas), si se justifica la falta de medios. Pedí los provisorios en el objeto, su punto y el petitorio. Las litisexpensas, también, si los hechos muestran que al cliente le faltan medios; si no surge, ponelo en faltantes con «Confirmá: ».',
  avisar: 'los alimentos provisorios y las litisexpensas',
};

const SIN_ACUMULAR: NormaDeBase = {
  articulo: 543,
  para: 'Manda tramitar los alimentos por el proceso más breve y no acumularlos a otra pretensión. Si este escrito lleva solo los alimentos, citala para pedir ese trámite y para decir que lo demás va por separado. Si lleva otros reclamos y los alimentos van aparte, alcanza con una oración.',
};

const DEL_MINISTERIO_PUBLICO = 'Da intervención al Ministerio Público si están en juego intereses de un menor de edad: pedila en el petitorio.';
const DE_LA_PRUEBA = 'La prueba de familia es libre, amplia y flexible, y la carga recae en quien está en mejores condiciones de probar. Sirve para pedir que la otra parte acompañe los papeles de sus ingresos.';

const MEDIDAS = 'Son las medidas provisionales, también antes de la demanda si hay urgencia: la vivienda y las personas (art. 721) y los bienes (art. 722). El art. 723 las extiende a las uniones convivenciales en lo pertinente. Si se pide el uso provisorio de la vivienda o asegurar bienes, fundalo acá.';

const COMPETENCIA = 'Decí en la demanda por qué es competente el juez, con esta norma y el hecho que la cumple.';
const DE_COMPETENCIA = [716, 717, 718, 719];

export type Reclamo = { tipo: string; materia: string; reclama: string; hechos: string; ccyc: number[] };

/** Qué se pide en un caso de familia; null si es de otra materia: «compensación» o «alimentos» también se dicen en lo laboral. */
export function queReclama({ materia, reclama, hechos, ccyc }: Omit<Reclamo, 'tipo'>) {
  if (!/famili|aliment|convivenc|divorci|matrimoni/.test(llano(materia))) return null;
  const pide = llano(reclama);
  const todo = `${llano(materia)}\n${pide}\n${llano(hechos)}`;
  const cita = (desde: number, hasta: number) => ccyc.some((n) => n >= desde && n <= hasta);
  const union = /\bunion(es)? convivencial|\bconvivientes?\b|\bconcubin/.test(todo) || cita(509, 528);
  const matrimonio = /\bdivorci|\bconyug(e|al)|\besposos\b/.test(todo) || cita(401, 508);
  const hijo = /\bhij[oa]s?\b|\bnin[oa]s?\b/.test(todo);

  const alimentos = /\balimentos\b|\balimentari[oa]s?\b/.test(pide);
  const vivienda = /\b(vivienda|hogar|casa|inmueble)\b/.test(pide) && (union || matrimonio);
  const compensacion = /\bcompensacion(es)?\b/.test(pide) && (union || matrimonio);
  const cuidado = /\bcuidado (personal|del? |compartido)|\bregimen de (comunicacion|visitas)\b/.test(pide);
  const divorcio = /\bdivorcio\b/.test(pide);
  /** Lo ya gastado en el hijo: es un crédito de quien pagó, no un alimento. */
  const reembolso = /\breembols/.test(pide);
  return { pide, reembolso, union, matrimonio, hijo, alimentos, vivienda, compensacion, cuidado, divorcio };
}

/**
 * Las de cada reclamo del escrito. `reclama` es lo que se pide y `hechos`, lo que
 * pasó: que haya un hijo o que hubo una unión surge de los hechos, pero no es
 * por sí solo un reclamo. En el análisis entran también las que le sirven al
 * abogado para explicar qué no se puede pedir.
 */
export function normasDeBase(caso: Reclamo): NormaDeBase[] {
  const { tipo } = caso;
  const q = tipo === 'demanda' || tipo === 'analisis' ? queReclama(caso) : null;
  if (!q) return [];
  const { union, matrimonio, hijo, alimentos, vivienda, compensacion, cuidado, divorcio, reembolso } = q;
  const delHijo = (alimentos && hijo) || cuidado;

  const salida = [
    ...(union && (vivienda || compensacion) ? UNION : []),
    ...(compensacion && union ? varias('Funda la compensación económica entre convivientes.', 524, 525) : []),
    ...(compensacion && matrimonio ? varias('Funda la compensación económica entre cónyuges.', 441, 442) : []),
    ...(vivienda && union ? varias('Funda el uso de la vivienda. También permite pedir que no se enajene durante el plazo y que la decisión se inscriba para que valga frente a terceros: si sirve al cliente, pedilo.', 526) : []),
    ...(vivienda && matrimonio ? varias('Funda el uso de la vivienda. El art. 444 permite pedir que no se enajene y que la decisión se inscriba para que valga frente a terceros: si sirve al cliente, pedilo.', 443, 444) : []),
    ...(vivienda || compensacion ? varias(MEDIDAS, 721, 722, ...(union ? [723] : [])) : []),
    ...(alimentos ? [SIN_ACUMULAR, ALIMENTOS, ...varias('Permite asegurar el pago de los alimentos con medidas cautelares.', 550)] : []),
    ...(alimentos && hijo ? varias('Funda los alimentos del hijo.', 658, 659, 660, 661, 669) : []),
    ...(alimentos ? varias(DE_LA_PRUEBA, 710) : []),
    ...(reembolso ? varias('Funda el reembolso de lo gastado en el hijo antes de la cuota: lo reclama quien pagó, por derecho propio.', 669) : []),
    ...(hijo && (alimentos || vivienda || cuidado) ? varias(DEL_MINISTERIO_PUBLICO, 103) : []),
    ...(alimentos && matrimonio && !hijo ? varias('Funda los alimentos entre cónyuges.', 432, 433) : []),
    ...(cuidado ? varias('Funda el cuidado personal y la comunicación con el hijo.', 648, 649, 650, 651, 652, 653, 656) : []),
    ...(divorcio ? varias('Son los requisitos del divorcio y de la propuesta reguladora.', 437, 438, 439) : []),
    ...(compensacion ? varias('La caducidad no se suspende ni se interrumpe, salvo que una ley lo diga. Si el reclamo caduca, mostrá con las fechas que se presenta en término.', 2567) : []),
    ...(tipo === 'analisis' && union && (compensacion || vivienda) ? varias('Sin pacto, cada bien queda en el patrimonio al que entró: la convivencia sola no da la mitad de la casa ni del negocio. Es para explicarle al cliente qué no puede pedir, no para fundar un reclamo.', 528) : []),
    ...(delHijo ? varias(`Fija el juez competente por el centro de vida del hijo. ${COMPETENCIA}`, 716) : []),
    ...(compensacion || (alimentos && !hijo) ? varias(`Fija el juez competente para la compensación y los alimentos entre cónyuges o convivientes. ${COMPETENCIA}`, 719) : []),
    ...(vivienda && union ? varias(`Fija el juez competente para los conflictos de una unión convivencial, como el uso de la vivienda. ${COMPETENCIA}`, 718) : []),
    ...(divorcio || (vivienda && matrimonio) ? varias(`Fija el juez competente para el divorcio y lo conexo. ${COMPETENCIA}`, 717) : []),
  ];
  return [...new Map(salida.map((x) => [x.articulo, x])).values()];
}

/** Cuántos artículos del Código se leen además de los de base. Un caso con varios reclamos los nombra en el título, separados por punto y coma. */
export const topeDeArticulos = (titulo: string) => Math.min(24, Math.max(12, 8 * titulo.split(';').filter((x) => x.trim()).length));

/** Para qué va cada una, también si ya la había elegido el análisis. `marca` da su número en la lista de fuentes. */
export function bloqueDeNormasDeBase(normas: NormaDeBase[], marca: (articulo: number) => string | null): string {
  const lineas = normas.flatMap((n) => (marca(n.articulo) ? [`- ${marca(n.articulo)} ${n.para}`] : []));
  return lineas.length
    ? `<normas_de_base>\n${lineas.join('\n')}\nSon las normas de base de los reclamos. Si el reclamo está en este escrito, citá las que lo fundan aunque otra parezca alcanzar, y mostrá cumplido cada requisito con su hecho. La que no tenga que ver con este caso no la uses.\n</normas_de_base>`
    : '';
}

/** Las que no pueden faltar y el escrito no citó. */
export function avisoDeNormasDeBase(normas: NormaDeBase[], citados: number[]): string[] {
  const faltan = normas.filter((n) => n.avisar && !citados.includes(n.articulo));
  const competencia = normas.filter((n) => DE_COMPETENCIA.includes(n.articulo));
  const sinCompetencia = competencia.length > 0 && !competencia.some((n) => citados.includes(n.articulo));
  return [
    ...(faltan.length ? [avisoDeFaltantes(faltan)] : []),
    ...(sinCompetencia ? [`Confirmá: el escrito no dice con qué norma es competente el juez. Fijate en el Código Civil y Comercial, ${competencia.map((n) => `art. ${n.articulo}`).join(' y ')}.`] : []),
  ];
}

const avisoDeFaltantes = (faltan: NormaDeBase[]) =>
  `Confirmá: el escrito no cita ${faltan.map((n) => `el art. ${n.articulo} del Código Civil y Comercial (${n.avisar})`).join(', ni ')}. Fijate si hay que sumarlo.`;
