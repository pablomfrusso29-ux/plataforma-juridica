// Petición de divorcio de uno solo de los cónyuges, por bloques, para Tierra del
// Fuego. Los bloques de la propuesta reguladora se eligen según haya hijos y
// bienes; el resto del escrito se ajusta a lo elegido.
//
// Pablo leyó y aprobó los textos el 28/12/2026, y confirmó que la mediación previa
// no es obligatoria en el divorcio. Las normas se cotejaron ese día con la
// Biblioteca. Si se cambia un texto, hay que cambiar VERSION_TEXTOS y volver a
// pasarlo por su revisión.

import { hoyISO, leerFecha } from '../fechas';
import {
  avisosDeFechas,
  camposQueFaltan,
  componer,
  delCodigo,
  escribirMonto,
  lector,
  leerMonto,
  limpio,
  listaDeDocumentos,
  testigosDe,
  textoPlano,
  type Armado,
  type AvisoEscrito,
  type Bloque,
  type CampoEscrito,
  type Derivados,
  type EscritoPorBloques,
  type Grupo,
  type NormaCitada,
  type Renglon,
  type Valores,
} from './bloques';

const VERSION_TEXTOS = '2026-12-28';

/** Si el caso, por su materia o su título, es de divorcio. */
export const esDeDivorcio = (caso: { titulo: string; materia: string | null }) => /\bdivorcio/i.test(`${caso.materia ?? ''} ${caso.titulo}`);

/** Las únicas normas que el escrito puede citar. */
export const NORMAS: Record<string, NormaCitada> = Object.fromEntries(
  [437, 438, 441, 442, 443, 480, 498, 650, 651, 655, 658, 659, 717].map((n) => [`c${n}`, delCodigo(n)]),
);

// --- Datos --------------------------------------------------------------------

export type BloqueId = 'sep' | 'viv' | 'cui' | 'ali' | 'bie' | 'com';
export type Seleccion = Record<BloqueId, boolean>;

const TIENEN = 'Tienen';
const NO_TIENEN = 'No tienen';
const QUIEN_PIDE = 'Quien pide el divorcio';
const EL_OTRO = 'El otro cónyuge';
const COMUNIDAD = 'No hicieron convención';
const SEPARACION = 'Eligieron la separación de bienes';
const HAY = 'Hay bienes';
const NO_HAY = 'No hay bienes';
const CUAL = [QUIEN_PIDE, EL_OTRO];

