// Petición de divorcio de los dos cónyuges, con su convenio regulador, por bloques,
// para Tierra del Fuego. Es casi todo derecho nacional: lo que depende de la provincia
// o del juzgado está junto en LOCAL.
//
// Pablo leyó y aprobó los textos el 28/12/2026, y confirmó que la ratificación en
// persona depende del juzgado. Las normas se cotejaron ese día con la Biblioteca. Si se
// cambia un texto, hay que cambiar VERSION_TEXTOS y volver a pasarlo por su revisión.

import { leerFecha } from '../fechas';
import { adaptar as hijosDeOtroEscrito } from './aumento-cuota';
import {
  DOMICILIO_ELECTRONICO,
  domicilios,
  avisosDeFechas,
  camposQueFaltan,
  delCodigo,
  hoja,
  lector,
  limpio,
  listaDeDocumentos,
  textoPlano,
  type Armado,
  type AvisoEscrito,
  type Bloque,
  type CampoEscrito,
  type Derivados,
  type EscritoPorBloques,
  type Grupo,
  type NormaCitada,
  type Valores,
} from './bloques';

const VERSION_TEXTOS = '2026-12-28';

// --- Lo que cambia según la provincia ------------------------------------------------

const LOCAL = {
  tasa: 'La tasa de justicia se paga cuando se acuerda la división (art. 9, inc. d, de la Ley 162).',
  ratificacion: 'Algunos juzgados lo piden y otros no: consultá su criterio antes de presentar.',
};

/** Las únicas normas que el escrito puede citar. */
export const NORMAS: Record<string, NormaCitada> = Object.fromEntries(
  [437, 438, 439, 440, 441, 443, 444, 480, 496, 650, 655, 658, 659, 717].map((n) => [`c${n}`, delCodigo(n)]),
);

// --- Datos --------------------------------------------------------------------

export type BloqueId = 'sep' | 'viv' | 'cui' | 'ali' | 'bie' | 'com' | 'gar' | 'rat';
export type Seleccion = Record<BloqueId, boolean>;

const A = 'Cónyuge A';
const B = 'Cónyuge B';
const CUAL = [A, B];
const SI = 'Sí';
const NO = 'No';
const MISMO = 'El mismo para los dos';
const CADA_UNO = 'Uno para cada uno';
const TIENEN = 'Tienen';
const NO_TIENEN = 'No tienen';
const SE_QUEDA = 'Uno se queda';
const NINGUNO = 'Ninguno la pide';
const INDISTINTO = 'Compartido indistinto';
const ALTERNADO = 'Compartido alternado';
const AHORA = 'Se dividen ahora';
const DESPUES = 'Se dividen después';
const NO_HAY = 'No hay bienes';
const SE_ACUERDA = 'Se acuerda una';
const NO_RECLAMAN = 'Ninguno la reclama';

