// Autorización para que un hijo menor de edad salga del país, para Tierra del
// Fuego: la nota al otro progenitor, que es optativa, y el pedido al juez.
//
// Pablo leyó y aprobó los textos el 28/12/2026, y confirmó que los juzgados no piden
// necesariamente la nota previa. Las normas se cotejaron ese día con la Biblioteca.
// Si se cambia un texto, hay que cambiar VERSION_TEXTOS y volver a pasarlo por su
// revisión.

import { diasEntre, hoyISO, leerFecha } from '../fechas';
import {
  avisosDeFechas,
  CAMPOS_PRUEBA,
  camposQueFaltan,
  deLaLey,
  delCodigo,
  edadEn,
  hoja,
  lector,
  limpio,
  pruebaOfrecida,
  pruebaVisible,
  textoPlano,
  type Armado,
  type AvisoEscrito,
  type Bloque,
  type CampoEscrito,
  type Dato,
  type Derivados,
  type EscritoPorBloques,
  type Grupo,
  type NormaCitada,
  type Valores,
} from './bloques';

const VERSION_TEXTOS = '2026-12-28';

/** Si el caso, por su materia o su título, es de un viaje. */
export const esDeViaje = (caso: { titulo: string; materia: string | null }) =>
  /\bviaj|\bsali(r|da) del pa[ií]s/i.test(`${caso.materia ?? ''} ${caso.titulo}`);

/** Las únicas normas que los dos escritos pueden citar. */
export const NORMAS: Record<string, NormaCitada> = {
  c642: delCodigo(642),
  c645: delCodigo(645),
  c645c: delCodigo(645, ', inc. c'),
  c706: delCodigo(706, ', inc. c'),
  c707: delCodigo(707),
  c716: delCodigo(716),
  l147_159: deLaLey(147, 159),
  l147_165: deLaLey(147, 165),
};

// --- Datos --------------------------------------------------------------------

export type BloqueId = 'con' | 'amp' | 'urg';
export type Seleccion = Record<BloqueId, boolean>;

const SALE = 'Sale del país';
const CRUZA = 'Va por tierra y cruza Chile';
const NO_SALE = 'No sale del país';
const SE_NEGO = 'Se negó';
const NO_CONTESTO = 'No contestó';
const NO_SE_SABE = 'No se sabe dónde está';

const VIAJE: CampoEscrito[] = [
  {
    clave: 'recorrido',
    grupo: 'viaje',
    etiqueta: '¿El viaje sale del país?',
    marca: 'si el viaje sale del país',
    ayuda: 'Por tierra, desde la isla al resto del país se cruza Chile.',
    opciones: [SALE, CRUZA, NO_SALE],
  },
  { clave: 'destino', grupo: 'viaje', etiqueta: 'Destino', ayuda: 'Ej.: Santiago, Chile' },
  { clave: 'salida', grupo: 'viaje', etiqueta: 'Fecha de salida', fecha: true },
  { clave: 'regreso', grupo: 'viaje', etiqueta: 'Fecha de regreso', fecha: true },
  { clave: 'acompana', grupo: 'viaje', etiqueta: 'Con quién viaja', marca: 'quién acompaña', ayuda: 'Ej.: su madre' },
  { clave: 'motivo', grupo: 'viaje', etiqueta: 'Motivo del viaje', ayuda: 'Ej.: vacaciones, estudio, salud o visita familiar' },
  { clave: 'alojamiento', grupo: 'viaje', etiqueta: 'Dónde se aloja', marca: 'domicilio donde se aloja' },
];

const HIJO_COMO: CampoEscrito = { clave: 'hijo_como', grupo: 'hijo', etiqueta: 'Cómo nombrarlo en el escrito', marca: 'el hijo o la hija', opciones: ['el hijo', 'la hija'] };