export const CAMPOS: CampoEscrito[] = [
  { clave: 'cliente', grupo: 'partes', etiqueta: 'Quién pide el divorcio', marca: 'quien pide el divorcio' },
  { clave: 'documento', grupo: 'partes', etiqueta: 'DNI de quien pide' },
  { clave: 'domicilio_real', grupo: 'partes', etiqueta: 'Domicilio real de quien pide' },
  { clave: 'otra_parte', grupo: 'partes', etiqueta: 'El otro cónyuge (nombre completo)', marca: 'el otro cónyuge' },
  { clave: 'domicilio_otra', grupo: 'partes', etiqueta: 'Domicilio del otro cónyuge' },
  { clave: 'letrado', grupo: 'partes', etiqueta: 'Abogado o abogada' },
  { clave: 'matricula', grupo: 'partes', etiqueta: 'Matrícula' },
  { clave: 'domicilio', grupo: 'partes', etiqueta: 'Domicilio constituido' },

  { clave: 'matrimonio_fecha', grupo: 'matrimonio', etiqueta: 'Fecha del matrimonio', fecha: true },
  { clave: 'matrimonio_lugar', grupo: 'matrimonio', etiqueta: 'Lugar del matrimonio' },
  { clave: 'ultimo_domicilio', grupo: 'matrimonio', etiqueta: 'Ciudad del último domicilio conyugal', ayuda: 'Define el juzgado competente (art. 717 del Código Civil y Comercial).' },
  { clave: 'separacion_fecha', grupo: 'matrimonio', etiqueta: 'Desde cuándo están separados (si ya lo están)', marca: 'fecha de la separación', fecha: true },
  { clave: 'regimen', grupo: 'matrimonio', etiqueta: 'Régimen de bienes', marca: 'si hicieron convención matrimonial', opciones: [COMUNIDAD, SEPARACION] },

  { clave: 'hijos_menores', grupo: 'hijos', etiqueta: '¿Tienen hijos menores de edad en común?', marca: 'si tienen hijos menores de edad', opciones: [TIENEN, NO_TIENEN] },
  { clave: 'hijos', grupo: 'hijos', etiqueta: 'Nombre, DNI y edad de cada uno', marca: 'nombre, DNI y edad de los hijos', ayuda: 'Ej.: una hija, Niña Ejemplo, DNI 00.000.000, de 9 años' },
  { clave: 'hijos_como', grupo: 'hijos', etiqueta: 'Cómo nombrarlos en el escrito', marca: 'los hijos', opciones: ['el hijo', 'la hija', 'los hijos', 'las hijas'] },

  { clave: 'prueba_separacion', grupo: 'sep', etiqueta: 'Con qué se prueba la separación', marca: 'prueba de la separación', ayuda: 'Ej.: el contrato de alquiler del otro cónyuge' },

  { clave: 'vivienda_domicilio', grupo: 'viv', etiqueta: 'Dirección de la vivienda familiar' },
  { clave: 'vivienda_para', grupo: 'viv', etiqueta: 'Quién la usaría', marca: 'quién usaría la vivienda', opciones: CUAL },
  { clave: 'vivienda_plazo', grupo: 'viv', etiqueta: 'Por cuánto tiempo', marca: 'plazo de la atribución', ayuda: 'Ej.: cinco años' },
  { clave: 'vivienda_motivo', grupo: 'viv', etiqueta: 'Por qué', marca: 'motivo de la atribución', ayuda: 'Con quién viven los hijos, situación económica o salud. Ej.: allí vive la hija' },
  { clave: 'prueba_vivienda', grupo: 'viv', etiqueta: 'Con qué se prueba', marca: 'prueba sobre la vivienda', ayuda: 'Ej.: la constancia de la escuela' },

  { clave: 'reside_con', grupo: 'cui', etiqueta: 'Con quién vivirían de manera principal', marca: 'con quién vivirían', opciones: CUAL },
  { clave: 'cuidado_dias', grupo: 'cui', etiqueta: 'Días y horarios con el otro progenitor', marca: 'días y horarios', ayuda: 'Ej.: los martes y jueves después de la escuela, y fines de semana por medio' },
  { clave: 'cuidado_fechas', grupo: 'cui', etiqueta: 'Cómo se reparten vacaciones, feriados y cumpleaños', marca: 'reparto de vacaciones, feriados y cumpleaños', ayuda: 'Ej.: por mitades y de manera alternada' },
  { clave: 'prueba_cuidado', grupo: 'cui', etiqueta: 'Documentos sobre la organización diaria (opcional)', ayuda: 'Ej.: la constancia de la escuela' },

  { clave: 'paga', grupo: 'ali', etiqueta: 'Quién pagaría la cuota', marca: 'quién pagaría la cuota', opciones: CUAL },
  { clave: 'cuota', grupo: 'ali', etiqueta: 'Cuota mensual que se propone', ayuda: 'Monto o porcentaje. Lo decidís vos: la app no recomienda uno.' },
  { clave: 'actualizacion', grupo: 'ali', etiqueta: 'Cómo se actualiza', ayuda: 'Ej.: cada tres meses por el índice de precios al consumidor' },
  { clave: 'gastos', grupo: 'ali', etiqueta: 'Cuánto suman los gastos por mes', marca: 'total de los gastos por mes' },
  { clave: 'ingresos', grupo: 'ali', etiqueta: 'Cuánto gana por mes quien pagaría, aproximadamente', marca: 'ingresos de quien pagaría' },
  { clave: 'prueba_alimentos', grupo: 'ali', etiqueta: 'Con qué se prueba', marca: 'prueba de los gastos y los ingresos', ayuda: 'Ej.: las facturas y los recibos de sueldo' },

  { clave: 'hay_bienes', grupo: 'bie', etiqueta: '¿Hay bienes gananciales?', marca: 'si hay bienes gananciales', opciones: [HAY, NO_HAY] },
  { clave: 'bienes', grupo: 'bie', etiqueta: 'Cuáles son', marca: 'bienes gananciales', ayuda: 'Uno por renglón, con la fecha de compra y el valor', largo: true },
  { clave: 'adjudicacion', grupo: 'bie', etiqueta: 'Cómo se propone dividirlos', marca: 'adjudicación propuesta', ayuda: 'Ej.: el automóvil para uno, con compensación de la diferencia, y la vivienda en condominio' },
  { clave: 'prueba_bienes', grupo: 'bie', etiqueta: 'Documentos de los bienes', marca: 'documentos de los bienes', ayuda: 'Ej.: el título de la vivienda y el informe de dominio' },

  { clave: 'comp_tiempo', grupo: 'com', etiqueta: 'Durante cuánto tiempo', marca: 'cuánto tiempo', ayuda: 'Ej.: doce años' },
  { clave: 'comp_tareas', grupo: 'com', etiqueta: 'A qué se dedicó', marca: 'a qué se dedicó', ayuda: 'Ej.: las tareas del hogar y la crianza de los hijos' },
  { clave: 'comp_dejo', grupo: 'com', etiqueta: 'Qué dejó por eso', marca: 'qué dejó por eso', ayuda: 'Un empleo, estudios o una oportunidad concreta' },
  { clave: 'prueba_compensacion', grupo: 'com', etiqueta: 'Con qué se prueba', marca: 'prueba del desequilibrio', ayuda: 'Ej.: la historia laboral de ANSES' },
  { clave: 'comp_monto', grupo: 'com', etiqueta: 'Compensación que se propone', ayuda: 'Lo decidís vos: la app no recomienda un monto.' },
  { clave: 'comp_pago', grupo: 'com', etiqueta: 'Cómo se paga', marca: 'forma de pago', ayuda: 'Ej.: en una vez, o en cuotas durante tres años' },

  { clave: 'oficio_a', grupo: 'prueba', etiqueta: 'A quién se piden informes (opcional)', ayuda: 'Ej.: el Registro de la Propiedad, o su empleador' },
  { clave: 'oficio_sobre', grupo: 'prueba', etiqueta: 'Qué tienen que informar', marca: 'qué se pide informar', ayuda: 'Ej.: los bienes a su nombre' },
  { clave: 'testigos', grupo: 'prueba', etiqueta: 'Testigos (opcional)', ayuda: 'Nombre y domicilio, uno por renglón', largo: true },
  { clave: 'testigos_sobre', grupo: 'prueba', etiqueta: 'Sobre qué declaran', marca: 'sobre qué declaran' },
];