export const CAMPOS: CampoEscrito[] = [
  { clave: 'cliente', grupo: 'a', etiqueta: 'Nombre completo del cónyuge A', marca: 'cónyuge A' },
  { clave: 'documento', grupo: 'a', etiqueta: 'DNI del cónyuge A' },
  { clave: 'domicilio_real', grupo: 'a', etiqueta: 'Domicilio real del cónyuge A' },
  { clave: 'otra_parte', grupo: 'b', etiqueta: 'Nombre completo del cónyuge B', marca: 'cónyuge B' },
  { clave: 'documento_otra', grupo: 'b', etiqueta: 'DNI del cónyuge B' },
  { clave: 'domicilio_otra', grupo: 'b', etiqueta: 'Domicilio real del cónyuge B' },

  { clave: 'patrocinio', grupo: 'letrados', etiqueta: '¿Los patrocina el mismo abogado?', marca: 'si los patrocina el mismo abogado', opciones: [MISMO, CADA_UNO] },
  { clave: 'letrado', grupo: 'letrados', etiqueta: 'Abogado o abogada' },
  { clave: 'matricula', grupo: 'letrados', etiqueta: 'Matrícula' },
  { clave: 'domicilio', grupo: 'letrados', etiqueta: 'Domicilio constituido' },
  { ...DOMICILIO_ELECTRONICO, grupo: 'letrados' },
  { clave: 'letrado_otra', grupo: 'letrados', etiqueta: 'Abogado o abogada del cónyuge B' },
  { clave: 'matricula_otra', grupo: 'letrados', etiqueta: 'Matrícula del abogado del cónyuge B' },
  { clave: 'constituido_otra', grupo: 'letrados', etiqueta: 'Domicilio constituido del cónyuge B' },
  { clave: 'electronico_otra', grupo: 'letrados', etiqueta: 'Domicilio electrónico del cónyuge B (opcional)' },

  { clave: 'matrimonio_fecha', grupo: 'matrimonio', etiqueta: 'Fecha del matrimonio', fecha: true },
  { clave: 'matrimonio_lugar', grupo: 'matrimonio', etiqueta: 'Lugar del matrimonio' },
  { clave: 'separacion_fecha', grupo: 'matrimonio', etiqueta: 'Desde cuándo están separados (si ya lo están)', marca: 'fecha de la separación', fecha: true },
  { clave: 'competencia', grupo: 'matrimonio', etiqueta: 'Quién vive en la ciudad del juzgado', marca: 'quién vive en la ciudad del juzgado', ayuda: 'Alcanza con uno de los dos (art. 717 del Código Civil y Comercial).', opciones: CUAL },
  { clave: 'ciudad', grupo: 'matrimonio', etiqueta: 'Ciudad del juzgado', marca: 'ciudad' },

  { clave: 'hijos_menores', grupo: 'hijos', etiqueta: '¿Tienen hijos menores de edad en común?', marca: 'si tienen hijos menores de edad', opciones: [TIENEN, NO_TIENEN] },
  { clave: 'hijos_como', grupo: 'hijos', etiqueta: 'Cómo nombrarlos en el escrito', marca: 'los hijos', opciones: ['el hijo', 'la hija', 'los hijos', 'las hijas'] },
  { clave: 'hijos', grupo: 'hijos', etiqueta: 'Nombre, DNI y edad de cada uno', marca: 'nombre, DNI y edad de los hijos', ayuda: 'Ej.: Niña Ejemplo, DNI 00.000.000, de 9 años' },

  { clave: 'vivienda_como', grupo: 'viv', etiqueta: 'Qué acuerdan', marca: 'qué acuerdan sobre la vivienda', opciones: [SE_QUEDA, NINGUNO] },
  { clave: 'vivienda_domicilio', grupo: 'viv', etiqueta: 'Dirección de la vivienda familiar' },
  { clave: 'vivienda_para', grupo: 'viv', etiqueta: 'Quién se queda', marca: 'quién se queda en la vivienda', opciones: CUAL },
  { clave: 'vivienda_plazo', grupo: 'viv', etiqueta: 'Por cuánto tiempo', marca: 'plazo de la atribución', ayuda: 'Ej.: cinco años' },
  { clave: 'vivienda_vender', grupo: 'viv', etiqueta: '¿Pactan no venderla sin acuerdo de los dos? (opcional)', ayuda: 'Vale frente a terceros desde que se inscribe en el registro.', opciones: [NO, SI] },
  { clave: 'vivienda_renta', grupo: 'viv', etiqueta: 'Renta por el uso (opcional)', ayuda: 'Monto por mes. Si no la pactan, dejalo vacío.' },

  { clave: 'cuidado_modo', grupo: 'cui', etiqueta: 'Cómo se organiza el cuidado', marca: 'modalidad del cuidado', opciones: [INDISTINTO, ALTERNADO] },
  { clave: 'reside_con', grupo: 'cui', etiqueta: 'Con quién viven de manera principal', marca: 'con quién viven', opciones: CUAL },
  { clave: 'cuidado_dias', grupo: 'cui', etiqueta: 'Días y horarios con el otro progenitor', marca: 'días y horarios', ayuda: 'Ej.: los martes y jueves después de la escuela, y fines de semana por medio' },
  { clave: 'cuidado_periodo', grupo: 'cui', etiqueta: 'Cuánto tiempo con cada uno', marca: 'período con cada progenitor', ayuda: 'Ej.: una semana' },
  { clave: 'cuidado_fechas', grupo: 'cui', etiqueta: 'Cómo se reparten vacaciones, feriados y cumpleaños', marca: 'reparto de vacaciones, feriados y cumpleaños', ayuda: 'Ej.: por mitades y de manera alternada' },

  { clave: 'paga', grupo: 'ali', etiqueta: 'Quién paga la cuota', marca: 'quién paga la cuota', opciones: CUAL },
  { clave: 'cuota', grupo: 'ali', etiqueta: 'Cuota mensual', ayuda: 'Monto o porcentaje. Lo deciden las partes: la app no recomienda uno.' },
  { clave: 'cuota_dia', grupo: 'ali', etiqueta: 'Hasta qué día del mes se paga', marca: 'último día para pagar', ayuda: 'Solo el número. Ej.: 10' },
  { clave: 'cuota_medio', grupo: 'ali', etiqueta: 'Medio de pago', ayuda: 'Ej.: transferencia a la cuenta que abra el juzgado' },
  { clave: 'actualizacion', grupo: 'ali', etiqueta: 'Cómo se actualiza', marca: 'forma de actualización', ayuda: 'Ej.: cada tres meses por el índice de precios al consumidor' },
  { clave: 'extraordinarios', grupo: 'ali', etiqueta: 'Cómo se pagan los gastos extraordinarios', marca: 'reparto de los gastos extraordinarios', ayuda: 'Ej.: por mitades' },

  { clave: 'bienes_como', grupo: 'bie', etiqueta: 'Qué acuerdan', marca: 'qué acuerdan sobre los bienes', opciones: [AHORA, DESPUES, NO_HAY] },
  { clave: 'bienes', grupo: 'bie', etiqueta: 'Cuáles son', marca: 'bienes gananciales', ayuda: 'Uno por renglón, con el dato de registro y el valor', largo: true },
  { clave: 'bienes_a', grupo: 'bie', etiqueta: 'Qué recibe el cónyuge A', marca: 'bienes para el cónyuge A', ayuda: 'Ej.: la vivienda' },
  { clave: 'bienes_b', grupo: 'bie', etiqueta: 'Qué recibe el cónyuge B', marca: 'bienes para el cónyuge B', ayuda: 'Ej.: el automóvil' },
  { clave: 'diferencia', grupo: 'bie', etiqueta: 'Diferencia a pagar (opcional)', ayuda: 'Monto. Solo si uno recibe más que el otro.' },
  { clave: 'diferencia_pago', grupo: 'bie', etiqueta: 'Quién la paga, cómo y en qué plazo', marca: 'quién paga la diferencia, cómo y cuándo', ayuda: 'Ej.: por Cónyuge A, en seis cuotas mensuales' },
  { clave: 'deudas', grupo: 'bie', etiqueta: 'Deudas (opcional)', ayuda: 'Ej.: el préstamo del automóvil. El acuerdo no libera a ninguno frente al acreedor.' },
  { clave: 'deudas_cargo', grupo: 'bie', etiqueta: 'A cargo de quién quedan', marca: 'a cargo de quién quedan las deudas', opciones: CUAL },
  { clave: 'prueba_bienes', grupo: 'bie', etiqueta: 'Documentos de los bienes', marca: 'documentos de los bienes', ayuda: 'Ej.: el título de la vivienda y el informe de dominio' },

  { clave: 'comp_como', grupo: 'com', etiqueta: 'Qué acuerdan', marca: 'qué acuerdan sobre la compensación', opciones: [SE_ACUERDA, NO_RECLAMAN] },
  { clave: 'comp_paga', grupo: 'com', etiqueta: 'Quién la paga', marca: 'quién paga la compensación', opciones: CUAL },
  { clave: 'comp_monto', grupo: 'com', etiqueta: 'Monto', marca: 'monto de la compensación', ayuda: 'Lo deciden las partes: la app no recomienda uno.' },
  { clave: 'comp_pago', grupo: 'com', etiqueta: 'Cómo se paga', marca: 'forma de pago de la compensación', ayuda: 'Ej.: en una vez, o en cuotas hasta diciembre de 2028' },

  { clave: 'gar_que', grupo: 'gar', etiqueta: 'Qué obligación se asegura', marca: 'obligación que se asegura', ayuda: 'Ej.: el pago de la diferencia por los bienes' },
  { clave: 'gar_quien', grupo: 'gar', etiqueta: 'Quién da la garantía', marca: 'quién da la garantía', opciones: CUAL },
  { clave: 'gar_cual', grupo: 'gar', etiqueta: 'Qué garantía ofrece', marca: 'garantía', ayuda: 'Ej.: una hipoteca sobre la vivienda' },

  { clave: 'documentos', grupo: 'docs', etiqueta: 'Otros documentos que se acompañan (opcional)', ayuda: 'Separados con punto y coma. Ej.: certificado de domicilio; recibos de sueldo' },
];