export const CAMPOS_NOTA: CampoEscrito[] = [
  { clave: 'cliente', grupo: 'partes', etiqueta: 'Quién manda la nota (nombre completo)', marca: 'quien manda la nota' },
  { clave: 'documento', grupo: 'partes', etiqueta: 'DNI de quien manda la nota' },
  { clave: 'otra_parte', grupo: 'partes', etiqueta: 'El otro progenitor (nombre completo)', marca: 'el otro progenitor' },
  { clave: 'hijo', grupo: 'hijo', etiqueta: 'Nombre completo del hijo o la hija' },
  HIJO_COMO,
  ...VIAJE,
  { clave: 'nota_lugar', grupo: 'nota', etiqueta: 'Ciudad y fecha de la nota', ayuda: 'Ej.: Ushuaia, 4 de enero de 2027' },
  { clave: 'contacto_medio', grupo: 'nota', etiqueta: 'Cómo se puede comunicar durante el viaje', marca: 'medio de comunicación', ayuda: 'Ej.: videollamada' },
  { clave: 'autoriza_ante', grupo: 'nota', etiqueta: 'Ante quién puede autorizar', marca: 'escribano o autoridad habilitada', ayuda: 'Ej.: un escribano o el consulado argentino' },
  { clave: 'limite', grupo: 'nota', etiqueta: 'Hasta cuándo puede autorizar', marca: 'fecha límite', fecha: true },
];

export const CAMPOS: CampoEscrito[] = [
  { clave: 'cliente', grupo: 'partes', etiqueta: 'Quién pide la autorización', marca: 'quien pide la autorización' },
  { clave: 'documento', grupo: 'partes', etiqueta: 'DNI de quien pide' },
  { clave: 'domicilio_real', grupo: 'partes', etiqueta: 'Domicilio real de quien pide' },
  { clave: 'otra_parte', grupo: 'partes', etiqueta: 'El otro progenitor (nombre completo)', marca: 'el otro progenitor' },
  { clave: 'domicilio_otra', grupo: 'partes', etiqueta: 'Domicilio del otro progenitor' },
  { clave: 'letrado', grupo: 'partes', etiqueta: 'Abogado o abogada' },
  { clave: 'matricula', grupo: 'partes', etiqueta: 'Matrícula' },
  { clave: 'domicilio', grupo: 'partes', etiqueta: 'Domicilio constituido' },

  { clave: 'hijo', grupo: 'hijo', etiqueta: 'Nombre completo del hijo o la hija' },
  { clave: 'hijo_dni', grupo: 'hijo', etiqueta: 'DNI del hijo o la hija' },
  HIJO_COMO,
  { clave: 'nacimiento', grupo: 'hijo', etiqueta: 'Fecha de nacimiento', ayuda: 'Desde los 13 años hace falta su consentimiento expreso.', fecha: true },
  { clave: 'ciudad', grupo: 'hijo', etiqueta: 'Ciudad donde vive', ayuda: 'Define el juzgado competente (art. 716 del Código Civil y Comercial).' },
  { clave: 'prueba_opinion', grupo: 'hijo', etiqueta: 'Con qué se prueba su consentimiento', marca: 'prueba de su consentimiento', ayuda: 'Ej.: la nota que firmó' },

  ...VIAJE,
  { clave: 'prueba_viaje', grupo: 'viaje', etiqueta: 'Con qué se prueba', marca: 'prueba del viaje', ayuda: 'Ej.: la reserva de los pasajes de ida y vuelta' },

  { clave: 'consentimiento', grupo: 'consentimiento', etiqueta: '¿Qué pasó con el otro progenitor?', marca: 'por qué falta el consentimiento', opciones: [SE_NEGO, NO_CONTESTO, NO_SE_SABE] },
  { clave: 'negativa_fecha', grupo: 'consentimiento', etiqueta: 'Cuándo se negó', marca: 'fecha de la negativa', fecha: true },
  { clave: 'negativa_motivo', grupo: 'consentimiento', etiqueta: 'Qué motivo dio', marca: 'motivo que dio', ayuda: 'Ej.: no está de acuerdo con el destino' },
  { clave: 'pedido_fecha', grupo: 'consentimiento', etiqueta: 'Cuándo se le pidió', marca: 'fecha del pedido', ayuda: 'Por carta documento u otro medio fehaciente.', fecha: true },
  { clave: 'gestiones', grupo: 'consentimiento', etiqueta: 'Cómo se lo buscó', marca: 'gestiones para encontrarlo', ayuda: 'Ej.: consultas a su familia y a su último empleador' },
  { clave: 'prueba_consentimiento', grupo: 'consentimiento', etiqueta: 'Con qué se prueba', marca: 'prueba de la falta de consentimiento', ayuda: 'Ej.: los mensajes, o la nota y su constancia de entrega' },

  { clave: 'beneficio', grupo: 'interes', etiqueta: 'Qué le aporta el viaje', marca: 'beneficio concreto', ayuda: 'Ej.: pasar las fiestas con sus abuelos' },
  { clave: 'prueba_beneficio', grupo: 'interes', etiqueta: 'Con qué se prueba', marca: 'prueba del beneficio', ayuda: 'Ej.: la invitación de los abuelos' },
  { clave: 'arraigo', grupo: 'interes', etiqueta: 'Qué lo une a la ciudad donde vive', marca: 'motivos para regresar', ayuda: 'Ej.: su escuela, su familia y el trabajo de su madre' },
  { clave: 'prueba_arraigo', grupo: 'interes', etiqueta: 'Con qué se prueba', marca: 'prueba del regreso', ayuda: 'Ej.: la constancia de la escuela y el recibo de sueldo' },

  { clave: 'contacto_medio', grupo: 'con', etiqueta: 'Cómo se comunicarían', marca: 'medio de comunicación', ayuda: 'Ej.: videollamada' },
  { clave: 'contacto_dias', grupo: 'con', etiqueta: 'Días y horarios', marca: 'días y horarios', ayuda: 'Ej.: martes y domingos a las 19' },
  { clave: 'contacto_compensa', grupo: 'con', etiqueta: 'Cómo se compensan los días de contacto', marca: 'cómo se compensan los días', ayuda: 'Ej.: con dos fines de semana seguidos al regreso' },

  { clave: 'amplia_motivos', grupo: 'amp', etiqueta: 'Por qué viaja con frecuencia', marca: 'motivos de los viajes', ayuda: 'Ej.: torneos deportivos' },
  { clave: 'amplia_perjuicio', grupo: 'amp', etiqueta: 'Qué problema trae pedir cada permiso', marca: 'perjuicio concreto', ayuda: 'Completá la frase «pedir cada permiso por separado…». Ej.: le hizo perder dos torneos' },
  { clave: 'prueba_amplia', grupo: 'amp', etiqueta: 'Con qué se prueba', marca: 'prueba de los viajes frecuentes', ayuda: 'Ej.: las inscripciones a los torneos' },

  ...CAMPOS_PRUEBA,
];