const CAMPO = new Map(CAMPOS.map((c) => [c.clave, c]));

/** Los campos que no hacen falta con lo ya contestado no se piden. */
function campoVisible(c: CampoEscrito, v: Valores): boolean {
  if (c.clave === 'hijos' || c.clave === 'hijos_como') return v.hijos_menores !== NO_TIENEN;
  if (['bienes', 'adjudicacion', 'prueba_bienes'].includes(c.clave)) return v.hay_bienes !== NO_HAY;
  if (c.clave === 'oficio_sobre') return !!limpio(v, 'oficio_a');
  if (c.clave === 'testigos_sobre') return !!limpio(v, 'testigos');
  return true;
}

// --- Bloques --------------------------------------------------------------------

export const BLOQUES: (Bloque & { id: BloqueId })[] = [
  {
    id: 'sep',
    titulo: 'Separación de hecho',
    exige: 'Una separación sin voluntad de unirse, anterior al divorcio.',
    prueba: 'Contrato de alquiler, cambio de domicilio, mensajes o testigos.',
    cuandoNo: 'Si no hubo separación previa. En ese caso la comunidad se extingue desde que se notifica la demanda.',
    fallos: [],
    porque: (v) =>
      leerFecha(v.separacion_fecha ?? '')
        ? 'Define qué bienes se reparten. Conviene revisar qué se compró después de esa fecha.'
        : 'Solo si ya están separados. Cargá la fecha en «El matrimonio».',
  },
  {
    id: 'viv',
    titulo: 'Vivienda familiar',
    exige: 'El juez mira quién cuida a los hijos, quién tiene más dificultad para conseguir vivienda, la salud, la edad y los intereses de la familia.',
    prueba: 'Título o contrato de alquiler, constancia de la escuela y comprobantes de ingresos.',
    cuandoNo: 'Si ninguno quiere quedarse en la vivienda. Se puede sumar a mano que no se venda sin acuerdo de los dos, o una renta por el uso (art. 444 del Código Civil y Comercial).',
    fallos: [],
    porque: () => 'La propuesta debe decir quién usa la vivienda (art. 439). Si ninguno se queda, sacalo.',
  },
  {
    id: 'cui',
    titulo: 'Cuidado de los hijos y comunicación',
    exige: 'El juez debe otorgar primero el cuidado compartido indistinto, salvo que no sea posible o perjudique al hijo.',
    prueba: 'Partidas, constancias de la escuela y de salud, y testigos sobre la organización diaria.',
    cuandoNo: 'Si no hay hijos menores de edad. Para pedir el cuidado unipersonal hay que explicar por qué conviene al hijo, con conductas concretas (arts. 653 y 656 del Código Civil y Comercial), y corregir el texto a mano.',
    fallos: [],
    porque: porHijos,
  },
  {
    id: 'ali',
    titulo: 'Alimentos para los hijos',
    exige: 'Necesidades de los hijos y posibilidades de quien debe pagar.',
    prueba: 'Los mismos comprobantes que en la demanda de alimentos.',
    cuandoNo: 'Si ya hay una cuota acordada u homologada. En ese caso se acompaña el acuerdo.',
    fallos: [],
    porque: porHijos,
  },
  {
    id: 'bie',
    titulo: 'Bienes',
    exige: 'La masa común se divide por mitades, sin mirar cuánto aportó cada uno.',
    prueba: 'Informes de dominio, títulos, resúmenes bancarios y deudas.',
    cuandoNo: 'Si rige la separación de bienes. La división también puede pedirse después (art. 496 del Código Civil y Comercial). La tasa de justicia se paga cuando se promueve la liquidación o se la acuerda (art. 9, inc. d, de la Ley 162).',
    fallos: [],
    porque: (v) => (v.regimen === SEPARACION ? 'Eligieron la separación de bienes: no hay masa común para dividir.' : 'Si no hay bienes para dividir, el escrito lo dice.'),
  },
  {
    id: 'com',
    titulo: 'Compensación económica',
    exige: 'Desequilibrio manifiesto, empeoramiento y que la causa sea el matrimonio y su ruptura. Tienen que estar los tres.',
    prueba: 'Historia laboral de ANSES, títulos, bienes de cada uno al inicio y al final, y testigos.',
    cuandoNo: 'Si solo hay una diferencia de ingresos que no viene de la vida en común. Es incompatible con los alimentos posteriores al divorcio por falta de recursos (art. 434, inc. b, del Código Civil y Comercial).',
    fallos: [
      {
        id: 'mza-sc1014868',
        cita: 'Suprema Corte de Justicia de Mendoza, expte. 13-07409805-8/1, 11/08/2026',
        dice: 'De otra provincia y entre convivientes. Confirmó el rechazo porque no se había probado un desequilibrio causado por la convivencia (arts. 524 y 525).',
      },
    ],
    porque: () => 'Si no se acuerda, el reclamo caduca a los seis meses de dictada la sentencia de divorcio (art. 442).',
  },
];

