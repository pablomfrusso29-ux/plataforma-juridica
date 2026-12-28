// Cobro de cuotas alimentarias ya fijadas que no se pagaron, por bloques: liquidación,
// intimación y, si no paga, embargo. Se presenta en el mismo expediente.
//
// Lo que depende de la provincia (código procesal, registro de deudores, tasa) está junto
// en LOCAL: para otra provincia se cambia esa parte y el resto sigue igual.
//
// Pablo leyó y aprobó los textos el 28/12/2026. Las normas se cotejaron ese día con la
// Biblioteca. Si se cambia un texto, hay que cambiar VERSION_TEXTOS y volver a pasarlo
// por su revisión.

import { leerFecha } from '../fechas';
import {
  avisosDeFechas,
  camposQueFaltan,
  deLaLey,
  delCodigo,
  escribirMonto,
  hoja,
  lector,
  leerMonto,
  limpio,
  listaDeDocumentos,
  textoPlano,
  type Armado,
  type AvisoEscrito,
  type Bloque,
  type CampoEscrito,
  type Dato,
  type EscritoPorBloques,
  type Grupo,
  type NormaCitada,
  type Valores,
} from './bloques';
import { liquidar, mesesEnTexto, renglonDeCuota } from './liquidacion';

const VERSION_TEXTOS = '2026-12-28';

// --- Lo que cambia según la provincia ------------------------------------------------

const LOCAL = {
  normas: {
    l147_437_1: deLaLey(147, 437, '.1'),
    l147_438_2: deLaLey(147, 438, '.2'),
    l147_470: deLaLey(147, 470),
    l147_596: deLaLey(147, 596),
    l531_3: deLaLey(531, 3, ', inc. a'),
    l531_4: deLaLey(531, 4),
  },
  plazo: 'dentro de cinco días',
  intimacion: '[[l147_596|art. 596 de la Ley provincial 147]]',
  embargo: '[[l147_437_1|art. 437.1]] y [[l147_596|art. 596 de la Ley provincial 147]]',
  inhibicion: '[[l147_470|art. 470 de la Ley provincial 147]]',
  registro: '[[l531_3|art. 3, inc. a]], y [[l531_4|art. 4 de la Ley provincial 531]]',
  traslado: 'Se tenga por practicada la liquidación y se corra traslado por cinco días ([[l147_438_2|art. 438.2 de la Ley provincial 147]]).',
  exigeRegistro:
    'Tres cuotas seguidas, o cinco alternadas dentro de veinticuatro meses, totales o parciales. Los alimentos tienen que estar fijados u homologados por sentencia firme. La inscripción solo se hace por orden judicial.',
  detalle: 'Para Tierra del Fuego, cuando ya hay una cuota fijada por sentencia o convenio homologado. Está exento de la tasa de justicia (art. 13, inc. n, de la Ley 162). No usa IA.',
  falloIntereses:
    'Los intereses corren desde que venció cada cuota, sobre los montos ya actualizados, y se descuenta lo pagado (Cámara de Apelaciones, Río Grande, expte. 11287/2025, 02/07/2025).',
};

/** Las únicas normas que el escrito puede citar. */
export const NORMAS: Record<string, NormaCitada> = {
  ...Object.fromEntries([550, 551, 552, 553].map((n) => [`c${n}`, delCodigo(n)])),
  ...LOCAL.normas,
};

// --- Datos --------------------------------------------------------------------

export type BloqueId = 'emb' | 'des' | 'reg' | 'med';
export type Seleccion = Record<BloqueId, boolean>;

const SI = 'Sí';
const NO = 'No';