const SOLO_SI: Record<string, string> = { negativa_fecha: SE_NEGO, negativa_motivo: SE_NEGO, pedido_fecha: NO_CONTESTO, gestiones: NO_SE_SABE };

/** La edad que tiene en `fecha`, si se cargó bien el nacimiento. */
function edad(v: Valores, fecha: string): number | null {
  const nacio = leerFecha(v.nacimiento ?? '');
  return nacio && nacio <= fecha ? edadEn(nacio, fecha) : null;
}

const esAdolescente = (v: Valores, hoy: string) => (edad(v, hoy) ?? 0) >= 13;

function campoVisible(c: CampoEscrito, v: Valores): boolean {
  if (SOLO_SI[c.clave]) return v.consentimiento === SOLO_SI[c.clave];
  if (c.clave === 'domicilio_otra') return v.consentimiento !== NO_SE_SABE;
  if (c.clave === 'prueba_opinion') return esAdolescente(v, hoyISO());
  return pruebaVisible(c.clave, v);
}

// --- Bloques --------------------------------------------------------------------

/** Con menos de estos días hasta el viaje, se propone pedir la habilitación. */
const DIAS_URGENTE = 45;

function diasHastaElViaje(v: Valores, hoy: string): number | null {
  const salida = leerFecha(v.salida ?? '');
  return salida ? diasEntre(hoy, salida) : null;
}