function porHijos(v: Valores): string {
  if (v.hijos_menores === TIENEN) return 'Tienen hijos menores de edad: la propuesta debe tratarlo (art. 439).';
  return v.hijos_menores === NO_TIENEN ? 'No tienen hijos menores de edad.' : 'Solo si tienen hijos menores de edad. Contestalo en «Los hijos».';
}

export function seleccionPropuesta(v: Valores): Seleccion {
  const hijos = v.hijos_menores === TIENEN;
  return { sep: !!leerFecha(v.separacion_fecha ?? ''), viv: true, cui: hijos, ali: hijos, bie: v.regimen !== SEPARACION, com: false };
}

function gruposDeDatos(s: Seleccion): Grupo[] {
  return [
    { id: 'partes', titulo: 'Los cónyuges y el abogado' },
    { id: 'matrimonio', titulo: 'El matrimonio' },
    { id: 'hijos', titulo: 'Los hijos' },
    ...BLOQUES.filter((b) => s[b.id]).map(({ id, titulo }) => ({ id, titulo })),
    { id: 'prueba', titulo: 'Informes y testigos' },
  ];
}

// --- Armado ---------------------------------------------------------------------

const MONTOS = new Set(['cuota', 'gastos', 'ingresos', 'comp_monto']);

const plural = (c: string) => /^l[oa]s /.test(c);