export const CAMPOS: CampoEscrito[] = [
  { clave: 'caratula', grupo: 'expediente', etiqueta: 'Carátula', marca: 'carátula del expediente' },
  { clave: 'numero', grupo: 'expediente', etiqueta: 'Número', marca: 'número del expediente', ayuda: 'Se presenta donde se fijó la cuota.' },

  { clave: 'cliente', grupo: 'partes', etiqueta: 'Quién reclama', marca: 'quien reclama' },
  { clave: 'documento', grupo: 'partes', etiqueta: 'DNI de quien reclama' },
  { clave: 'domicilio_real', grupo: 'partes', etiqueta: 'Domicilio real de quien reclama' },
  { clave: 'otra_parte', grupo: 'partes', etiqueta: 'El otro progenitor (nombre completo)', marca: 'el otro progenitor' },
  { clave: 'letrado', grupo: 'partes', etiqueta: 'Abogado o abogada' },
  { clave: 'matricula', grupo: 'partes', etiqueta: 'Matrícula' },
  { clave: 'domicilio', grupo: 'partes', etiqueta: 'Domicilio constituido' },

  { clave: 'cuota_actual', grupo: 'vigente', etiqueta: 'Cuota fijada', ayuda: 'Monto o porcentaje' },
  { clave: 'vig_origen', grupo: 'vigente', etiqueta: 'Dónde se fijó', marca: 'dónde se fijó la cuota', opciones: ['sentencia', 'convenio homologado'] },
  { clave: 'vig_fecha', grupo: 'vigente', etiqueta: 'Cuándo se fijó', marca: 'fecha en que se fijó la cuota', fecha: true },
  { clave: 'vig_actualiza', grupo: 'vigente', etiqueta: '¿Se actualiza?', marca: 'si la cuota se actualiza', opciones: [NO, SI] },
  { clave: 'vig_como', grupo: 'vigente', etiqueta: 'Cómo se actualiza', marca: 'cómo se actualiza', ayuda: 'Ej.: cada tres meses, por el índice de precios al consumidor' },
  { clave: 'pago_como', grupo: 'vigente', etiqueta: 'Cuándo y cómo debía pagarse', marca: 'cuándo y cómo debía pagarse', ayuda: 'Ej.: del 1 al 10 de cada mes, por depósito en la cuenta del expediente' },

  { clave: 'cuotas', grupo: 'liquidacion', etiqueta: 'Cuotas que se deben', marca: 'cuotas que se deben', ayuda: 'La cuota va ya actualizada. Los saldos y la suma se calculan solos.', planilla: true },
  { clave: 'prueba_pagos', grupo: 'liquidacion', etiqueta: 'De dónde surge que no pagó', marca: 'prueba de la falta de pago', ayuda: 'Ej.: los movimientos de la cuenta' },
  { clave: 'intereses', grupo: 'liquidacion', etiqueta: 'Intereses ($)', marca: 'intereses', ayuda: `Los calculás vos: la app no tiene las tasas. ${LOCAL.falloIntereses}` },
  { clave: 'intereses_hasta', grupo: 'liquidacion', etiqueta: 'Calculados hasta', marca: 'fecha hasta la que se calcularon los intereses', fecha: true },
  { clave: 'tasa', grupo: 'liquidacion', etiqueta: 'Tasa que se usó', marca: 'tasa de interés', ayuda: 'El Código manda usar la más alta que cobran los bancos, y el juez puede sumarle otra (art. 552). Ej.: activa del Banco de Tierra del Fuego' },

  { clave: 'emb_conoce', grupo: 'emb', etiqueta: '¿Se conocen bienes o ingresos para embargar?', marca: 'si se conocen bienes para embargar', opciones: [SI, NO] },
  { clave: 'emb_bienes', grupo: 'emb', etiqueta: 'Qué se embarga', marca: 'qué se embarga', ayuda: 'Ej.: el automóvil dominio AA000AA. El porcentaje del sueldo lo fija el juez.' },

  { clave: 'empleador', grupo: 'des', etiqueta: 'Empleador', ayuda: 'Nombre y domicilio' },

  { clave: 'med_atrasos', grupo: 'med', etiqueta: 'Atrasos o intimaciones anteriores', marca: 'atrasos o intimaciones anteriores', ayuda: 'Ej.: ya fue intimado en marzo y en julio de 2026' },
  { clave: 'med_medida', grupo: 'med', etiqueta: 'Qué medida se pide', marca: 'medida que se pide', ayuda: 'Sigue a «se pide». Ej.: que se suspenda su licencia deportiva' },
  { clave: 'med_motivo', grupo: 'med', etiqueta: 'Por qué es razonable', marca: 'por qué la medida es razonable', ayuda: 'Ej.: no afecta su trabajo y lo mueve a cumplir' },

  { clave: 'documentos', grupo: 'docs', etiqueta: 'Otros documentos que se acompañan (opcional)', ayuda: 'Separados con punto y coma. Ej.: informe de dominio; intimaciones anteriores' },
];