const CAMPO = new Map(CAMPOS.map((c) => [c.clave, c]));

/** Los campos que solo hacen falta con una respuesta: de qué otro campo dependen y cuál es. */
const DEPENDE: Record<string, (v: Valores) => boolean> = {
  ...Object.fromEntries(['letrado_otra', 'matricula_otra', 'constituido_otra', 'electronico_otra'].map((c) => [c, (v: Valores) => v.patrocinio === CADA_UNO])),
  ...Object.fromEntries(['hijos', 'hijos_como'].map((c) => [c, (v: Valores) => v.hijos_menores === TIENEN])),
  ...Object.fromEntries(
    ['vivienda_domicilio', 'vivienda_para', 'vivienda_plazo', 'vivienda_vender', 'vivienda_renta'].map((c) => [c, (v: Valores) => v.vivienda_como === SE_QUEDA]),
  ),
  reside_con: (v) => v.cuidado_modo === INDISTINTO,
  cuidado_dias: (v) => v.cuidado_modo === INDISTINTO,
  cuidado_periodo: (v) => v.cuidado_modo === ALTERNADO,
  ...Object.fromEntries(['bienes', 'bienes_a', 'bienes_b', 'diferencia', 'deudas', 'prueba_bienes'].map((c) => [c, (v: Valores) => v.bienes_como === AHORA])),
  diferencia_pago: (v) => v.bienes_como === AHORA && !!limpio(v, 'diferencia'),
  deudas_cargo: (v) => v.bienes_como === AHORA && !!limpio(v, 'deudas'),
  ...Object.fromEntries(['comp_paga', 'comp_monto', 'comp_pago'].map((c) => [c, (v: Valores) => v.comp_como === SE_ACUERDA])),
};

