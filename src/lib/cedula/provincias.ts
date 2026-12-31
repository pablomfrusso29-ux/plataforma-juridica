// «Llegó una cédula» fuera de Tierra del Fuego, en lo civil y comercial: qué
// plazo sigue a cada notificación. Los días y la norma salen de
// src/lib/plazos/regimenes.ts; acá está solo la relación, leída el 31/12/2026
// en cada código (los artículos están en la Biblioteca).
//
// Si el plazo depende del trámite y el expediente no lo dice, se pregunta:
// ninguna respuesta queda elegida por defecto.
import { REGIMENES, REGLAS, type Regimen } from '../plazos';
import type { TipoProceso } from '../plazos/caducidad';
import {
  AVISAR_RECURSO,
  BORRADOR,
  DEMANDA,
  ES_DE_ALIMENTOS,
  PEDIR_RESPUESTA,
  PEDIR_VERSION,
  PRESENTAR,
  type Opcion,
  type Respuesta,
  type TipoNotificacion,
} from './flujo';

const op = (titulo: string, reglaId: string, modelo?: string, aviso?: string): Opcion => ({ titulo, reglaId, modelo, aviso });
/** Una respuesta con una sola cosa para hacer. */
const r = (texto: string, opcion: Opcion, mas: Partial<Respuesta> = {}): Respuesta => ({ texto, opciones: [opcion], ...mas });
const tipo = (id: string, titulo: string, respuestas: Respuesta[], mas: Partial<TipoNotificacion> = {}): TipoNotificacion => ({
  id,
  procesos: ['civil'],
  titulo,
  respuestas,
  tareas: PEDIR_RESPUESTA,
  despues: PRESENTAR,
  ...mas,
});

const DESALOJO = /\bdesalojo\b/i;
const NO_SUMARISIMO: TipoProceso[] = ['ordinario', 'sumario', 'ejecutivo', 'ejecucion_especial', 'ejecucion_sentencia'];
const EJECUTIVOS: TipoProceso[] = ['ejecutivo', 'ejecucion_especial'];
const APELABLE = 'Antes de apelar, controlá que la resolución sea apelable.';
const SIN_FUNDAR = 'apelacion-sin-fundar';
const contestar = (reglaId: string) => op('Contestar el traslado', reglaId, 'contesta-traslado');
const contestarDemanda = (reglaId: string) => op('Contestar la demanda', reglaId, 'contesta-demanda');
const REHACER: TipoNotificacion['tareas'] = [['Rehacer la cuenta de la liquidación', 'ya'], BORRADOR];
const CORTAS: TipoNotificacion['tareas'] = [PEDIR_VERSION, BORRADOR];
const PAGO: TipoNotificacion['tareas'] = [['Preguntarle al cliente si pagó y pedirle los comprobantes', 'ya'], BORRADOR];
const ALEGAR: TipoNotificacion['tareas'] = [['Repasar la prueba producida', 'ya'], BORRADOR];

const AUDIENCIA = (avisos: string[] = []): TipoNotificacion =>
  tipo('audiencia', 'Una audiencia', [{ texto: 'Audiencia', opciones: [{ titulo: 'Ir a la audiencia', audiencia: true }] }], {
    avisos,
    tareas: [['Avisarle al cliente y ver si tiene que ir en persona', 'ya'], ['Preparar la audiencia con el cliente', 'borrador']],
    despues: undefined,
  });

const PERICIA = (respuestas: Respuesta[], avisos: string[] = []) =>
  tipo('pericia', 'Un dictamen pericial', respuestas, {
    pregunta: '¿En qué trámite?',
    avisos,
    tareas: [['Mandarle el dictamen al cliente o a su consultor técnico', 'ya'], BORRADOR],
  });