const CAMPO = new Map(CAMPOS.map((c) => [c.clave, c]));

function campoVisible(c: CampoEscrito, v: Valores): boolean {
  if (c.clave === 'vig_como') return v.vig_actualiza === SI;
  if (c.clave === 'emb_bienes') return v.emb_conoce !== NO;
  return true;
}

// --- Bloques --------------------------------------------------------------------

export const BLOQUES: (Bloque & { id: BloqueId })[] = [
  {
    id: 'emb',
    titulo: 'Embargo',
    exige: 'Una liquidación aprobada y una intimación que no se cumplió dentro del quinto día.',
    prueba: 'Informe del empleador, informes de dominio o datos de la cuenta.',
    cuandoNo: 'Si solo se quiere la intimación. Si no se conocen bienes, no lo saques: el escrito pide la inhibición general.',
    fallos: [],
    porque: () => 'Es lo que sigue si no paga después de la intimación.',
  },
  {
    id: 'des',
    titulo: 'Descuento directo del sueldo',
    exige: 'Sirve para asegurar las cuotas futuras.',
    prueba: 'Recibo de sueldo o informe del empleador.',
    cuandoNo: 'Si no tiene empleo registrado o si la retención ya está ordenada.',
    fallos: [],
    porque: () => 'Solo si tiene un empleo registrado.',
  },
  {
    id: 'reg',
    titulo: 'Registro de Deudores Alimentarios',
    exige: LOCAL.exigeRegistro,
    prueba: 'La liquidación y la sentencia o la homologación.',
    cuandoNo: 'Si todavía no se llega a esa cantidad de cuotas.',
    fallos: [],
    porque: (v) => {
      const l = liquidar(v.cuotas);
      if (!l.impagas.length) return 'Se propone sola si la liquidación llega a la cantidad de cuotas que pide la ley.';
      return l.paraRegistro ? 'Con las cuotas cargadas se llega a la cantidad que pide la ley.' : 'Con las cuotas cargadas todavía no se llega a la cantidad que pide la ley.';
    },
  },
  {
    id: 'med',
    titulo: 'Otras medidas para que cumpla',
    exige: 'Un incumplimiento reiterado y una medida razonable. La ley no trae una lista.',
    prueba: 'Intimaciones y liquidaciones anteriores.',
    cuandoNo: 'Si es el primer atraso o si la medida le impide trabajar.',
    fallos: [],
    porque: () => 'Solo si el incumplimiento es reiterado.',
  },
];

export function seleccionPropuesta(v: Valores): Seleccion {
  return { emb: true, des: false, reg: liquidar(v.cuotas).paraRegistro, med: false };
}

function gruposDeDatos(s: Seleccion): Grupo[] {
  return [
    { id: 'expediente', titulo: 'El expediente' },
    { id: 'partes', titulo: 'Las partes y el abogado' },
    { id: 'vigente', titulo: 'La cuota fijada' },
    { id: 'liquidacion', titulo: 'La liquidación' },
    ...BLOQUES.filter((b) => s[b.id] && b.id !== 'reg').map(({ id, titulo }) => ({ id, titulo })),
    { id: 'docs', titulo: 'Otros documentos' },
  ];
}

// --- Armado ---------------------------------------------------------------------

const MONTOS = new Set(['cuota_actual', 'intereses']);

const falta = (clave: string): Dato => ({ falta: clave, etiqueta: CAMPO.get(clave)!.marca! });