const campoVisible = (c: CampoEscrito, v: Valores) => DEPENDE[c.clave]?.(v) ?? true;

// --- Bloques --------------------------------------------------------------------

export const BLOQUES: (Bloque & { id: BloqueId })[] = [
  {
    id: 'sep',
    titulo: 'Separación de hecho',
    exige: 'Una separación sin voluntad de unirse, anterior al pedido.',
    prueba: 'Alcanza con que los dos estén de acuerdo en la fecha. Ese acuerdo no perjudica a los terceros de buena fe, como un acreedor.',
    cuandoNo: 'Si se separan ahora. En ese caso la comunidad se extingue con efecto al día de la petición conjunta.',
    fallos: [],
    porque: (v) =>
      leerFecha(v.separacion_fecha ?? '')
        ? 'Define qué bienes se reparten. Conviene revisar qué se compró después de esa fecha.'
        : 'Solo si ya están separados. Cargá la fecha en «El matrimonio».',
  },
  {
    id: 'viv',
    titulo: 'Vivienda',
    exige: 'El convenio debe tratar la vivienda (art. 439).',
    prueba: 'Título o contrato de alquiler.',
    cuandoNo: 'Si ninguno se queda, no lo saques: elegí «Ninguno la pide» y el escrito lo dice.',
    fallos: [],
    porque: () => 'El convenio debe decir qué pasa con la vivienda.',
  },
  {
    id: 'cui',
    titulo: 'Hijos: cuidado y comunicación',
    exige: 'Un plan con lugares, tiempos, responsabilidades, fechas especiales y contacto. Los hijos deben poder participar.',
    prueba: 'Partidas de nacimiento y constancias de la escuela.',
    cuandoNo: 'Si no hay hijos menores de edad.',
    fallos: [],
    porque: porHijos,
  },
  {
    id: 'ali',
    titulo: 'Hijos: alimentos',
    exige: 'Que la cuota guarde relación con las necesidades de los hijos y los recursos de cada uno.',
    prueba: 'Comprobantes de gastos y de ingresos.',
    cuandoNo: 'Si no hay hijos con derecho a alimentos. No se puede renunciar a reclamarlos (art. 539 del Código Civil y Comercial).',
    fallos: [],
    porque: porHijos,
  },
  {
    id: 'bie',
    titulo: 'Bienes',
    exige: 'El convenio debe tratar la distribución de los bienes (art. 439).',
    prueba: 'Títulos, informes de dominio y constancias de las deudas.',
    cuandoNo: `Si no hay bienes, no lo saques: elegí «No hay bienes» y el escrito lo dice. ${LOCAL.tasa}`,
    fallos: [],
    porque: () => 'El convenio debe decir qué pasa con los bienes, aunque se dividan después.',
  },
  {
    id: 'com',
    titulo: 'Compensación económica',
    exige: 'Un desequilibrio manifiesto que empeore la situación de uno y tenga su causa en el matrimonio y su ruptura.',
    prueba: 'Historia laboral de ANSES y bienes de cada uno al inicio y al final.',
    cuandoNo: 'Es incompatible con los alimentos posteriores al divorcio por falta de recursos (art. 434, inc. b, del Código Civil y Comercial).',
    fallos: [],
    porque: () => 'Si el convenio no la trata, el reclamo caduca a los seis meses de la sentencia de divorcio (art. 442).',
  },
  {
    id: 'gar',
    titulo: 'Garantías',
    exige: 'No es obligatorio. El juez puede pedir garantías antes de aprobar el convenio.',
    prueba: 'Los datos del bien o de la persona que garantiza.',
    cuandoNo: 'Si no queda nada pendiente de pagar ni de transferir.',
    fallos: [],
    porque: (v) => (limpio(v, 'diferencia') || v.comp_como === SE_ACUERDA ? 'Queda dinero por pagar: conviene pensarlo.' : 'Solo si queda dinero a pagar en cuotas o un bien a transferir más adelante.'),
  },
  {
    id: 'rat',
    titulo: 'Ratificación en persona',
    exige: 'El Código solo prevé la audiencia (art. 438).',
    prueba: 'No hace falta.',
    cuandoNo: 'Si el juzgado no lo pide.',
    fallos: [],
    porque: () => LOCAL.ratificacion,
  },
];

