// «Llegó una cédula» en familia, fuera de Tierra del Fuego: qué plazo sigue a
// cada notificación. Los días y la norma salen de
// src/lib/plazos/regimenes-fueros.ts; la relación se leyó el 31/12/2026 en cada
// código. Si falta un dato para saber el plazo, se pregunta. En la justicia
// nacional, familia va con lo civil (provincias.ts).
import { AVISAR_RECURSO, BORRADOR, PEDIR_VERSION, type Opcion, type TipoNotificacion } from './flujo';
import { ALEGAR, APELABLE, AUDIENCIA, contestar, contestarDemanda, op, PAGO, PERICIA, r, REHACER, SIN_FUNDAR, tipo } from './piezas';

const DIVORCIO = /\bdivorcio\b/i;
// Una ejecución de alimentos no es un pedido de cuota: va por otra vía.
const ALIMENTOS = /^(?!.*ejecuci[oó]n).*\balimentos?\b/i;
const CAMBIO_DE_CUOTA = /^(?!.*ejecuci[oó]n)(?=.*\balimentos?\b).*\b(incidente|aumento|reducci[oó]n|disminuci[oó]n|cese|cesaci[oó]n|modificaci[oó]n)\b/i;
const ALIMENTOS_NUEVOS = /^(?!.*\b(?:ejecuci[oó]n|incidente|aumento|reducci[oó]n|disminuci[oó]n|cese|cesaci[oó]n|modificaci[oó]n)\b).*\balimentos?\b/i;
const COMUNICACION = /\b(?:r[eé]gimen de comunicaci[oó]n|cuidado personal)\b/i;

const FAMILIA: TipoNotificacion['tareas'] = [PEDIR_VERSION, ['Pedirle partidas y comprobantes de ingresos y gastos', 'ya'], BORRADOR];
const PROPUESTA = 'Contestar y presentar la propuesta reguladora';
const INCIDENTE = 'Contestar el incidente y ofrecer la prueba';
const APELAR_FUNDADO = 'apelacion-definitiva';