export const BLOQUES: (Bloque & { id: BloqueId })[] = [
  {
    id: 'con',
    titulo: 'Contacto durante el viaje',
    exige: 'No es un requisito. Muestra que el viaje no busca cortar el vínculo con el otro progenitor.',
    prueba: 'El régimen de comunicación acordado o fijado, si lo hay.',
    cuandoNo: 'Si no hay contacto, si hay una prohibición judicial o si no se sabe dónde está el otro progenitor.',
    fallos: [],
    porque: (v) =>
      v.consentimiento === NO_SE_SABE ? 'No se sabe dónde está el otro progenitor.' : 'Ayuda a mostrar que el vínculo sigue. Sacalo si hay una prohibición de contacto.',
  },
  {
    id: 'amp',
    titulo: 'Autorización amplia',
    exige: 'La autorización puede valer para todos los países y hasta la mayoría de edad (Disposición de Migraciones 2656/2011, art. 5).',
    prueba: 'Viajes anteriores sin problemas, inscripciones deportivas o escolares, o familia en el exterior.',
    cuandoNo: 'Para un solo viaje, o si hay riesgo de que no regrese.',
    fallos: [
      {
        id: 'mza-cc20000007420',
        cita: 'Segunda Cámara Civil de Mendoza, expte. 51.383, 12/10/2016',
        dice: 'De otra provincia. Mantuvo una autorización hasta la mayoría de edad y dejó sin efecto la carga de avisar cada viaje con 15 días. Pesaron la opinión del adolescente y la falta de objeciones del padre.',
      },
    ],
    porque: () => 'Solo si viaja seguido: vale para todos los países y hasta los 18 años.',
  },
  {
    id: 'urg',
    titulo: 'Urgencia',
    exige: 'Que la demora pueda volver inútil la decisión o perjudicar de manera evidente.',
    prueba: 'La fecha del pasaje, del turno médico o del inicio de clases.',
    cuandoNo: 'Si falta mucho para el viaje. El trámite más breve se pide igual, sin habilitar días y horas.',
    fallos: [],
    porque: (v, hoy) => {
      const dias = diasHastaElViaje(v, hoy);
      if (dias === null || dias < 0) return 'Se propone si falta poco para el viaje. Cargá la fecha de salida.';
      return dias === 0 ? 'El viaje es hoy.' : dias === 1 ? 'Falta 1 día para el viaje.' : `Faltan ${dias} días para el viaje.`;
    },
  },
];

export function seleccionPropuesta(v: Valores, hoy: string): Seleccion {
  const dias = diasHastaElViaje(v, hoy);
  return { con: v.consentimiento !== NO_SE_SABE, amp: false, urg: dias !== null && dias >= 0 && dias <= DIAS_URGENTE };
}

function gruposDeDatos(s: Seleccion): Grupo[] {
  return [
    { id: 'partes', titulo: 'Los progenitores y el abogado' },
    { id: 'hijo', titulo: 'El hijo o la hija' },
    { id: 'viaje', titulo: 'El viaje' },
    { id: 'consentimiento', titulo: 'Por qué falta el consentimiento' },
    { id: 'interes', titulo: 'Por qué conviene el viaje' },
    // La urgencia no pide datos propios.
    ...BLOQUES.filter((b) => b.id !== 'urg' && s[b.id]).map(({ id, titulo }) => ({ id, titulo })),
    { id: 'prueba', titulo: 'Informes y testigos' },
  ];
}

// --- Armado ---------------------------------------------------------------------

const DERIVADOS: Derivados = {
  oido: { de: 'hijo_como', armar: (c) => (c === 'la hija' ? 'oída' : 'oído') },
};
const DEL = 'del Código Civil y Comercial';

/** «12 años», o «menos de un año». */
function edadEscrita(v: Valores): Dato {
  const hoy = hoyISO();
  const anios = edad(v, hoy);
  if (anios === null) return { falta: 'nacimiento', etiqueta: 'Fecha de nacimiento' };
  return { valor: anios === 0 ? 'menos de un año' : anios === 1 ? '1 año' : `${anios} años` };
}

function lectorDe(campos: CampoEscrito[], v: Valores) {
  return lector(v, { campos: new Map(campos.map((c) => [c.clave, c])), montos: new Set(), derivados: DERIVADOS, calculados: { edad: edadEscrita } });
}

const elViaje = (v: Valores) =>
  `viajará a {{destino}}, desde el {{salida}} hasta el {{regreso}}, con {{acompana}}.${v.recorrido === CRUZA ? ' El viaje es por tierra y cruza Chile.' : v.recorrido ? '' : ' {{^recorrido}}.'} El motivo es {{motivo}}.`;

export function armarNota(v: Valores): Armado {
  const { renglones, poner } = hoja(lectorDe(CAMPOS_NOTA, v));
  poner('parrafo', '{{nota_lugar}}.');
  poner(
    'parrafo',
    `A {{otra_parte}}: le informo que {{hijo_como}}, {{hijo}}, ${elViaje(v)} Se alojará en {{alojamiento}} y podrá comunicarse por {{contacto_medio}}.`,
  );
  poner(
    'parrafo',
    `El viaje requiere su consentimiento expreso ([[c645c|art. 645, inc. c, ${DEL}]]). Le pido que otorgue la autorización ante {{autoriza_ante}} antes del {{limite}}. Si no la otorga, pediré que resuelva el juez, como prevé ese mismo artículo.`,
  );
  poner('parrafo', '{{cliente}}, DNI {{documento}}.');
  return { sumilla: 'AVISA VIAJE. PIDE AUTORIZACIÓN.', renglones, cuerpo: textoPlano(renglones), faltan: camposQueFaltan(renglones) };
}