function porHijos(v: Valores): string {
  if (v.hijos_menores === TIENEN) return 'Tienen hijos menores de edad: el convenio debe tratarlo (art. 439).';
  return v.hijos_menores === NO_TIENEN ? 'No tienen hijos menores de edad.' : 'Solo si tienen hijos menores de edad. Contestalo en «Los hijos».';
}

export function seleccionPropuesta(v: Valores): Seleccion {
  const hijos = v.hijos_menores === TIENEN;
  return { sep: !!leerFecha(v.separacion_fecha ?? ''), viv: true, cui: hijos, ali: hijos, bie: true, com: true, gar: false, rat: false };
}

function gruposDeDatos(s: Seleccion): Grupo[] {
  return [
    { id: 'a', titulo: A },
    { id: 'b', titulo: B },
    { id: 'letrados', titulo: 'Abogados' },
    { id: 'matrimonio', titulo: 'El matrimonio' },
    { id: 'hijos', titulo: 'Los hijos' },
    ...BLOQUES.filter((b) => s[b.id] && b.id !== 'sep' && b.id !== 'rat').map(({ id, titulo }) => ({ id, titulo })),
    { id: 'docs', titulo: 'Otros documentos' },
  ];
}

// --- Armado ---------------------------------------------------------------------

const MONTOS = new Set(['cuota', 'vivienda_renta', 'diferencia', 'comp_monto']);

const UN: Record<string, string> = {
  'el hijo': 'un hijo menor de edad',
  'la hija': 'una hija menor de edad',
  'los hijos': 'hijos menores de edad',
  'las hijas': 'hijas menores de edad',
};
const DERIVADOS: Derivados = {
  tienen: { de: 'hijos_como', armar: (c) => UN[c] ?? c },
  estaran: { de: 'hijos_como', armar: (c) => (/^l[oa]s /.test(c) ? 'Estarán' : 'Estará') },
};

/** El nombre del cónyuge que se eligió en `campo`, o el del otro. */
function conyuge(campo: string, otro = false) {
  return (v: Valores) => {
    if (!v[campo]) return { falta: campo, etiqueta: CAMPO.get(campo)!.marca! };
    const clave = (v[campo] === A) !== otro ? 'cliente' : 'otra_parte';
    const nombre = limpio(v, clave);
    return nombre ? { valor: nombre } : { falta: clave, etiqueta: CAMPO.get(clave)!.marca! };
  };
}

const CALCULADOS = {
  vive: conyuge('competencia'),
  usa_vivienda: conyuge('vivienda_para'),
  reside: conyuge('reside_con'),
  visita: conyuge('reside_con', true),
  pagador: conyuge('paga'),
  deudor: conyuge('deudas_cargo'),
  compensa: conyuge('comp_paga'),
  compensado: conyuge('comp_paga', true),
  garante: conyuge('gar_quien'),
};

const DEL = 'del Código Civil y Comercial';

type Texto = string | { item: string };