const divorcioSinPlazo: Opcion = {
  titulo: PROPUESTA,
  fuente: { norma: 'Código Civil y Comercial (Ley 26.994), art. 438', url: 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/235000-239999/235975/texact.htm', oficial: true },
  aviso: 'El art. 438 permite ofrecer otra propuesta reguladora, pero no fija los días: son los que da el juez en la cédula.',
};

const PBA: TipoNotificacion[] = [
  tipo(
    'demanda',
    'Traslado de una demanda',
    [
      r('Un juicio de familia, por el trámite sumario', contestarDemanda('pba-fam-contestacion')),
      {
        texto: 'Alimentos: cita a una audiencia',
        caratula: ALIMENTOS_NUEVOS,
        opciones: [{ titulo: 'Ir a la audiencia de alimentos con la defensa', audiencia: true }],
        avisos: ['En el juicio de alimentos no hay plazo para contestar: el demandado se defiende en la audiencia. Ahí solo puede acompañar documentos y pedir informes (CPCC Buenos Aires, arts. 636 y 640).'],
        tareas: [['Avisarle al cliente que tiene que ir en persona', 'ya'], ['Pedirle comprobantes de ingresos y gastos', 'ya'], ['Preparar los documentos y los informes para la audiencia', 'borrador']],
      },
      r('Aumento, reducción o cese de alimentos', op(INCIDENTE, 'pba-fam-incidente-alimentos', 'contesta-traslado'), { caratula: CAMBIO_DE_CUOTA }),
      { texto: 'Un divorcio', caratula: DIVORCIO, opciones: [divorcioSinPlazo] },
    ],
    { pregunta: '¿De qué es?', tareas: FAMILIA },
  ),
  tipo('adecuar', 'Un cambio de tipo de proceso', [r('Intimación', op('Adecuar la presentación', 'pba-fam-adecuar', 'presentacion'))], { tareas: [BORRADOR] }),
  tipo('pago', 'Intimación a pagar los alimentos', [r('Intimación de pago', op('Pagar o acreditar el pago', 'pba-fam-alimentos-pago', 'presentacion'))], {
    avisos: ['Si no se paga en ese plazo, sigue el embargo sin otro trámite (CPCC Buenos Aires, art. 645).'],
    tareas: PAGO,
  }),
  tipo(
    'traslado',
    'Traslado de un escrito o de documentos',
    [
      r('Un escrito o documentos', contestar('pba-fam-traslado')),
      r('La contestación de la demanda', op('Ampliar la prueba por los hechos nuevos', 'pba-fam-ampliar-prueba', 'presentacion')),
      r('Una reconvención', op('Contestar la reconvención y ofrecer la prueba', 'pba-fam-contestacion-reconvencion', 'contesta-demanda')),
      r('Un incidente', op(INCIDENTE, 'pba-fam-incidente', 'contesta-traslado')),
      r('Una liquidación', op('Observar la liquidación', 'pba-fam-liquidacion', 'contesta-traslado'), { tareas: REHACER }),
      r('La reposición de la otra parte', op('Contestar la reposición', 'pba-fam-contestar-reposicion', 'contesta-traslado')),
      r('El memorial de la otra parte', op('Contestar el memorial', 'pba-fam-contestar-memorial', 'contesta-traslado')),
      r('La expresión de agravios de la otra parte', op('Contestar los agravios', 'pba-fam-contestar-agravios', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es el traslado?', avisos: ['Si no contestás el traslado, la resolución que se dicte es inapelable para vos (CPCC Buenos Aires, art. 150).'] },
  ),
  tipo(
    'resolucion',
    'Una providencia o resolución que me perjudica',
    [
      {
        texto: 'Resolución',
        opciones: [
          op('Recurso de reposición', 'pba-fam-reposicion', 'reposicion'),
          op('Apelación', 'pba-fam-apelacion', SIN_FUNDAR, 'Antes de apelar, controlá que esté entre las resoluciones apelables del art. 494 del CPCC Buenos Aires (art. 852).'),
          op('Pedir aclaración', 'pba-fam-aclaratoria', 'aclaratoria'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      { texto: 'Primera instancia', opciones: [op('Apelar la sentencia', 'pba-fam-apelacion', SIN_FUNDAR), op('Pedir aclaración', 'pba-fam-aclaratoria', 'aclaratoria')] },
      {
        texto: 'Cámara',
        opciones: [
          op('Recurso de inaplicabilidad de ley', 'pba-fam-inaplicabilidad'),
          op('Recurso extraordinario de nulidad', 'pba-fam-nulidad-extraordinaria'),
          op('Recurso de inconstitucionalidad', 'pba-fam-inconstitucionalidad'),
          op('Pedir aclaración', 'pba-fam-aclaratoria-camara', 'aclaratoria'),
        ],
      },
    ],
    { pregunta: '¿De dónde es?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Novedades de mi apelación',
    [
      r('La concedieron en relación', op('Presentar el memorial', 'pba-fam-memorial')),
      r('La Cámara pide expresar agravios', op('Expresar agravios', 'pba-fam-agravios')),
      r('La denegaron', op('Recurso de queja', 'pba-fam-queja')),
      r('Denegaron el recurso extraordinario', op('Queja ante la Suprema Corte', 'pba-fam-queja-scba')),
    ],
    { pregunta: '¿Qué pasó?', tareas: AVISAR_RECURSO },
  ),
  PERICIA([r('Dictamen', op('Pedir explicaciones sobre la pericia', 'pba-fam-pericia', 'impugna-pericia'))]),
  AUDIENCIA(),
];

const CORDOBA: TipoNotificacion[] = [
  tipo(
    'demanda',
    'Citación o traslado de una demanda',
    [
      r('Juicio común', contestarDemanda('cba-fam-contestacion')),
      r('Alimentos o régimen de comunicación, también para modificarlos', contestarDemanda('cba-fam-alimentos'), { caratula: new RegExp(`${ALIMENTOS.source}|${COMUNICACION.source}`, 'i') }),
      r('Un divorcio', op(PROPUESTA, 'cba-fam-divorcio'), { caratula: DIVORCIO }),
    ],
    { pregunta: '¿De qué es?', tareas: FAMILIA },
  ),
  tipo('pago', 'Emplazamiento a pagar los alimentos', [r('Emplazamiento', op('Pagar o acreditar el pago', 'cba-fam-ejecucion-alimentos', 'presentacion'))], { tareas: PAGO }),
  tipo(
    'traslado',
    'Traslado o vista',
    [
      r('Un escrito, sin plazo fijado', contestar('cba-fam-traslado')),
      r('Una reconvención', op('Contestar la reconvención y ofrecer la prueba', 'cba-fam-traslado-responde', 'contesta-demanda')),
      r('Excepciones previas', op('Contestar las excepciones y ofrecer la prueba', 'cba-fam-traslado-responde', 'contesta-traslado'), {
        avisos: ['El art. 77 de la Ley 10.305 da 6 días, pero el art. 79 manda tramitar las excepciones como incidente, que son 3 (art. 99). Fijate cuántos da la cédula: si no lo dice, por prudencia presentalo en 3.'],
      }),
      r('La propuesta reguladora del otro cónyuge', op('Contestar la propuesta', 'cba-fam-divorcio-propuesta', 'contesta-traslado')),
      r('Un incidente', op(INCIDENTE, 'cba-fam-incidente', 'contesta-traslado')),
      r('Hechos nuevos', op('Contestar los hechos nuevos y ofrecer la prueba', 'cba-fam-hechos-nuevos', 'contesta-traslado')),
      r('Una liquidación, en una ejecución', op('Observar la liquidación u oponer excepciones', 'cba-fam-liquidacion', 'contesta-traslado'), { tareas: REHACER }),
      r('La reposición de la otra parte', op('Contestar la reposición', 'cba-fam-contestar-reposicion', 'contesta-traslado')),
      r('La apelación de la otra parte', op('Contestar los agravios o adherir', 'cba-fam-contestar-agravios', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es el traslado?' },
  ),
  tipo(
    'resolucion',
    'Un decreto o auto que me perjudica',
    [
      {
        texto: 'Decreto o auto',
        opciones: [
          op('Recurso de reposición', 'cba-fam-reposicion', 'reposicion', 'Procede contra providencias dictadas sin sustanciación (Ley 10.305, art. 134).'),
          op(
            'Apelación',
            'cba-fam-apelacion',
            'apelacion-interlocutoria',
            'Los autos y providencias se apelan si causan un gravamen irreparable o la ley los declara apelables (Ley 10.305, art. 142). Si se dictó sin sustanciación, va la reposición con apelación en subsidio (art. 143), en 3 días.',
          ),
          op('Pedir aclaración', 'cba-fam-aclaratoria', 'aclaratoria'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      { texto: 'Juez de familia', opciones: [op('Apelar la sentencia', 'cba-fam-apelacion', APELAR_FUNDADO), op('Pedir aclaración', 'cba-fam-aclaratoria', 'aclaratoria')] },
      {
        texto: 'Cámara de Familia',
        opciones: [op('Recurso de casación', 'cba-fam-casacion', 'casacion', 'Procede solo por los motivos del art. 154 de la Ley 10.305.'), op('Pedir aclaración', 'cba-fam-aclaratoria', 'aclaratoria')],
      },
    ],
    { pregunta: '¿De dónde es?', tareas: AVISAR_RECURSO },
  ),
  tipo('recurso', 'Me denegaron un recurso', [r('Denegatoria', op('Recurso de queja', 'cba-fam-queja'))], { tareas: AVISAR_RECURSO }),
  tipo('pericia', 'Un dictamen pericial', [r('Dictamen', op('Presentar el informe del perito de control', 'cba-fam-perito-control'))], {
    avisos: ['Este plazo es para el perito de control. Las objeciones de las partes al dictamen van en los alegatos (CPCC Córdoba, art. 279).'],
    tareas: [['Mandarle el dictamen al cliente y al perito de control', 'ya'], BORRADOR],
  }),
  tipo('alegar', 'Traslado para alegar', [r('Traslado para alegar', op('Presentar el alegato', 'cba-fam-alegato'))], { tareas: ALEGAR }),
  AUDIENCIA(),
];

const MENDOZA: TipoNotificacion[] = [
  tipo(
    'demanda',
    'Traslado de una demanda',
    [
      r('Proceso ordinario', contestarDemanda('mza-fam-contestacion')),
      r('Proceso abreviado', contestarDemanda('mza-fam-contestacion-abreviado'), { caratula: COMUNICACION }),
      r('Alimentos, también para cambiar la cuota', contestarDemanda('mza-fam-alimentos'), {
        caratula: ALIMENTOS,
        avisos: ['Si además se piden alimentos provisorios, el juez cita a una audiencia en pocos días y ahí se lleva la prueba (Ley 9120, arts. 160 y 161): fijate si la cédula la fija.'],
      }),
      r('Un divorcio', op(PROPUESTA, 'mza-fam-divorcio'), { caratula: DIVORCIO }),
      r('Restricción de la capacidad', contestarDemanda('mza-fam-contestacion-capacidad'), { caratula: /\bcapacidad\b/i }),
      r('Restitución internacional de un niño', op('Oponer las defensas, con toda la prueba', 'mza-fam-restitucion-defensas', 'contesta-demanda'), {
        caratula: /\brestituci[oó]n internacional\b/i,
        avisos: ['Solo se admiten las defensas del art. 215 de la Ley 9120. Si no hay oposición, la orden de restitución queda firme (art. 213).'],
      }),
    ],
    { pregunta: '¿De qué es?', tareas: FAMILIA },
  ),
  tipo('violencia', 'Una medida de protección por violencia familiar', [r('Medida de protección', op('Apelar la medida', 'mza-fam-apelacion-violencia', SIN_FUNDAR))], {
    avisos: ['También se puede pedir en cualquier momento que la modifiquen o la dejen sin efecto (Ley 9120, art. 93).'],
    tareas: [['Explicarle al cliente qué ordena la medida: rige aunque se apele', 'ya'], ...AVISAR_RECURSO],
  }),
  tipo('pago', 'Una sentencia monitoria por alimentos', [r('Sentencia monitoria', op('Oponerse a la sentencia monitoria', 'mza-fam-monitorio-oposicion', 'excepciones-ejecutivo'))], {
    avisos: ['Si no hay oposición, la sentencia monitoria queda firme (CPCCT Mendoza, art. 235.V).'],
    tareas: PAGO,
  }),
  tipo(
    'traslado',
    'Traslado o vista',
    [
      r('Un escrito, sin plazo fijado', contestar('mza-fam-traslado')),
      r('Una reconvención, en un ordinario', op('Contestar la reconvención y ofrecer la prueba', 'mza-fam-contestacion-reconvencion', 'contesta-demanda')),
      r('Un incidente', op(INCIDENTE, 'mza-fam-incidente', 'contesta-traslado')),
      r('La oposición en una ejecución de alimentos', op('Contestar la oposición', 'mza-fam-monitorio-traslado', 'contesta-traslado')),
      r('Las defensas en una restitución internacional', op('Contestar las defensas', 'mza-fam-restitucion-oposicion', 'contesta-traslado')),
      r('Una liquidación', op('Observar la liquidación', 'mza-fam-liquidacion', 'contesta-traslado'), { tareas: REHACER }),
      r('La reposición de la otra parte', op('Contestar la reposición', 'mza-fam-contestar-reposicion', 'contesta-traslado')),
      r('Los agravios de la otra parte, apelación libre', op('Contestar los agravios', 'mza-fam-contestar-agravios', 'contesta-traslado')),
      r('Los agravios de la otra parte, apelación abreviada', op('Contestar los agravios', 'mza-fam-apelacion-abreviada', 'contesta-traslado')),
      r('La apelación en una restitución internacional', op('Contestar la apelación', 'mza-fam-restitucion-traslado', 'contesta-traslado')),
      r('El recurso extraordinario de la otra parte', op('Contestar el recurso extraordinario', 'mza-fam-contestar-extraordinario', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es el traslado?' },
  ),
  tipo(
    'resolucion',
    'Un decreto o auto que me perjudica',
    [
      {
        texto: 'Decreto o auto',
        opciones: [
          op('Recurso de reposición', 'mza-fam-reposicion', 'reposicion', 'Procede contra decretos y autos que no se pueden apelar (CPCCT Mendoza, art. 131.I).'),
          op('Apelación', 'mza-fam-apelacion', SIN_FUNDAR, `${APELABLE} Tiene que estar declarada apelable o tener contenido definitivo (Ley 9120, art. 38).`),
          op('Pedir aclaración', 'mza-fam-aclaratoria-auto', 'aclaratoria'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      { texto: 'Primera instancia', opciones: [op('Apelar la sentencia', 'mza-fam-apelacion', SIN_FUNDAR), op('Pedir aclaración', 'mza-fam-aclaratoria-sentencia', 'aclaratoria')] },
      {
        texto: 'Primera instancia, en una ejecución de alimentos',
        opciones: [
          op('Apelar la sentencia', 'mza-fam-apelacion-ejecucion-alimentos', SIN_FUNDAR, 'El demandado solo puede apelar si opuso defensas (Ley 9120, art. 165).'),
          op('Pedir aclaración', 'mza-fam-aclaratoria-sentencia', 'aclaratoria'),
        ],
      },
      { texto: 'Declara la situación de adoptabilidad', opciones: [op('Apelar la sentencia', 'mza-fam-apelacion-adoptabilidad', APELAR_FUNDADO), op('Pedir aclaración', 'mza-fam-aclaratoria-sentencia', 'aclaratoria')] },
      { texto: 'Resuelve una restitución internacional', opciones: [op('Apelar la resolución', 'mza-fam-restitucion-apelacion', APELAR_FUNDADO)] },
      {
        texto: 'Cámara',
        opciones: [
          op('Recurso extraordinario provincial', 'mza-fam-extraordinario', undefined, 'Lleva un depósito previo, salvo beneficio de litigar sin gastos (CPCCT Mendoza, art. 146.IV).'),
          op('Pedir aclaración', 'mza-fam-aclaratoria-sentencia', 'aclaratoria'),
        ],
      },
    ],
    { pregunta: '¿Cuál es?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Novedades de mi apelación',
    [
      r('La Cámara pide expresar agravios', op('Expresar agravios', 'mza-fam-agravios')),
      r('La concedieron en forma abreviada', op('Fundar la apelación', 'mza-fam-apelacion-abreviada')),
      r('No estoy de acuerdo con la forma en que la concedieron', op('Pedir que se modifique la forma de concesión', 'mza-fam-forma-concesion', 'presentacion')),
      r('La denegaron', op('Recurso directo', 'mza-fam-recurso-directo')),
    ],
    { pregunta: '¿Qué pasó?', tareas: AVISAR_RECURSO },
  ),
  PERICIA([r('Dictamen', op('Observar la pericia', 'mza-fam-pericia', 'impugna-pericia'))]),
  AUDIENCIA(['A la audiencia inicial las partes tienen que ir en persona. Si falta el actor sin justificar, se lo tiene por desistido; si falta el demandado, el juez puede tener por ciertos los hechos de la demanda (Ley 9120, art. 54).']),
];

export const FAMILIAS: Record<string, TipoNotificacion[]> = { 'pba-familia': PBA, 'cba-familia': CORDOBA, 'mza-familia': MENDOZA };