function faltaElConsentimiento(v: Valores): string {
  const inicio = `El consentimiento de los dos progenitores es necesario para salir del país ([[c645c|art. 645, inc. c, ${DEL}]]).`;
  const juez = 'Por eso debe resolver el juez ([[c645|art. 645 del mismo Código]]).';
  switch (v.consentimiento) {
    case SE_NEGO:
      return `${inicio} {{otra_parte}} se negó el {{negativa_fecha}}. El motivo que dio fue este: {{negativa_motivo}}, según surge de {{prueba_consentimiento}}. ${juez}`;
    case NO_CONTESTO:
      return `${inicio} Se lo pidió por medio fehaciente el {{pedido_fecha}} y no contestó, según surge de {{prueba_consentimiento}}. ${juez}`;
    case NO_SE_SABE:
      return `${inicio} {{cliente}} manifiesta bajo juramento que ignora el domicilio de {{otra_parte}}. Las gestiones para encontrarlo no dieron resultado: {{gestiones}}, según surge de {{prueba_consentimiento}}. Por eso pide que se lo cite por edictos ([[l147_159|art. 159 de la Ley provincial 147]]) y que resuelva el juez ([[c645|art. 645 ${DEL}]]).`;
    default:
      return `${inicio} {{^consentimiento}}. ${juez}`;
  }
}