function clausula(id: Exclude<BloqueId, 'sep' | 'rat'>, v: Valores): Texto[] {
  switch (id) {
    case 'viv':
      if (v.vivienda_como === NINGUNO) return ['Ninguno de los cónyuges pide que se le atribuya la vivienda.'];
      if (v.vivienda_como !== SE_QUEDA) return ['{{^vivienda_como}}.'];
      return [
        [
          `La vivienda de {{vivienda_domicilio}} se atribuye a {{usa_vivienda}} por {{vivienda_plazo}} ([[c443|art. 443 ${DEL}]]).`,
          ...(v.vivienda_vender === SI ? ['No se podrá vender sin el acuerdo de los dos ([[c444|art. 444 del mismo Código]]).'] : []),
          ...(limpio(v, 'vivienda_renta') ? ['Por el uso se pagará una renta mensual de {{vivienda_renta}} ([[c444|art. 444 del mismo Código]]).'] : []),
        ].join(' '),
      ];
    case 'cui': {
      const modo =
        v.cuidado_modo === INDISTINTO
          ? 'con modalidad indistinta y residencia principal con {{reside}}'
          : v.cuidado_modo === ALTERNADO
            ? 'con modalidad alternada, por períodos de {{cuidado_periodo}} con cada uno'
            : 'con modalidad {{cuidado_modo}}';
      const dias = v.cuidado_modo === INDISTINTO ? ' {{estaran}} con {{visita}} {{cuidado_dias}}.' : '';
      return [
        `El cuidado personal de {{hijos_como}} será compartido, ${modo} ([[c650|art. 650 ${DEL}]]).${dias} Las vacaciones, los feriados y los cumpleaños se repartirán así: {{cuidado_fechas}} ([[c655|art. 655 del mismo Código]]).`,
      ];
    }
    case 'ali':
      return [
        `{{pagador}} pagará una cuota mensual de {{cuota}}, del 1 al {{cuota_dia}} de cada mes, por {{cuota_medio}}. Se actualizará {{actualizacion}}. Los gastos extraordinarios se pagarán {{extraordinarios}} ([[c658|art. 658]] y [[c659|art. 659 ${DEL}]]).`,
      ];
    case 'bie': {
      if (v.bienes_como === NO_HAY) return ['No hay bienes gananciales para dividir.'];
      if (v.bienes_como === DESPUES) return [`Los cónyuges dividirán los bienes gananciales más adelante ([[c496|art. 496 ${DEL}]]).`];
      if (v.bienes_como !== AHORA) return ['{{^bienes_como}}.'];
      const lista = limpio(v, 'bienes').split('\n').map((b) => b.trim().replace(/[.;,]$/, '')).filter(Boolean);
      const reparto = [
        'Se adjudican así: a {{cliente}}, {{bienes_a}}; a {{otra_parte}}, {{bienes_b}}.',
        ...(limpio(v, 'diferencia') ? ['La diferencia de {{diferencia}} se pagará {{diferencia_pago}}.'] : []),
        ...(limpio(v, 'deudas') ? ['Quedan a cargo de {{deudor}} estas deudas: {{deudas}}.'] : []),
      ].join(' ');
      if (lista.length < 2) return [`Son gananciales: {{bienes}}. ${reparto}`];
      return ['Son gananciales:', ...lista.map((item) => ({ item: `${item}.` })), reparto];
    }
    case 'com':
      if (v.comp_como === NO_RECLAMAN) return ['Los cónyuges declaran que ninguno reclama una compensación económica.'];
      if (v.comp_como !== SE_ACUERDA) return ['{{^comp_como}}.'];
      return [`{{compensa}} pagará a {{compensado}} una compensación económica de {{comp_monto}}, {{comp_pago}} ([[c441|art. 441 ${DEL}]]).`];
    case 'gar':
      return [`Para asegurar el cumplimiento de esta obligación: {{gar_que}}, {{garante}} ofrece {{gar_cual}} ([[c440|art. 440 ${DEL}]]).`];
  }
}