/** Un renglón sin entender deja la cuenta abierta: no se muestra una suma que no cierra. */
const conCuenta = (f: (l: ReturnType<typeof liquidar>, v: Valores) => Dato) => (v: Valores) => {
  const l = liquidar(v.cuotas);
  return l.impagas.length && !l.incompletas ? f(l, v) : falta('cuotas');
};

const CALCULADOS: Record<string, (v: Valores) => Dato> = {
  capital: conCuenta((l) => ({ valor: escribirMonto(l.capital) })),
  total: conCuenta((l, v) => {
    const intereses = leerMonto(v.intereses ?? '');
    return intereses === null ? falta('intereses') : { valor: escribirMonto(l.capital + intereses) };
  }),
  intereses: (v) => {
    const n = leerMonto(v.intereses ?? '');
    return n === null ? falta('intereses') : { valor: escribirMonto(n) };
  },
  que_no_pago: conCuenta(({ impagas }) => {
    const nada = impagas.filter((c) => c.pagado === 0).map((c) => c.orden);
    const parte = impagas.filter((c) => c.pagado > 0).map((c) => c.orden);
    const cuotas = (o: number[]) => `${new Set(o).size > 1 ? 'las cuotas' : 'la cuota'} de ${mesesEnTexto(o)}`;
    return { valor: [nada.length && `no pagó ${cuotas(nada)}`, parte.length && `pagó solo en parte ${cuotas(parte)}`].filter(Boolean).join(', y ') };
  }),
  cuantas: conCuenta(({ impagas, seguidas, paraRegistro }) => {
    const n = impagas.length;
    const como = seguidas === n && n > 1 ? ' consecutivas' : seguidas >= 3 ? `, ${seguidas} de ellas consecutivas` : paraRegistro ? ' alternadas' : '';
    return { valor: `${n} ${n === 1 ? 'cuota' : 'cuotas'}${como}` };
  }),
};

const DEL = 'del Código Civil y Comercial';