export function armarPedido(v: Valores, s: Seleccion, hoy = hoyISO()): Armado {
  const { renglones, poner, titulo, lista } = hoja(lectorDe(CAMPOS, v));
  const sinDomicilio = v.consentimiento === NO_SE_SABE;
  const adolescente = esAdolescente(v, hoy);

  poner('parrafo', 'Señor juez o señora jueza de Familia:');
  poner(
    'parrafo',
    '{{cliente}}, DNI {{documento}}, con domicilio real en {{domicilio_real}}, con el patrocinio de {{letrado}} (matrícula {{matricula}}) y domicilio constituido en {{domicilio}}, se presenta y dice:',
  );

  titulo('OBJETO');
  poner(
    'parrafo',
    `Pide que se autorice a {{hijo}}, DNI {{hijo_dni}}, a salir del país. Falta el consentimiento de {{otra_parte}}, ${sinDomicilio ? 'cuyo domicilio se ignora' : 'con domicilio en {{domicilio_otra}}'}.`,
  );

  titulo('VÍNCULO Y COMPETENCIA');
  poner(
    'parrafo',
    `{{cliente}} y {{otra_parte}} son los progenitores de {{hijo}}, de {{edad}}, según la partida que se acompaña. Su centro de vida está en {{ciudad}}. Por eso el juzgado es competente ([[c716|art. 716 ${DEL}]]).`,
  );

  titulo('EL VIAJE');
  poner('parrafo', `{{^hijo_como}} ${elViaje(v)} Se alojará en {{alojamiento}}, según surge de {{prueba_viaje}}.`);

  titulo('FALTA DE CONSENTIMIENTO');
  poner('parrafo', faltaElConsentimiento(v));

  titulo('POR QUÉ CONVIENE EL VIAJE');
  poner(
    'parrafo',
    `La decisión debe atender al interés superior de {{hijo_como}} ([[c706|art. 706, inc. c, ${DEL}]]). El viaje le permite {{beneficio}}, según surge de {{prueba_beneficio}}. Va a regresar, porque en {{ciudad}} tiene {{arraigo}}, según surge de {{prueba_arraigo}}.`,
  );

  titulo(adolescente ? 'CONSENTIMIENTO Y OPINIÓN DEL ADOLESCENTE' : 'DERECHO A SER OÍDO');
  poner(
    'parrafo',
    adolescente
      ? `{{^hijo_como}} tiene {{edad}} y presta su consentimiento expreso para el viaje ([[c645|art. 645 ${DEL}]]), según surge de {{prueba_opinion}}. Se pide además que sea {{oido}} ([[c707|art. 707 del mismo Código]]).`
      : `Se pide que {{hijo_como}} sea {{oido}} según su edad y madurez ([[c707|art. 707 ${DEL}]]).`,
  );

  if (s.con) {
    titulo('CONTACTO DURANTE EL VIAJE', 'con');
    poner(
      'parrafo',
      'Durante el viaje, {{hijo_como}} se comunicará con {{otra_parte}} por {{contacto_medio}}, en estos días y horarios: {{contacto_dias}}. Los días de contacto que coincidan con el viaje se compensarán así: {{contacto_compensa}}.',
      'con',
    );
  }
  if (s.amp) {
    titulo('AUTORIZACIÓN AMPLIA', 'amp');
    poner(
      'parrafo',
      'Se pide que la autorización valga para todos los países y hasta la mayoría de edad. {{^hijo_como}} viaja con frecuencia por {{amplia_motivos}}, y pedir cada permiso por separado {{amplia_perjuicio}}, según surge de {{prueba_amplia}}.',
      'amp',
    );
  }
  if (s.urg) {
    titulo('URGENCIA', 'urg');
    poner(
      'parrafo',
      `El viaje es el {{salida}}. Por eso se pide que el pedido tramite por el procedimiento más breve ([[c642|art. 642 ${DEL}]]) y que se habiliten días y horas ([[l147_165|art. 165 de la Ley provincial 147]]), porque la demora haría inútil la decisión.`,
      'urg',
    );
  }

  titulo('PRUEBA');
  poner('parrafo', 'Se ofrece la siguiente prueba:');
  lista(
    pruebaOfrecida(v, [
      'partida de nacimiento',
      ...['prueba_viaje', 'prueba_consentimiento', 'prueba_beneficio', 'prueba_arraigo'].map((c) => limpio(v, c)),
      ...(adolescente ? [limpio(v, 'prueba_opinion')] : []),
      ...(s.amp ? [limpio(v, 'prueba_amplia')] : []),
    ]),
  );

  titulo('PETITORIO');
  poner('parrafo', 'Por lo expuesto, se solicita que:');
  lista([
    'Se tenga por presentado el pedido y por ofrecida la prueba.',
    s.urg ? 'Se le dé el trámite más breve y se habiliten días y horas.' : `Se le dé el trámite más breve ([[c642|art. 642 ${DEL}]]).`,
    `Se cite a {{otra_parte}} ${sinDomicilio ? 'por edictos y se fije' : 'a'} una audiencia, con intervención del Ministerio Público ([[c642|art. 642 ${DEL}]]).`,
    'Se oiga a {{hijo_como}}.',
    s.amp
      ? 'Se autorice a {{hijo_como}} a salir del país con destino a todos los países y hasta la mayoría de edad.'
      : `Se autorice a {{hijo_como}} a salir del país con destino a {{destino}},${v.recorrido === CRUZA ? ' por tierra y a través de Chile,' : ''} desde el {{salida}} hasta el {{regreso}}, con {{acompana}}.`,
    'Se entregue testimonio de la resolución para presentarlo ante Migraciones.',
  ]);
  poner('parrafo', 'Proveer de conformidad, que será justicia.');

  return {
    sumilla: `PIDE AUTORIZACIÓN JUDICIAL PARA SALIR DEL PAÍS. OFRECE PRUEBA.${s.urg ? ' PIDE HABILITACIÓN DE DÍAS Y HORAS.' : ''}`,
    renglones,
    cuerpo: textoPlano(renglones),
    faltan: camposQueFaltan(renglones),
  };
}

// --- Avisos -----------------------------------------------------------------------

/** Lo que se controla del viaje en los dos escritos. */
function avisosDelViaje(campos: CampoEscrito[], v: Valores, hoy: string): AvisoEscrito[] {
  const avisos = avisosDeFechas(campos, v);
  const sumar = (texto: string) => avisos.push({ grupo: 'viaje', texto });
  if (v.recorrido === NO_SALE) sumar('Si no sale del país ni cruza Chile, el Código no exige este consentimiento (art. 645, inc. c). Revisá qué pide la empresa de transporte.');
  const salida = leerFecha(v.salida ?? '');
  const regreso = leerFecha(v.regreso ?? '');
  if (salida && salida < hoy) sumar('La fecha de salida ya pasó.');
  if (salida && regreso && regreso < salida) sumar('El regreso es anterior a la salida: revisá las fechas.');
  return avisos;
}

