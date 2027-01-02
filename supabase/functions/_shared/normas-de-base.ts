import { tiposDeDemanda } from './tipos-de-demanda.ts';

// Las normas del Código Civil y Comercial sin las que un reclamo de familia, de
// daños, de cobro, una sucesión o un amparo queda mal fundado. El análisis elige sus fuentes cada vez, y a veces las deja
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
const DE_COMPETENCIA = [716, 717, 718, 719, 2336];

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

const DEL_COBRO = 'Funda el cobro: lo que se debe, desde cuándo hay mora y los intereses. Si no se pactaron, van los del art. 768: no pongas una tasa que no esté en las fuentes.';
const DEL_PAGO_A_CUENTA = 'Dice a qué se imputa un pago parcial. Descontalo del capital o explicá a qué se aplicó, y no reclames como saldo lo que ya se pagó.';

/** Las de un choque u otro daño, un cobro, una sucesión o un amparo. */
function normasPorTipo({ materia, reclama, hechos }: Reclamo): NormaDeBase[] {
  const tipos = tiposDeDemanda({ materia, titulo: reclama });
  const h = llano(hechos);
  const todo = `${llano(reclama)}\n${h}`;
  const menor = /\bmenor(es)?\b|\bnin[oa]s?\b|\b(hij|sobrin|niet|nen)[oa]s?\b[^.]{0,30}\b(1[0-7]|[1-9]) anos\b/.test(todo);
  const transito = /\b(auto|moto|camion|camioneta|vehiculo|bicicleta|colectivo|transito|semaforo)\b/.test(todo);
  const lesion = /\b(lesion|fractur|quebr|oper(o|aron|ado)|incapacidad|mano|muneca|pierna|brazo|cirugia)/.test(todo);
  return [
    ...(tipos.includes('danos')
      ? [
          ...varias('Funda el deber de reparar, qué daños se pagan y que la reparación es plena.', 1716, 1737, 1738, 1740),
          ...(transito
            ? varias('Funda la responsabilidad objetiva del dueño y del guardián del vehículo: no hay que probar la culpa. Demandá a los dos si no son la misma persona.', 1757, 1758, 1769)
            : []),
          ...varias('Es la defensa que va a oponer la otra parte por lo que hizo la víctima. Si hay un hecho en contra, avisalo en faltantes: no lo confieses ni lo escondas.', 1729),
          ...varias('Funda las consecuencias no patrimoniales: qué satisfacciones podría pagar la suma.', 1741),
          ...(lesion ? varias('Funda la incapacidad y los gastos médicos que se presumen. El porcentaje sale de la pericia: no lo inventes.', 1746) : []),
          ...varias('Dice quién prueba el daño.', 1744),
          ...varias('La acción de daños prescribe a los tres años.', 2561),
        ]
      : []),
    ...(tipos.includes('cobro')
      ? [
          ...varias(DEL_COBRO, 730, 766, 768, 886),
          ...varias(DEL_PAGO_A_CUENTA, 900, 901, 903),
          ...(/\bfactura/.test(todo) ? varias('La factura que no se observa en diez días se presume aceptada. Mostrá cuándo se recibió cada una.', 1145) : []),
          ...varias('El plazo genérico es de cinco años, salvo uno especial. Reconocer la deuda lo interrumpe; una intimación fehaciente lo suspende una sola vez, hasta seis meses.', 2541, 2545, 2560),
        ]
      : []),
    ...(tipos.includes('sucesion')
      ? [
          ...varias(`Fija el juez del último domicilio del causante. ${COMPETENCIA}`, 2336),
          ...varias('Es cómo se abre la sucesión sin testamento: a quién se denuncia, a quién se cita y para qué sirve la declaratoria. Sin ella no se transfieren los bienes registrables.', 2337, 2340),
          ...varias('Dice quiénes heredan. Los hijos de un hijo fallecido entran en su lugar, por estirpe: nombralos siempre.', 2424, 2426, 2427, 2428, 2429),
          ...(/\b(madre|mama|viud[oa]|conyuge|espos[oa]|casad[oa]s?)\b/.test(todo)
            ? varias('Es la parte del cónyuge: la mitad de los gananciales ya es suya y, si hay descendientes, no hereda sobre la otra mitad; en los bienes propios lleva la parte de un hijo. El art. 2383 le da la habitación de la vivienda, con sus requisitos.', 2433, 2383)
            : []),
          ...varias('Hasta la partición los bienes son de todos y cada heredero responde por las deudas con lo que recibe.', 2280),
          ...(menor ? varias('Con un heredero menor, la partición es judicial.', 2371) : []),
        ]
      : []),
    ...(menor && (tipos.includes('sucesion') || tipos.includes('amparo') || tipos.includes('danos')) ? varias('La persona menor actúa por sus representantes, y el Ministerio Público interviene siempre: pedí la vista en el petitorio.', 26, 101, 103) : []),
  ];
}

/**
 * Las de cada reclamo del escrito. `reclama` es lo que se pide y `hechos`, lo que
 * pasó: que haya un hijo o que hubo una unión surge de los hechos, pero no es
 * por sí solo un reclamo. En el análisis entran también las que le sirven al
 * abogado para explicar qué no se puede pedir.
 */
export function normasDeBase(caso: Reclamo): NormaDeBase[] {
  const { tipo } = caso;
  if (tipo !== 'demanda' && tipo !== 'analisis') return [];
  const q = queReclama(caso);
  if (!q) return normasPorTipo(caso);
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