export function armarPeticion(v: Valores, s: Seleccion): Armado {
  const dato = lector(v, { campos: CAMPO, montos: MONTOS, derivados: DERIVADOS, calculados: CALCULADOS });
  const { renglones, poner, titulo, lista } = hoja(dato);

  poner('parrafo', 'Señor juez o señora jueza de Familia:');
  const uno = '{{cliente}}, DNI {{documento}}, con domicilio real en {{domicilio_real}}';
  const otro = '{{otra_parte}}, DNI {{documento_otra}}, con domicilio real en {{domicilio_otra}}';
  const patrocinio = 'con el patrocinio de {{letrado}} (matrícula {{matricula}}) y ' + domicilios(v);
  poner(
    'parrafo',
    v.patrocinio === CADA_UNO
      ? `${uno}, ${patrocinio}; y ${otro}, con el patrocinio de {{letrado_otra}} (matrícula {{matricula_otra}}) y ${domicilios(v, 'constituido_otra', 'electronico_otra')}, se presentan y dicen:`
      : `${uno}; y ${otro}; ambos ${patrocinio}, se presentan y dicen:`,
  );

  titulo('PETICIÓN CONJUNTA');
  poner(
    'parrafo',
    `{{cliente}} y {{otra_parte}} solicitan en forma conjunta que se decrete su divorcio ([[c437|art. 437 ${DEL}]]). Acompañan el convenio que regula sus efectos ([[c438|art. 438]] y [[c439|art. 439 del mismo Código]]) y piden que se homologue.`,
  );

  titulo('MATRIMONIO Y COMPETENCIA');
  const hijos =
    v.hijos_menores === TIENEN
      ? 'Tienen {{tienen}}: {{hijos}}, según las partidas que se acompañan.'
      : v.hijos_menores === NO_TIENEN
        ? 'No tienen hijos menores de edad.'
        : '{{^hijos_menores}}.';
  poner(
    'parrafo',
    `Se casaron el {{matrimonio_fecha}} en {{matrimonio_lugar}}, según la partida que se acompaña. ${hijos} El juzgado es competente porque {{vive}} vive en {{ciudad}} ([[c717|art. 717 ${DEL}]]).`,
  );

  if (s.sep) {
    titulo('SEPARACIÓN DE HECHO', 'sep');
    poner(
      'parrafo',
      `Los cónyuges están de acuerdo en que se separaron de hecho el {{separacion_fecha}}, sin voluntad de volver a unirse. Piden que la comunidad de bienes se declare extinguida con efecto a ese día ([[c480|art. 480 ${DEL}]]).`,
      'sep',
    );
  }

  titulo('CONVENIO REGULADOR');
  let n = 0;
  for (const b of BLOQUES) {
    if (b.id === 'sep' || b.id === 'rat' || !s[b.id]) continue;
    poner('subtitulo', `${++n}. ${b.titulo}`, b.id);
    for (const t of clausula(b.id, v)) {
      if (typeof t === 'string') poner('parrafo', t, b.id);
      else poner('item', t.item, b.id);
    }
  }

  if (s.rat) {
    titulo('RATIFICACIÓN', 'rat');
    poner('parrafo', 'Los cónyuges se ponen a disposición del juzgado para ratificar en persona el convenio, en la fecha que se fije.', 'rat');
  }

  titulo('DOCUMENTOS');
  const docs = listaDeDocumentos([
    'partida de matrimonio',
    ...(v.hijos_menores === TIENEN ? ['partidas de nacimiento'] : []),
    ...(s.bie && v.bienes_como === AHORA ? [limpio(v, 'prueba_bienes')] : []),
    ...limpio(v, 'documentos').split(/[;\n]/).map((d) => d.trim()),
  ]);
  poner('parrafo', `Se acompañan los elementos en que se funda el convenio ([[c438|art. 438 ${DEL}]]): ${docs}.`);

  titulo('PETITORIO');
  poner('parrafo', 'Por lo expuesto, los cónyuges solicitan que:');
  lista([
    'Se tenga por presentada la petición conjunta, con su convenio regulador.',
    ...(v.hijos_menores === TIENEN ? ['Se dé intervención al Ministerio Público.'] : []),
    `Se los convoque a la audiencia del [[c438|art. 438 ${DEL}]].`,
    'Se decrete el divorcio.',
    ...(s.sep ? ['Se declare extinguida la comunidad con efecto al {{separacion_fecha}}.'] : []),
    'Se homologue el convenio.',
    'Se inscriba la sentencia en el Registro Civil.',
  ]);
  poner('parrafo', 'Proveer de conformidad, que será justicia.');

  const faltan = camposQueFaltan(renglones);
  if (!v.patrocinio) faltan.push('patrocinio');
  if (s.bie && v.bienes_como === AHORA && !limpio(v, 'prueba_bienes')) faltan.push('prueba_bienes');
  return { sumilla: 'PIDEN DIVORCIO DE COMÚN ACUERDO. PRESENTAN CONVENIO REGULADOR.', renglones, cuerpo: textoPlano(renglones), faltan };
}

// --- Avisos -----------------------------------------------------------------------