export function avisosDeLaNota(v: Valores, hoy: string): AvisoEscrito[] {
  const avisos = avisosDelViaje(CAMPOS_NOTA, v, hoy);
  const limite = leerFecha(v.limite ?? '');
  const salida = leerFecha(v.salida ?? '');
  if (limite && limite < hoy) avisos.push({ grupo: 'nota', texto: 'La fecha límite para autorizar ya pasó.' });
  else if (limite && salida && limite >= salida) avisos.push({ grupo: 'nota', texto: 'La fecha límite tiene que ser anterior a la salida, con tiempo para pedirle al juez.' });
  return avisos;
}

export function avisosDelPedido(v: Valores, s: Seleccion, hoy: string): AvisoEscrito[] {
  const avisos = avisosDelViaje(CAMPOS, v, hoy);
  const sumar = (grupo: string, texto: string) => avisos.push({ grupo, texto });
  const nacio = leerFecha(v.nacimiento ?? '');
  const salida = leerFecha(v.salida ?? '');
  const ahora = edad(v, hoy);
  if (nacio && nacio > hoy) sumar('hijo', 'La fecha de nacimiento es posterior a hoy.');
  if (ahora !== null && ahora >= 18) sumar('hijo', 'Ya cumplió 18 años: no necesita autorización.');
  else if (ahora !== null && salida && salida >= hoy) {
    const alViajar = edadEn(nacio!, salida);
    if (alViajar >= 18) sumar('hijo', 'Cumple 18 años antes del viaje: no va a necesitar autorización.');
    else if (ahora < 13 && alViajar >= 13) sumar('hijo', 'Cumple 13 años antes del viaje: conviene acompañar también su consentimiento expreso (art. 645).');
  }
  for (const c of ['negativa_fecha', 'pedido_fecha']) {
    const fecha = leerFecha(v[c] ?? '');
    if (v.consentimiento === SOLO_SI[c] && fecha && fecha > hoy) sumar('consentimiento', `${CAMPOS.find((x) => x.clave === c)!.etiqueta}: la fecha es posterior a hoy.`);
  }
  if (v.consentimiento === NO_SE_SABE) {
    sumar('consentimiento', 'Si se pudo conocer el domicilio, se anula lo actuado y hay multa (art. 159 de la Ley 147).');
    if (s.con) sumar('con', 'Contestaste que no se sabe dónde está el otro progenitor.');
  }
  return avisos;
}

export const NOTA_VIAJE: EscritoPorBloques = {
  modelo: 'viaje-nota',
  titulo: 'Nota al otro progenitor por un viaje',
  nombre: 'Nota por viaje',
  detalle: 'Para pedirle que autorice. Es optativa: el pedido al juez se puede hacer sin ella. No usa IA.',
  siempre: '',
  version: VERSION_TEXTOS,
  validado: true,
  normas: NORMAS,
  campos: CAMPOS_NOTA,
  bloques: [],
  campoVisible: () => true,
  grupos: () => [
    { id: 'partes', titulo: 'Los progenitores' },
    { id: 'hijo', titulo: 'El hijo o la hija' },
    { id: 'viaje', titulo: 'El viaje' },
    { id: 'nota', titulo: 'La nota' },
  ],
  opcionales: [],
  propuesta: () => ({}),
  armar: armarNota,
  avisos: (v, _s, hoy) => avisosDeLaNota(v, hoy),
};

export const AUTORIZACION_VIAJE: EscritoPorBloques = {
  modelo: 'viaje-pedido-bloques',
  titulo: 'Pedido de autorización de viaje por bloques',
  nombre: 'Pedido de autorización de viaje',
  detalle: 'Para Tierra del Fuego y un hijo menor de edad que sale del país. No usa IA.',
  siempre: 'objeto, vínculo, viaje, falta de consentimiento, por qué conviene, opinión del hijo, prueba y petitorio',
  version: VERSION_TEXTOS,
  validado: true,
  normas: NORMAS,
  campos: CAMPOS,
  bloques: BLOQUES,
  campoVisible,
  grupos: (s) => gruposDeDatos(s as Seleccion),
  tomaDatosDe: [NOTA_VIAJE.modelo],
  opcionales: ['prueba'],
  propuesta: seleccionPropuesta,
  armar: (v, s) => armarPedido(v, s as Seleccion),
  avisos: (v, s, hoy) => avisosDelPedido(v, s as Seleccion, hoy),
};