const DERIVADOS: Derivados = {
  residan: { de: 'hijos_como', armar: (c) => (plural(c) ? 'residan' : 'resida') },
  estaran: { de: 'hijos_como', armar: (c) => (plural(c) ? 'Estarán' : 'Estará') },
};

/** El nombre del cónyuge que se eligió en `campo`, o el del otro. */
function conyuge(campo: string, otro = false) {
  return (v: Valores) => {
    if (!v[campo]) return { falta: campo, etiqueta: CAMPO.get(campo)!.marca! };
    const clave = (v[campo] === QUIEN_PIDE) !== otro ? 'cliente' : 'otra_parte';
    const nombre = limpio(v, clave);
    return nombre ? { valor: nombre } : { falta: clave, etiqueta: CAMPO.get(clave)!.marca! };
  };
}

const CALCULADOS = {
  usa_vivienda: conyuge('vivienda_para'),
  reside: conyuge('reside_con'),
  visita: conyuge('reside_con', true),
  pagador: conyuge('paga'),
};

const DEL = 'del Código Civil y Comercial';
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

type Texto = string | { item: string };

function efecto(id: Exclude<BloqueId, 'sep'>, v: Valores): Texto[] {
  switch (id) {
    case 'viv':
      return [
        `Se propone que la vivienda de {{vivienda_domicilio}} se atribuya a {{usa_vivienda}} por {{vivienda_plazo}} ([[c443|art. 443 ${DEL}]]). {{^vivienda_motivo}}, según surge de {{prueba_vivienda}}.`,
      ];
    case 'cui':
      return [
        `Se propone que el cuidado personal de {{hijos_como}} sea compartido con modalidad indistinta, y que {{residan}} de manera principal con {{reside}} ([[c650|art. 650]] y [[c651|art. 651 ${DEL}]]). {{estaran}} con {{visita}} {{cuidado_dias}}. Las vacaciones, los feriados y los cumpleaños se repartirán así: {{cuidado_fechas}} ([[c655|art. 655 del mismo Código]]).`,
      ];
    case 'ali':
      return [
        `Se propone que {{pagador}} pague una cuota mensual de {{cuota}}, por mes adelantado, que se actualice {{actualizacion}}. Ambos progenitores deben alimentos a sus hijos ([[c658|art. 658 ${DEL}]]). La cuota se calcula según las necesidades de {{hijos_como}} y las posibilidades de quien la paga ([[c659|art. 659 del mismo Código]]): los gastos suman {{gastos}} y {{pagador}} gana alrededor de {{ingresos}} por mes, según surge de {{prueba_alimentos}}.`,
      ];
    case 'bie': {
      const regimen =
        v.regimen === SEPARACION ? 'Los cónyuges eligieron la separación de bienes.' : v.regimen === COMUNIDAD ? 'Los cónyuges no hicieron convención matrimonial.' : 'Los cónyuges {{regimen}}.';
      if (v.hay_bienes === NO_HAY) return [`${regimen} No hay bienes gananciales para dividir.`];
      if (v.hay_bienes !== HAY) return [`${regimen} {{^hay_bienes}}.`];
      const lista = limpio(v, 'bienes').split('\n').map((b) => b.trim().replace(/[.;,]$/, '')).filter(Boolean);
      const dividir = `Se propone dividirlos por partes iguales ([[c498|art. 498 ${DEL}]]), de esta manera: {{adjudicacion}}.`;
      if (lista.length < 2) return [`${regimen} Son gananciales: {{bienes}}. ${dividir}`];
      return [`${regimen} Son gananciales:`, ...lista.map((item) => ({ item: `${item}.` })), dividir];
    }
    case 'com':
      return [
        `El divorcio produce a {{cliente}} un desequilibrio manifiesto, que empeora su situación y tiene su causa en el matrimonio y su ruptura ([[c441|art. 441 ${DEL}]]). Durante {{comp_tiempo}} se dedicó a {{comp_tareas}} y dejó {{comp_dejo}}, según surge de {{prueba_compensacion}}. Por eso se propone una compensación de {{comp_monto}}, que se pague {{comp_pago}}, según las pautas del [[c442|art. 442 del mismo Código]].`,
      ];
  }
}