const NACION: TipoNotificacion[] = [
  tipo(
    'demanda',
    'Traslado de una demanda',
    [
      r('Juicio ordinario', contestarDemanda('nac-contestacion-ordinario'), { tipoProceso: ['ordinario', 'sumario'] }),
      r('Ordinario, contra la Nación, una provincia o un municipio', contestarDemanda('nac-contestacion-estado')),
      r('Juicio sumarísimo', contestarDemanda('nac-contestacion-sumarisimo'), { tipoProceso: 'sumarisimo', tareas: CORTAS }),
    ],
    {
      pregunta: '¿Qué trámite dice la cédula?',
      tareas: DEMANDA,
      avisosPorCaratula: [
        { caratula: ES_DE_ALIMENTOS, aviso: 'En el juicio de alimentos el juez cita a una audiencia (CPCCN, art. 639). Fijate si la cédula fija ese día en lugar de un plazo para contestar.' },
      ],
    },
  ),
  tipo('pago', 'Intimación de pago (ejecutivo)', [r('Intimación de pago', op('Oponer excepciones', 'nac-ejecutivo-excepciones', 'excepciones-ejecutivo'), { tipoProceso: 'ejecutivo' })], {
    avisos: ['Las excepciones van todas en un solo escrito, con la prueba ofrecida, y ahí se constituye domicilio. Si no se oponen, el juez dicta sentencia de remate (CPCCN, art. 542).'],
    tareas: PAGO,
  }),
  tipo(
    'traslado',
    'Traslado de un escrito o de documentos',
    [
      r('Un escrito o documentos', contestar('nac-traslado')),
      r('Un escrito, en un sumarísimo', contestar('nac-plazo-sumarisimo'), { tipoProceso: 'sumarisimo' }),
      r('Excepciones previas', op('Contestar las excepciones', 'nac-traslado-excepciones', 'contesta-traslado')),
      r('Excepciones de un ejecutivo', op('Contestar las excepciones', 'nac-ejecutivo-traslado', 'contesta-traslado')),
      r('Una reconvención', op('Contestar la reconvención', 'nac-contestacion-reconvencion', 'contesta-demanda')),
      r('Un incidente', op('Contestar el incidente', 'nac-incidente', 'contesta-traslado')),
      r('Una liquidación', op('Contestar la liquidación', 'nac-liquidacion', 'contesta-traslado'), { tareas: REHACER }),
      r('La reposición de la otra parte', op('Contestar la reposición', 'nac-contestar-reposicion', 'contesta-traslado')),
      r('El memorial de la otra parte', op('Contestar el memorial', 'nac-contestar-memorial', 'contesta-traslado')),
      r('La expresión de agravios de la otra parte', op('Contestar los agravios', 'nac-contestar-agravios', 'contesta-traslado')),
      r('El recurso extraordinario de la otra parte', op('Contestar el recurso extraordinario', 'nac-contestar-extraordinario', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es el traslado?' },
  ),
  tipo(
    'resolucion',
    'Una providencia o resolución que me perjudica',
    [
      {
        texto: 'Ordinario, ejecutivo u otro',
        tipoProceso: NO_SUMARISIMO,
        opciones: [op('Recurso de reposición', 'nac-reposicion', 'reposicion'), op('Apelación', 'nac-apelacion', SIN_FUNDAR, APELABLE), op('Pedir aclaración', 'nac-aclaratoria', 'aclaratoria')],
      },
      {
        texto: 'Sumarísimo',
        tipoProceso: 'sumarisimo',
        opciones: [
          op('Recurso de reposición', 'nac-reposicion', 'reposicion'),
          op('Apelación', 'nac-apelacion-sumarisimo', SIN_FUNDAR, 'En el sumarísimo solo se apelan la sentencia y lo que concede o niega una medida precautoria (CPCCN, art. 498 inc. 6).'),
        ],
      },
    ],
    { pregunta: '¿En qué trámite?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      { texto: 'Primera instancia', tipoProceso: ['ordinario', 'sumario'], opciones: [op('Apelar la sentencia', 'nac-apelacion', SIN_FUNDAR), op('Pedir aclaración', 'nac-aclaratoria', 'aclaratoria')] },
      { texto: 'Primera instancia, sumarísimo', tipoProceso: 'sumarisimo', opciones: [op('Apelar la sentencia', 'nac-apelacion-sumarisimo', SIN_FUNDAR), op('Pedir aclaración', 'nac-aclaratoria', 'aclaratoria')] },
      {
        texto: 'Sentencia de remate, en un ejecutivo',
        tipoProceso: EJECUTIVOS,
        opciones: [op('Apelar la sentencia de remate', 'nac-apelacion', SIN_FUNDAR, 'La sentencia de remate se apela solo en los casos del art. 554 del CPCCN: controlá si el tuyo está.')],
      },
      r('Cámara', op('Recurso extraordinario federal', 'nac-extraordinario', undefined, 'Va fundado como pide el art. 15 de la Ley 48 (CPCCN, art. 257).')),
    ],
    { pregunta: '¿De dónde es?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Novedades de mi apelación',
    [
      r('La concedieron en relación', op('Presentar el memorial', 'nac-memorial')),
      r('La Cámara pide expresar agravios', op('Expresar agravios', 'nac-agravios')),
      r('La denegaron', op('Recurso de queja', 'nac-queja')),
      r('Denegaron el recurso extraordinario', op('Queja ante la Corte Suprema', 'nac-queja-csjn')),
    ],
    { pregunta: '¿Qué pasó?', tareas: AVISAR_RECURSO },
  ),
  PERICIA([
    r('Ordinario u otro', op('Pedir explicaciones o impugnar la pericia', 'nac-pericia', 'impugna-pericia'), { tipoProceso: NO_SUMARISIMO }),
    r('Sumarísimo', op('Pedir explicaciones o impugnar la pericia', 'nac-plazo-sumarisimo', 'impugna-pericia'), { tipoProceso: 'sumarisimo' }),
  ]),
  tipo('alegar', 'Autos para alegar', [r('Autos para alegar', op('Presentar el alegato', 'nac-alegato'))], { tareas: ALEGAR }),
  tipo('ejecucion', 'Citación de venta (ejecución de sentencia)', [r('Citación de venta', op('Oponer excepciones', 'nac-ejecucion-sentencia', 'excepciones-ejecutivo'))], { tareas: PAGO }),
  AUDIENCIA(),
];

const PBA: TipoNotificacion[] = [
  tipo(
    'demanda',
    'Traslado de una demanda',
    [
      r('Juicio ordinario', contestarDemanda('pba-contestacion-ordinario'), {
        tipoProceso: 'ordinario',
        extras: [{ titulo: 'Último día para las excepciones previas', reglaId: 'pba-excepciones-ordinario' }],
      }),
      // El desalojo va por el sumario (art. 676).
      r('Juicio sumario', contestarDemanda('pba-contestacion-sumario'), { tipoProceso: 'sumario', caratula: DESALOJO }),
      r('Juicio sumarísimo', contestarDemanda('pba-contestacion-sumarisimo'), {
        tipoProceso: 'sumarisimo',
        tareas: CORTAS,
        avisos: ['En el sumarísimo no se admiten excepciones previas ni reconvención (CPCC Buenos Aires, art. 496 inc. 1).'],
      }),
    ],
    { pregunta: '¿Qué trámite dice la cédula?', tareas: DEMANDA },
  ),
  tipo('pago', 'Intimación de pago (ejecutivo)', [r('Intimación de pago', op('Oponer excepciones', 'pba-ejecutivo-excepciones', 'excepciones-ejecutivo'), { tipoProceso: 'ejecutivo' })], {
    avisos: ['Las excepciones van todas en un solo escrito, con la prueba ofrecida, y ahí se constituye domicilio. Si no se oponen, el juez dicta sentencia de remate (CPCC Buenos Aires, art. 540).'],
    tareas: PAGO,
  }),
  tipo(
    'traslado',
    'Traslado de un escrito o de documentos',
    [
      r('Un escrito o documentos', contestar('pba-traslado')),
      r('Un escrito, en un sumarísimo', contestar('pba-plazo-sumarisimo'), { tipoProceso: 'sumarisimo' }),
      r('Excepciones previas', op('Contestar las excepciones', 'pba-traslado-excepciones', 'contesta-traslado')),
      r('Excepciones de un ejecutivo', op('Contestar las excepciones', 'pba-ejecutivo-traslado', 'contesta-traslado')),
      r('Una reconvención, en un ordinario', op('Contestar la reconvención', 'pba-contestacion-reconvencion', 'contesta-demanda')),
      r('Un incidente', op('Contestar el incidente', 'pba-incidente', 'contesta-traslado')),
      r('Una liquidación', op('Contestar la liquidación', 'pba-liquidacion', 'contesta-traslado'), { tareas: REHACER }),
      r('La reposición de la otra parte', op('Contestar la reposición', 'pba-contestar-reposicion', 'contesta-traslado')),
      r('El memorial de la otra parte', op('Contestar el memorial', 'pba-contestar-memorial', 'contesta-traslado')),
      r('La expresión de agravios de la otra parte, ordinario', op('Contestar los agravios', 'pba-contestar-agravios-ordinario', 'contesta-traslado')),
      r('La expresión de agravios de la otra parte, sumario', op('Contestar los agravios', 'pba-contestar-agravios-sumario', 'contesta-traslado')),
    ],
    {
      pregunta: '¿De qué es el traslado?',
      avisos: ['Si no contestás el traslado, la resolución que se dicte es inapelable para vos (CPCC Buenos Aires, art. 150).'],
    },
  ),
  tipo(
    'resolucion',
    'Una providencia o resolución que me perjudica',
    [
      {
        texto: 'Ordinario, sumario, ejecutivo u otro',
        tipoProceso: NO_SUMARISIMO,
        opciones: [op('Recurso de reposición', 'pba-reposicion', 'reposicion'), op('Apelación', 'pba-apelacion', SIN_FUNDAR, APELABLE), op('Pedir aclaración', 'pba-aclaratoria', 'aclaratoria')],
      },
      {
        texto: 'Sumarísimo',
        tipoProceso: 'sumarisimo',
        opciones: [
          op('Recurso de reposición', 'pba-plazo-sumarisimo', 'reposicion'),
          op('Apelación', 'pba-plazo-sumarisimo', SIN_FUNDAR, 'En el sumarísimo solo se apelan la sentencia y las providencias que ordenan medidas precautorias (CPCC Buenos Aires, art. 496 inc. 4).'),
        ],
      },
    ],
    { pregunta: '¿En qué trámite?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      { texto: 'Primera instancia, ordinario o sumario', tipoProceso: ['ordinario', 'sumario'], opciones: [op('Apelar la sentencia', 'pba-apelacion', SIN_FUNDAR), op('Pedir aclaración', 'pba-aclaratoria', 'aclaratoria')] },
      { texto: 'Primera instancia, sumarísimo', tipoProceso: 'sumarisimo', opciones: [op('Apelar la sentencia', 'pba-plazo-sumarisimo', SIN_FUNDAR), op('Pedir aclaración', 'pba-plazo-sumarisimo', 'aclaratoria')] },
      {
        texto: 'Sentencia de remate, en un ejecutivo',
        tipoProceso: EJECUTIVOS,
        opciones: [op('Apelar la sentencia de remate', 'pba-apelacion', SIN_FUNDAR, 'La sentencia de remate se apela solo en los casos del art. 552 del CPCC: controlá si el tuyo está.')],
      },
      {
        texto: 'Cámara',
        opciones: [
          op('Recurso de inaplicabilidad de ley', 'pba-inaplicabilidad'),
          op('Recurso extraordinario de nulidad', 'pba-nulidad-extraordinaria'),
          op('Recurso de inconstitucionalidad', 'pba-inconstitucionalidad'),
          op('Pedir aclaración', 'pba-aclaratoria-camara', 'aclaratoria'),
        ],
      },
    ],
    { pregunta: '¿De dónde es?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Novedades de mi apelación',
    [
      r('La concedieron en relación', op('Presentar el memorial', 'pba-memorial')),
      r('La Cámara pide expresar agravios, ordinario', op('Expresar agravios', 'pba-agravios-ordinario')),
      r('La Cámara pide expresar agravios, sumario', op('Expresar agravios', 'pba-agravios-sumario')),
      r('La denegaron', op('Recurso de queja', 'pba-queja')),
      r('Denegaron el recurso extraordinario', op('Queja ante la Suprema Corte', 'pba-queja-scba')),
    ],
    { pregunta: '¿Qué pasó?', tareas: AVISAR_RECURSO },
  ),
  tipo('prueba', 'Apertura a prueba (ordinario)', [r('Apertura a prueba', op('Ofrecer la prueba', 'pba-ofrecer-prueba'))], { tareas: [['Pedirle al cliente testigos y documentos', 'ya'], BORRADOR] }),
  PERICIA([
    r('Ordinario, sumario u otro', op('Pedir explicaciones o impugnar la pericia', 'pba-pericia', 'impugna-pericia'), { tipoProceso: NO_SUMARISIMO }),
    r('Sumarísimo', op('Pedir explicaciones o impugnar la pericia', 'pba-plazo-sumarisimo', 'impugna-pericia'), { tipoProceso: 'sumarisimo' }),
  ]),
  tipo('alegar', 'Autos para alegar', [r('Autos para alegar', op('Presentar el alegato', 'pba-alegato'))], { tareas: ALEGAR }),
  AUDIENCIA(),
];

const CORDOBA: TipoNotificacion[] = [
  tipo(
    'demanda',
    'Citación o traslado de una demanda',
    [
      r('Citación a comparecer, juicio ordinario', op('Comparecer', 'cba-comparendo', 'presentacion'), {
        avisos: ['Después de comparecer te notifican aparte el traslado para contestar la demanda, de 10 días (CPCC Córdoba, art. 493).'],
        tareas: CORTAS,
      }),
      r('Traslado para contestar, juicio ordinario', contestarDemanda('cba-contestacion-ordinario')),
      // El desalojo va por el abreviado (art. 751).
      r('Juicio abreviado: comparecer y contestar', contestarDemanda('cba-contestacion-abreviado'), {
        caratula: DESALOJO,
        avisos: ['El tribunal puede ampliar este plazo hasta 20 días por la distancia (CPCC Córdoba, art. 508). Si la cédula fija otro, escribilo en «Otro plazo».'],
      }),
    ],
    { pregunta: '¿Qué dice la cédula?', tareas: DEMANDA },
  ),
  tipo(
    'pago',
    'Citación de comparendo y remate (ejecutivo)',
    [r('Citación de comparendo y remate', op('Comparecer y oponer excepciones', 'cba-ejecutivo-excepciones', 'excepciones-ejecutivo'), { tipoProceso: 'ejecutivo' })],
    { avisos: ['Vencido el plazo no se admite ninguna defensa (CPCC Córdoba, art. 545). La prueba se ofrece al oponer las excepciones (art. 548).'], tareas: PAGO },
  ),
  tipo(
    'traslado',
    'Traslado o vista',
    [
      r('Un escrito, sin plazo fijado', contestar('cba-traslado')),
      r('Documentos de la contestación', op('Reconocer o negar los documentos', 'cba-traslado-documentos', 'contesta-traslado')),
      r('Una reconvención, en un ordinario', op('Contestar la reconvención', 'cba-contestacion-reconvencion', 'contesta-demanda')),
      r('Excepciones o reconvención, en un abreviado', op('Contestar y ofrecer la prueba', 'cba-traslado-abreviado', 'contesta-traslado')),
      r('Excepciones de un ejecutivo', op('Contestar las excepciones', 'cba-ejecutivo-traslado', 'contesta-traslado')),
      r('Una liquidación, en un ejecutivo', op('Observar la liquidación', 'cba-liquidacion', 'contesta-traslado'), { tareas: REHACER }),
      r('Un pedido de perención de instancia', op('Contestar el pedido de perención', 'cba-perencion', 'contesta-traslado')),
      r('La reposición de la otra parte', op('Contestar la reposición', 'cba-contestar-reposicion', 'contesta-traslado')),
      r('La expresión de agravios de la otra parte', op('Contestar los agravios', 'cba-contestar-agravios', 'contesta-traslado')),
      r('La casación de la otra parte', op('Contestar la casación', 'cba-contestar-casacion', 'contesta-traslado')),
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
          op('Recurso de reposición', 'cba-reposicion', 'reposicion', 'Procede contra decretos y autos dictados sin sustanciación (CPCC Córdoba, art. 358).'),
          op('Apelación', 'cba-apelacion', SIN_FUNDAR, 'Antes de apelar, controlá que sea apelable (CPCC Córdoba, art. 361). En el abreviado y en el ejecutivo la regla es que solo se apela la sentencia (arts. 515 y 559).'),
          op('Pedir aclaración', 'cba-aclaratoria', 'aclaratoria'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      { texto: 'Primera instancia', tipoProceso: ['ordinario', 'sumario'], opciones: [op('Apelar la sentencia', 'cba-apelacion', SIN_FUNDAR), op('Pedir aclaración', 'cba-aclaratoria', 'aclaratoria')] },
      {
        texto: 'Primera instancia, en un ejecutivo',
        tipoProceso: EJECUTIVOS,
        opciones: [
          op('Apelar la sentencia de remate', 'cba-apelacion', SIN_FUNDAR, 'El demandado que no opuso excepciones no puede apelar (CPCC Córdoba, art. 558).'),
          op('Pedir aclaración', 'cba-aclaratoria', 'aclaratoria'),
        ],
      },
      {
        texto: 'Cámara',
        opciones: [op('Recurso de casación', 'cba-casacion', 'casacion', 'Procede solo por los motivos del art. 383 del CPCC Córdoba.'), op('Pedir aclaración', 'cba-aclaratoria', 'aclaratoria')],
      },
    ],
    { pregunta: '¿De dónde es?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Novedades de mi recurso',
    [r('La Cámara corre traslado para expresar agravios', op('Expresar agravios', 'cba-agravios')), r('Me lo denegaron', op('Recurso directo (queja)', 'cba-recurso-directo'))],
    { pregunta: '¿Qué pasó?', tareas: AVISAR_RECURSO },
  ),
  tipo('pericia', 'Un dictamen pericial', [r('Dictamen', op('Presentar el informe del perito de control', 'cba-perito-control'))], {
    avisos: ['Este plazo es para el perito de control. Las objeciones de las partes al dictamen van en los alegatos (CPCC Córdoba, art. 279).'],
    tareas: [['Mandarle el dictamen al cliente y al perito de control', 'ya'], BORRADOR],
  }),
  tipo(
    'alegar',
    'Traslado para alegar',
    [
      r('Juicio ordinario', op('Presentar el alegato', 'cba-alegato'), { tipoProceso: 'ordinario' }),
      r('Juicio ejecutivo', op('Presentar el alegato', 'cba-ejecutivo-alegato'), { tipoProceso: EJECUTIVOS }),
    ],
    { pregunta: '¿En qué trámite?', tareas: ALEGAR },
  ),
  AUDIENCIA(),
];

const MENDOZA: TipoNotificacion[] = [
  tipo(
    'demanda',
    'Traslado de una demanda',
    [
      r('Proceso de conocimiento', contestarDemanda('mza-contestacion'), { tipoProceso: ['ordinario', 'sumario'] }),
      r('Proceso de consumo', contestarDemanda('mza-contestacion-consumo'), {
        tareas: CORTAS,
        avisos: ['En el proceso de consumo no se admite la reconvención, y las excepciones se resuelven en la sentencia (CPCCT Mendoza, art. 206 inc. 1).'],
      }),
    ],
    { pregunta: '¿Qué proceso es?', tareas: DEMANDA },
  ),
  tipo(
    'pago',
    'Una sentencia monitoria',
    [
      r('Cobro de una deuda u otra', op('Oponerse a la sentencia monitoria', 'mza-monitorio-oposicion', 'excepciones-ejecutivo'), { tipoProceso: EJECUTIVOS }),
      r('Desalojo', op('Oponerse al desalojo', 'mza-desalojo-oposicion'), {
        caratula: DESALOJO,
        avisos: ['Las defensas tienen que estar documentadas (CPCCT Mendoza, art. 237 inc. 8).'],
        tareas: CORTAS,
      }),
      r('Apremio', op('Oponerse al apremio', 'mza-apremio-oposicion', 'excepciones-ejecutivo'), { tipoProceso: 'ejecucion_fiscal' }),
    ],
    { pregunta: '¿De qué es?', avisos: ['Si no hay oposición, la sentencia monitoria queda firme.'], tareas: PAGO },
  ),
  tipo(
    'traslado',
    'Traslado o vista',
    [
      r('Un escrito, sin plazo fijado', contestar('mza-traslado')),
      r('La contestación de la demanda o una reconvención', op('Contestar y ampliar la prueba', 'mza-traslado-responde', 'contesta-traslado')),
      r('Un incidente', op('Contestar el incidente', 'mza-incidente', 'contesta-traslado')),
      r('Hechos o pruebas nuevas', op('Contestar los hechos nuevos', 'mza-hechos-nuevos', 'contesta-traslado')),
      r('La oposición a una sentencia monitoria', op('Contestar la oposición', 'mza-monitorio-traslado', 'contesta-traslado')),
      r('Las excepciones de un apremio', op('Contestar las excepciones', 'mza-apremio-traslado', 'contesta-traslado')),
      r('Las excepciones de una ejecución de sentencia', op('Contestar las excepciones', 'mza-ejecucion-traslado', 'contesta-traslado')),
      r('Una liquidación', op('Observar la liquidación', 'mza-liquidacion', 'contesta-traslado'), { tareas: REHACER }),
      r('La reposición de la otra parte', op('Contestar la reposición', 'mza-contestar-reposicion', 'contesta-traslado')),
      r('Los agravios de la otra parte, apelación libre', op('Contestar los agravios', 'mza-contestar-agravios', 'contesta-traslado')),
      r('Los agravios de la otra parte, apelación abreviada', op('Contestar los agravios', 'mza-apelacion-abreviada', 'contesta-traslado')),
      r('El recurso extraordinario de la otra parte', op('Contestar el recurso extraordinario', 'mza-contestar-extraordinario', 'contesta-traslado')),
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
          op('Recurso de reposición', 'mza-reposicion', 'reposicion', 'Procede contra decretos y autos que no se pueden apelar (CPCCT Mendoza, art. 131.I).'),
          op('Apelación', 'mza-apelacion', SIN_FUNDAR, 'Los autos se apelan solo si el código lo dice, salvo que hagan perder el derecho en forma definitiva (CPCCT Mendoza, art. 133.I).'),
          op('Pedir aclaración', 'mza-aclaratoria-auto', 'aclaratoria'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      { texto: 'Primera instancia, proceso de conocimiento', tipoProceso: ['ordinario', 'sumario'], opciones: [op('Apelar la sentencia', 'mza-apelacion', SIN_FUNDAR), op('Pedir aclaración', 'mza-aclaratoria-sentencia', 'aclaratoria')] },
      { texto: 'Primera instancia, proceso de consumo', opciones: [op('Apelar la sentencia', 'mza-apelacion-consumo', 'apelacion-definitiva'), op('Pedir aclaración', 'mza-aclaratoria-sentencia', 'aclaratoria')] },
      { texto: 'La que resuelve la oposición, en un monitorio', tipoProceso: EJECUTIVOS, opciones: [op('Apelar la sentencia', 'mza-monitorio-apelacion', SIN_FUNDAR), op('Pedir aclaración', 'mza-aclaratoria-sentencia', 'aclaratoria')] },
      { texto: 'Cámara', opciones: [op('Recurso extraordinario provincial', 'mza-extraordinario', undefined, 'Lleva un depósito previo (CPCCT Mendoza, art. 146.IV).'), op('Pedir aclaración', 'mza-aclaratoria-sentencia', 'aclaratoria')] },
    ],
    { pregunta: '¿De dónde es?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Novedades de mi apelación',
    [
      r('La Cámara pide expresar agravios', op('Expresar agravios', 'mza-agravios')),
      r('La concedieron en forma abreviada', op('Fundar la apelación', 'mza-apelacion-abreviada')),
      r('La denegaron', op('Recurso directo', 'mza-recurso-directo')),
    ],
    { pregunta: '¿Qué pasó?', tareas: AVISAR_RECURSO },
  ),
  PERICIA([r('Dictamen', op('Observar la pericia', 'mza-pericia', 'impugna-pericia'))]),
  tipo('ejecucion', 'Ejecución de una sentencia', [r('Ejecución de sentencia', op('Oponer excepciones', 'mza-ejecucion-sentencia', 'excepciones-ejecutivo'))], { tareas: PAGO }),
  AUDIENCIA(['A la audiencia inicial las partes tienen que ir en persona. Si falta sin justificar, el juez puede tenerla por desistida de la prueba que ofreció y todavía no se incorporó (CPCCT Mendoza, art. 172).']),
];

const POR_REGIMEN: Record<string, TipoNotificacion[]> = {
  'nac-civil': NACION,
  'pba-civil': PBA,
  'cba-civil': CORDOBA,
  'mza-civil': MENDOZA,
};

/** Las notificaciones que ya tienen su plazo en ese régimen. Null: el plazo se elige de la lista. */
export const tiposDelRegimen = (regimenId: string): TipoNotificacion[] | null => POR_REGIMEN[regimenId] ?? null;

/** La respuesta que surge del expediente, o -1 si hay que preguntarla: nunca se supone el trámite. */
export function respuestaSegura(t: TipoNotificacion, tipoProceso: TipoProceso | null, caratula: string): number {
  if (t.respuestas.length === 1) return 0;
  // El trámite cargado en el expediente es un dato; la carátula, un indicio.
  const de = !tipoProceso ? [] : t.respuestas.filter((x) => [x.tipoProceso].flat().includes(tipoProceso));
  if (de.length === 1) return t.respuestas.indexOf(de[0]);
  return t.respuestas.findIndex((x) => x.caratula?.test(caratula));
}

/** Dónde está una regla leída en la cédula. Null si sirve para varias notificaciones: elige el abogado. */
export function ubicarEnRegimen(regimenId: string, reglaId: string): { tipoId: string; respuesta: number; opcion: number } | null {
  const lugares = (tiposDelRegimen(regimenId) ?? []).flatMap((t) =>
    t.respuestas.flatMap((x, respuesta) => x.opciones.flatMap((o, opcion) => (o.reglaId === reglaId ? [{ tipoId: t.id, respuesta, opcion }] : []))),
  );
  if (lugares.length === 1) return lugares[0];
  // En la misma notificación, al menos se sabe cuál es.
  return lugares.length && lugares.every((l) => l.tipoId === lugares[0].tipoId) ? { ...lugares[0], respuesta: -1, opcion: 0 } : null;
}

const NOMBRE_JUSTICIA: Record<string, string> = { nacion: 'justicia nacional o federal', pba: 'Buenos Aires', cordoba: 'Córdoba', mendoza: 'Mendoza' };

/** Las reglas que se mandan a leer: las de Tierra del Fuego primero y las civiles de las otras. */
export function reglasParaLeer(): { id: string; fuero: string; titulo: string; desde: string }[] {
  const otras = Object.entries(POR_REGIMEN).flatMap(([id, tipos]) => {
    const regimen = REGIMENES.find((x) => x.id === id) as Regimen;
    const usadas = new Set(tipos.flatMap((t) => t.respuestas.flatMap((x) => x.opciones.map((o) => o.reglaId))));
    return regimen.reglas.filter((x) => usadas.has(x.id)).map((x) => ({ id: x.id, fuero: `civil, ${NOMBRE_JUSTICIA[regimen.jurisdiccion]}`, titulo: x.titulo, desde: x.desde }));
  });
  return [
    // Los plazos de la Administración para resolver no nacen de una cédula.
    ...REGLAS.filter((x) => !x.obligado).map((x) => ({ id: x.id, fuero: `${x.fuero}, Tierra del Fuego`, titulo: x.titulo, desde: x.desde })),
    ...otras,
  ];
}