export function avisosDeLaPeticion(v: Valores, s: Seleccion, hoy: string): AvisoEscrito[] {
  const avisos = avisosDeFechas(CAMPOS, v);
  const sumar = (grupo: string, texto: string) => avisos.push({ grupo, texto });

  for (const [id, tema] of [
    ['viv', 'la vivienda'],
    ['bie', 'los bienes'],
    ['com', 'la compensación económica'],
  ] as const)
    if (!s[id]) sumar(id, `El convenio debe tratar ${tema} (art. 439). Si no corresponde, conviene decirlo.`);
  for (const id of ['cui', 'ali'] as const) {
    if (v.hijos_menores === TIENEN && !s[id]) sumar(id, 'Tienen hijos menores de edad: el convenio debe tratar este tema (art. 439).');
    if (v.hijos_menores === NO_TIENEN && s[id]) sumar(id, 'Contestaste que no tienen hijos menores de edad.');
  }
  if (s.com && v.comp_como === NO_RECLAMAN) sumar('com', 'Si uno dejó de trabajar o de estudiar por la familia, explicale primero a qué renuncia.');
  if (s.ali && s.cui && v.cuidado_modo === INDISTINTO && v.paga && v.paga === v.reside_con)
    sumar('ali', 'Pusiste que paga la cuota quien vive con los hijos. Revisá si es lo que acordaron.');

  const casados = leerFecha(v.matrimonio_fecha ?? '');
  const separados = leerFecha(v.separacion_fecha ?? '');
  if (casados && casados > hoy) sumar('matrimonio', 'La fecha del matrimonio es posterior a hoy.');
  if (separados && separados > hoy) sumar('matrimonio', 'La fecha de la separación es posterior a hoy.');
  if (casados && separados && separados < casados) sumar('matrimonio', 'La separación es anterior al matrimonio: revisá las fechas.');
  return avisos;
}

/**
 * La demanda de divorcio nombra a los cónyuges como «quien pide» y «el otro», y propone
 * lo que acá se acuerda. De los otros escritos del caso solo se toman los hijos y el domicilio.
 */
export function adaptar(otro: Valores): Valores {
  const { hijos = '', hijos_como = '' } = hijosDeOtroEscrito(otro);
  const base: Valores = {
    hijos: hijos.replace(/^((un|una|dos|tres|cuatro) )?hij[oa]s?[,:]? /i, ''),
    hijos_como,
    hijos_menores: otro.hijos_menores ?? '',
    domicilio_otra: otro.domicilio_otra ?? '',
  };
  if (!limpio(otro, 'matrimonio_fecha')) return base;
  const quien = (c: string) => (otro[c] ? (otro[c] === 'Quien pide el divorcio' ? A : B) : '');
  const mismos = ['matrimonio_fecha', 'matrimonio_lugar', 'separacion_fecha', 'vivienda_domicilio', 'vivienda_plazo', 'cuidado_dias', 'cuidado_fechas', 'cuota', 'actualizacion', 'bienes', 'prueba_bienes'];
  return {
    ...base,
    ...Object.fromEntries(mismos.map((c) => [c, otro[c] ?? ''])),
    vivienda_para: quien('vivienda_para'),
    reside_con: quien('reside_con'),
    cuidado_modo: otro.reside_con ? INDISTINTO : '',
    paga: quien('paga'),
    bienes_como: otro.hay_bienes === NO_HAY || otro.regimen === 'Eligieron la separación de bienes' ? NO_HAY : '',
  };
}

export const DIVORCIO_CONJUNTO: EscritoPorBloques = {
  modelo: 'divorcio-conjunto-bloques',
  titulo: 'Divorcio de común acuerdo por bloques',
  nombre: 'Divorcio de común acuerdo',
  detalle: 'Para Tierra del Fuego, cuando lo piden los dos cónyuges y ya acordaron el convenio. No usa IA.',
  siempre: 'petición conjunta, matrimonio y competencia, documentos y petitorio',
  version: VERSION_TEXTOS,
  validado: true,
  normas: NORMAS,
  campos: CAMPOS,
  inicial: { patrocinio: MISMO },
  bloques: BLOQUES,
  campoVisible,
  grupos: (s) => gruposDeDatos(s as Seleccion),
  tomaDatosDe: ['divorcio-demanda-bloques', 'alim-demanda-bloques', 'cuidado-demanda-bloques'],
  adaptar,
  opcionales: ['docs'],
  propuesta: seleccionPropuesta,
  armar: (v, s) => armarPeticion(v, s as Seleccion),
  avisos: (v, s, hoy) => avisosDeLaPeticion(v, s as Seleccion, hoy),
};