export function armarDemanda(v: Valores, s: Seleccion): Armado {
  const dato = lector(v, { campos: CAMPO, montos: MONTOS, derivados: DERIVADOS, calculados: CALCULADOS });
  const renglones: Renglon[] = [];
  const poner = (clase: Renglon['clase'], texto: string, bloque?: string) =>
    renglones.push({ clase, partes: componer(texto, dato), ...(bloque ? { bloque } : {}) });
  const lista = (textos: string[]) => textos.forEach((t, i) => poner('item', `${i + 1}. ${t}`));
  let seccion = 0;
  const titulo = (t: string, bloque?: string) => poner('titulo', `${ROMANOS[seccion++]}. ${t}`, bloque);

  poner('parrafo', 'Señor juez o señora jueza de Familia:');
  poner(
    'parrafo',
    '{{cliente}}, DNI {{documento}}, con domicilio real en {{domicilio_real}}, con el patrocinio de {{letrado}} (matrícula {{matricula}}) y domicilio constituido en {{domicilio}}, se presenta y dice:',
  );

  titulo('OBJETO');
  poner(
    'parrafo',
    `Pide el divorcio de {{otra_parte}}, con domicilio en {{domicilio_otra}}. La ley permite que lo pida uno solo de los cónyuges ([[c437|art. 437 ${DEL}]]). Junto con esta petición presenta la propuesta que regula sus efectos ([[c438|art. 438 del mismo Código]]).`,
  );

  titulo('MATRIMONIO Y COMPETENCIA');
  const hijos =
    v.hijos_menores === TIENEN ? 'Tienen {{hijos}}, según las partidas que se acompañan.' : v.hijos_menores === NO_TIENEN ? 'No tienen hijos menores de edad.' : '{{hijos_menores}}.';
  poner(
    'parrafo',
    `{{cliente}} y {{otra_parte}} se casaron el {{matrimonio_fecha}} en {{matrimonio_lugar}}, según la partida que se acompaña. ${hijos} El último domicilio conyugal estuvo en {{ultimo_domicilio}}. Por eso el juzgado es competente ([[c717|art. 717 ${DEL}]]).`,
  );

  if (s.sep) {
    titulo('SEPARACIÓN DE HECHO', 'sep');
    poner(
      'parrafo',
      `Los cónyuges están separados de hecho, sin voluntad de volver a unirse, desde el {{separacion_fecha}}, según surge de {{prueba_separacion}}. Por eso se pide que la comunidad de bienes se declare extinguida con efecto a ese día ([[c480|art. 480 ${DEL}]]).`,
      'sep',
    );
  }

  titulo('PROPUESTA REGULADORA');
  let n = 0;
  for (const b of BLOQUES) {
    if (b.id === 'sep' || !s[b.id]) continue;
    poner('subtitulo', `${++n}. ${b.titulo}`, b.id);
    for (const t of efecto(b.id, v)) {
      if (typeof t === 'string') poner('parrafo', t, b.id);
      else poner('item', t.item, b.id);
    }
  }

  const testigos = testigosDe(v);
  titulo('PRUEBA');
  poner('parrafo', `Se acompañan los elementos en que se funda la propuesta ([[c438|art. 438 ${DEL}]]):`);
  lista([
    `Documental: ${listaDeDocumentos([
      'partida de matrimonio',
      ...(v.hijos_menores === TIENEN ? ['partidas de nacimiento'] : []),
      ...(s.sep ? [limpio(v, 'prueba_separacion')] : []),
      ...(s.viv ? [limpio(v, 'prueba_vivienda')] : []),
      ...(s.cui ? [limpio(v, 'prueba_cuidado')] : []),
      ...(s.ali ? [limpio(v, 'prueba_alimentos')] : []),
      ...(s.bie && v.hay_bienes !== NO_HAY ? [limpio(v, 'prueba_bienes')] : []),
      ...(s.com ? [limpio(v, 'prueba_compensacion')] : []),
    ])}.`,
    ...(limpio(v, 'oficio_a') ? ['Informativa: se libre oficio a {{oficio_a}} para que informe {{oficio_sobre}}.'] : []),
    ...(testigos.length ? [`Testimonial: ${testigos.join('; ')}, para que ${testigos.length > 1 ? 'declaren' : 'declare'} sobre {{testigos_sobre}}.`] : []),
  ]);

  titulo('PETITORIO');
  poner('parrafo', 'Por lo expuesto, se solicita que:');
  lista([
    'Se tenga por presentada la petición de divorcio, con su propuesta reguladora.',
    'Se corra traslado a {{otra_parte}}, que puede ofrecer una propuesta distinta.',
    `Se convoque a los cónyuges a la audiencia del [[c438|art. 438 ${DEL}]].`,
    'Se decrete el divorcio, aunque no haya acuerdo sobre sus efectos ([[c438|art. 438 del mismo Código]]).',
    ...(s.sep ? ['Se declare extinguida la comunidad con efecto al {{separacion_fecha}}.'] : []),
    'Se homologue lo que se acuerde y se resuelva lo que quede pendiente.',
    'Se inscriba la sentencia en el Registro Civil.',
  ]);
  poner('parrafo', 'Proveer de conformidad, que será justicia.');

  return {
    sumilla: 'PIDE DIVORCIO. PRESENTA PROPUESTA REGULADORA. OFRECE PRUEBA.',
    renglones,
    cuerpo: textoPlano(renglones),
    faltan: [...new Set([...camposQueFaltan(renglones), ...(s.bie && v.hay_bienes === HAY && !limpio(v, 'prueba_bienes') ? ['prueba_bienes'] : [])])],
  };
}