export function armarLiquidacion(v: Valores, s: Seleccion): Armado {
  const { renglones, poner, titulo, lista } = hoja(lector(v, { campos: CAMPO, montos: MONTOS, derivados: {}, calculados: CALCULADOS }));
  const cuenta = liquidar(v.cuotas);
  const sinBienes = v.emb_conoce === NO;
  const medida = sinBienes ? 'la inhibición general para vender o gravar bienes' : 'el embargo';

  poner('parrafo', 'Señor juez o señora jueza de Familia:');
  poner(
    'parrafo',
    '{{cliente}}, DNI {{documento}}, con domicilio real en {{domicilio_real}}, con el patrocinio de {{letrado}} (matrícula {{matricula}}) y domicilio constituido en {{domicilio}}, se presenta y dice:',
  );

  titulo('OBJETO');
  poner(
    'parrafo',
    `En el expediente «{{caratula}}», número {{numero}}, {{cliente}} practica liquidación de las cuotas alimentarias que {{otra_parte}} no pagó. Pide que se intime a esa parte a pagar {{total}} ${LOCAL.plazo}${s.emb ? ` y, si no lo hace, que se ordene ${medida}` : ''} (${LOCAL.intimacion}).`,
  );

  titulo('LA CUOTA Y EL INCUMPLIMIENTO');
  const actualiza = v.vig_actualiza === SI ? ', con actualización {{vig_como}},' : v.vig_actualiza === NO ? ', sin actualización,' : ', {{vig_actualiza}},';
  poner(
    'parrafo',
    `La cuota se fijó en {{cuota_actual}}${actualiza} por {{vig_origen}} del {{vig_fecha}}. Debía pagarse {{pago_como}}. {{otra_parte}} {{que_no_pago}}, según surge de {{prueba_pagos}}.`,
  );

  titulo('LIQUIDACIÓN');
  poner('parrafo', cuenta.impagas.length ? 'Se deben estas cuotas:' : 'Se deben estas cuotas: {{cuotas}}.');
  for (const c of cuenta.impagas) poner('item', renglonDeCuota(c));
  poner(
    'parrafo',
    `El capital suma {{capital}}. Los intereses suman {{intereses}}, calculados desde el vencimiento de cada cuota hasta el {{intereses_hasta}}, con la tasa {{tasa}} ([[c552|art. 552 ${DEL}]]). El total es de {{total}}.`,
  );

  if (s.emb) {
    titulo(sinBienes ? 'INHIBICIÓN GENERAL' : 'EMBARGO', 'emb');
    poner(
      'parrafo',
      v.emb_conoce === SI
        ? `Si no paga en el plazo de la intimación, se pide el embargo de {{emb_bienes}} hasta cubrir {{total}}, más lo que se calcule para intereses y costas (${LOCAL.embargo}).`
        : sinBienes
          ? `Si no paga en el plazo de la intimación, se pide la inhibición general para vender o gravar bienes, porque no se conocen bienes para embargar (${LOCAL.inhibicion}).`
          : 'Si no paga en el plazo de la intimación, {{emb_conoce}}.',
      'emb',
    );
  }
  if (s.des) {
    titulo('DESCUENTO DIRECTO DEL SUELDO', 'des');
    poner(
      'parrafo',
      `Para asegurar las cuotas futuras, se pide que {{empleador}} descuente la cuota del sueldo de {{otra_parte}} y la deposite en la cuenta del expediente ([[c550|art. 550 ${DEL}]]). Si no cumple la orden, responde por la deuda en forma solidaria ([[c551|art. 551 del mismo Código]]).`,
      'des',
    );
  }
  if (s.reg) {
    titulo('REGISTRO DE DEUDORES ALIMENTARIOS', 'reg');
    poner('parrafo', `{{otra_parte}} adeuda {{cuantas}}. Por eso se pide que se ordene su inscripción en el Registro de Deudores Alimentarios Morosos (${LOCAL.registro}).`, 'reg');
  }
  if (s.med) {
    titulo('MEDIDAS PARA ASEGURAR EL CUMPLIMIENTO', 'med');
    poner('parrafo', `El incumplimiento es reiterado: {{med_atrasos}}. Por eso se pide {{med_medida}}, que es razonable porque {{med_motivo}} ([[c553|art. 553 ${DEL}]]).`, 'med');
  }

  titulo('PRUEBA');
  const docs = listaDeDocumentos([
    v.vig_origen === 'convenio homologado' ? 'copia del convenio homologado' : v.vig_origen ? 'copia de la sentencia' : '',
    limpio(v, 'prueba_pagos'),
    'planilla de intereses',
    ...limpio(v, 'documentos').split(/[;\n]/).map((d) => d.trim()),
  ]);
  poner('parrafo', `Se acompaña: ${docs}.`);

  titulo('PETITORIO');
  poner('parrafo', 'Por lo expuesto, se solicita que:');
  lista([
    LOCAL.traslado,
    `Se la apruebe y se intime a {{otra_parte}} a pagar {{total}} ${LOCAL.plazo}.`,
    ...(s.emb ? [`Si no paga, se ordene ${medida}.`] : []),
    ...(s.des ? ['Se ordene el descuento directo del sueldo.'] : []),
    ...(s.reg ? ['Se ordene la inscripción en el Registro de Deudores Alimentarios Morosos.'] : []),
    ...(s.med ? ['Se disponga {{med_medida}}.'] : []),
    'Se impongan las costas a {{otra_parte}}.',
  ]);
  poner('parrafo', 'Proveer de conformidad, que será justicia.');

  return {
    sumilla: `PRACTICA LIQUIDACIÓN DE CUOTAS ALIMENTARIAS. PIDE INTIMACIÓN${s.emb ? (sinBienes ? ' E INHIBICIÓN GENERAL' : ' Y EMBARGO') : ''}.`,
    renglones,
    cuerpo: textoPlano(renglones),
    faltan: camposQueFaltan(renglones),
  };
}

// --- Avisos -----------------------------------------------------------------------

