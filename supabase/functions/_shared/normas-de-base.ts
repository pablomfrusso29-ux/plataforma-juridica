// Las normas del Código Civil y Comercial sin las que un reclamo de familia
// queda mal fundado. El análisis elige sus fuentes cada vez, y a veces las deja
// afuera: acá se suman a las que lee quien redacta la demanda.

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

const MEDIDAS = 'Son las medidas provisionales; el art. 723 las extiende a las uniones convivenciales en lo pertinente.';

/**
 * Las de cada reclamo del escrito. `reclama` es lo que se pide y `hechos`, lo que
 * pasó: que haya un hijo o que hubo una unión surge de los hechos, pero no es
 * por sí solo un reclamo.
 */
export function normasDeBase({ tipo, materia, reclama, hechos, ccyc }: { tipo: string; materia: string; reclama: string; hechos: string; ccyc: number[] }): NormaDeBase[] {
  // «Compensación» o «alimentos» también se dicen en lo laboral o en lo comercial.
  if (tipo !== 'demanda' || !/famili|aliment|convivenc|divorci|matrimoni/.test(llano(materia))) return [];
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

  const salida = [
    ...(union && (vivienda || compensacion) ? UNION : []),
    ...(compensacion && union ? varias('Funda la compensación económica entre convivientes.', 524, 525) : []),
    ...(compensacion && matrimonio ? varias('Funda la compensación económica entre cónyuges.', 441, 442) : []),
    ...(vivienda && union ? varias('Funda el uso de la vivienda. También permite pedir que no se enajene durante el plazo y que la decisión se inscriba para que valga frente a terceros: si sirve al cliente, pedilo.', 526) : []),
    ...(vivienda && matrimonio ? varias('Funda el uso de la vivienda. El art. 444 permite pedir que no se enajene y que la decisión se inscriba para que valga frente a terceros: si sirve al cliente, pedilo.', 443, 444) : []),
    ...(vivienda || compensacion ? varias(MEDIDAS, 721, 722, ...(union ? [723] : [])) : []),
    ...(alimentos ? [ALIMENTOS, ...varias('Permite asegurar el pago de los alimentos con medidas cautelares.', 550)] : []),
    ...(alimentos && hijo ? varias('Funda los alimentos del hijo.', 658, 659, 660, 661, 669) : []),
    ...(alimentos && matrimonio && !hijo ? varias('Funda los alimentos entre cónyuges.', 432, 433) : []),
    ...(cuidado ? varias('Funda el cuidado personal y la comunicación con el hijo.', 648, 649, 650, 651, 652, 653, 656) : []),
    ...(divorcio ? varias('Son los requisitos del divorcio y de la propuesta reguladora.', 437, 438, 439) : []),
    ...((alimentos && hijo) || cuidado ? varias('Fija el juez competente por el centro de vida del hijo.', 716) : []),
    ...(compensacion ? varias('Fija el juez competente para la compensación.', 719) : []),
  ];
  return [...new Map(salida.map((x) => [x.articulo, x])).values()];
}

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
  if (!faltan.length) return [];
  return [`Confirmá: el escrito no cita ${faltan.map((n) => `el art. ${n.articulo} del Código Civil y Comercial (${n.avisar})`).join(', ni ')}. Fijate si hay que sumarlo.`];
}