// --- Avisos -----------------------------------------------------------------------

export function avisosDeLaDemanda(v: Valores, s: Seleccion, hoy = hoyISO()): AvisoEscrito[] {
  const avisos = avisosDeFechas(CAMPOS, v);
  const sumar = (grupo: string, texto: string) => avisos.push({ grupo, texto });

  if (!BLOQUES.some((b) => b.id !== 'sep' && s[b.id])) {
    sumar('viv', 'Falta la propuesta reguladora: sin ella, el juez no da trámite al pedido (art. 438). Elegí al menos un tema.');
  }
  for (const id of ['cui', 'ali'] as const) {
    if (v.hijos_menores === TIENEN && !s[id]) sumar(id, 'Tienen hijos menores de edad: el convenio debe tratar este tema (art. 439).');
    if (v.hijos_menores === NO_TIENEN && s[id]) sumar(id, 'Contestaste que no tienen hijos menores de edad.');
  }
  if (s.bie && v.regimen === SEPARACION) sumar('bie', 'Eligieron la separación de bienes: no hay gananciales para dividir.');
  if (!s.bie && v.regimen === COMUNIDAD) sumar('bie', 'El convenio debe tratar la distribución de los bienes (art. 439). Si no hay, conviene decirlo.');

  const casados = leerFecha(v.matrimonio_fecha ?? '');
  const separados = leerFecha(v.separacion_fecha ?? '');
  if (casados && casados > hoy) sumar('matrimonio', 'La fecha del matrimonio es posterior a hoy.');
  if (separados && separados > hoy) sumar('matrimonio', 'La fecha de la separación es posterior a hoy.');
  if (casados && separados && separados < casados) sumar('matrimonio', 'La separación es anterior al matrimonio: revisá las fechas.');

  if (s.ali && s.cui && v.paga && v.paga === v.reside_con) sumar('ali', 'Pusiste que paga la cuota quien vive con los hijos. Revisá si es lo que querés proponer.');
  const cuota = leerMonto(v.cuota ?? '');
  const ingresos = leerMonto(v.ingresos ?? '');
  if (s.ali && cuota && ingresos && cuota > ingresos) sumar('ali', `La cuota supera los ingresos de quien la pagaría (${escribirMonto(ingresos)}).`);
  return avisos;
}

export const DEMANDA_DIVORCIO: EscritoPorBloques = {
  modelo: 'divorcio-demanda-bloques',
  titulo: 'Demanda de divorcio por bloques',
  nombre: 'Demanda de divorcio',
  detalle: 'Para Tierra del Fuego, cuando lo pide uno solo de los cónyuges. No usa IA.',
  siempre: 'objeto, matrimonio y competencia, prueba y petitorio',
  version: VERSION_TEXTOS,
  validado: true,
  normas: NORMAS,
  campos: CAMPOS,
  bloques: BLOQUES,
  campoVisible,
  grupos: (s) => gruposDeDatos(s as Seleccion),
  opcionales: ['prueba'],
  propuesta: seleccionPropuesta,
  armar: (v, s) => armarDemanda(v, s as Seleccion),
  avisos: (v, s, hoy) => avisosDeLaDemanda(v, s as Seleccion, hoy),
};