export function avisosDeLaLiquidacion(v: Valores, s: Seleccion, hoy: string): AvisoEscrito[] {
  const avisos = avisosDeFechas(CAMPOS, v);
  const sumar = (grupo: string, texto: string) => avisos.push({ grupo, texto });
  const { impagas, incompletas, repetidas, deMas, paraRegistro } = liquidar(v.cuotas);

  if (incompletas) sumar('liquidacion', `${incompletas === 1 ? 'Hay un renglón' : `Hay ${incompletas} renglones`} sin completar o con un dato que no se entiende. El mes va como mm/aaaa.`);
  if (repetidas) sumar('liquidacion', 'Hay un mes repetido en la planilla.');
  if (deMas) sumar('liquidacion', 'En un mes lo pagado supera la cuota. Ese renglón no se cuenta ni se descuenta de los otros meses.');
  if (limpio(v, 'intereses') && leerMonto(v.intereses) === null) sumar('liquidacion', 'Los intereses tienen que ser un monto en pesos.');

  const esteMes = Number(hoy.slice(0, 4)) * 12 + Number(hoy.slice(5, 7)) - 1;
  if (impagas.some((c) => c.orden > esteMes)) sumar('liquidacion', 'Hay cuotas de meses que todavía no llegaron.');
  const fijada = leerFecha(v.vig_fecha ?? '');
  if (fijada && fijada > hoy) sumar('vigente', 'La fecha en que se fijó la cuota es posterior a hoy.');
  const viejas = impagas.filter((c) => c.orden <= esteMes - 24).length;
  if (viejas) {
    sumar(
      'liquidacion',
      `${viejas === 1 ? 'Una cuota tiene' : `${viejas} cuotas tienen`} dos años o más: pueden plantear la prescripción (art. 2562, inc. c, del Código Civil y Comercial). El plazo se suspende entre padres e hijos mientras dura la responsabilidad parental (art. 2543, inc. c).`,
    );
  }
  if (s.reg && impagas.length && !paraRegistro) sumar('reg', 'La ley pide tres cuotas seguidas, o cinco alternadas dentro de veinticuatro meses. Con las cargadas no se llega.');
  return avisos;
}

/** Del pedido de aumento toma la cuota que estaba vigente; del divorcio de común acuerdo, la convenida. */
export function adaptar(otro: Valores): Valores {
  if (otro.cuota_medio) {
    return {
      cuota_actual: limpio(otro, 'cuota'),
      vig_origen: 'convenio homologado',
      vig_actualiza: otro.actualizacion ? SI : '',
      vig_como: limpio(otro, 'actualizacion'),
      pago_como: otro.cuota_dia ? `del 1 al ${limpio(otro, 'cuota_dia')} de cada mes, por ${limpio(otro, 'cuota_medio')}` : '',
    };
  }
  return Object.fromEntries(['caratula', 'numero', 'cuota_actual', 'vig_origen', 'vig_fecha', 'vig_actualiza', 'vig_como'].map((c) => [c, otro[c] ?? '']));
}

export const CUOTAS_IMPAGAS: EscritoPorBloques = {
  modelo: 'alim-impagas-bloques',
  titulo: 'Cobro de cuotas alimentarias impagas por bloques',
  nombre: 'Cobro de cuotas impagas',
  detalle: LOCAL.detalle,
  siempre: 'objeto, cuota e incumplimiento, liquidación, intimación, prueba y petitorio',
  enExpediente: true,
  version: VERSION_TEXTOS,
  validado: true,
  normas: NORMAS,
  campos: CAMPOS,
  bloques: BLOQUES,
  campoVisible,
  grupos: (s) => gruposDeDatos(s as Seleccion),
  tomaDatosDe: ['alim-aumento-bloques', 'divorcio-conjunto-bloques'],
  adaptar,
  opcionales: ['docs'],
  propuesta: seleccionPropuesta,
  armar: (v, s) => armarLiquidacion(v, s as Seleccion),
  avisos: (v, s, hoy) => avisosDeLaLiquidacion(v, s as Seleccion, hoy),
};
