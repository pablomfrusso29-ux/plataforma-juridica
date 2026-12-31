// «Llegó una cédula» en lo contencioso administrativo, fuera de Tierra del
// Fuego, y en las relaciones de consumo de la Ciudad: qué plazo sigue a cada
// notificación. Los días y la norma salen de src/lib/plazos; la relación se
// leyó el 31/12/2026 en cada código. Donde la ley deja el plazo al juez no se
// supone: lo escribe el abogado.
import { AVISAR_RECURSO, BORRADOR, DEMANDA, type Opcion, type Respuesta, type TipoNotificacion } from './flujo';
import { ALEGAR, AUDIENCIA, contestar, contestarDemanda, CORTAS, op, PAGO, PERICIA, r, REHACER, SIN_FUNDAR, tipo } from './piezas';
import { ccaCba, ccaMza } from '../plazos/regimenes-fueros';
import { ccayt } from '../plazos/regimenes';

const APELAR_FUNDADO = 'apelacion-definitiva';
const DEMANDAR: TipoNotificacion['tareas'] = [['Avisarle al cliente y decidir si se demanda', 'ya'], ['Pedir copia del expediente administrativo', 'ya'], BORRADOR];
const TSJ_CABA = 'El recurso de inconstitucionalidad ante el Tribunal Superior de Justicia no está cargado en la app: controlá su plazo.';

/** Lo que notifica la Administración, no un juez: no lleva la regla de la cédula electrónica judicial. */
const decision = (respuestas: Respuesta[], pregunta?: string) =>
  tipo('decision', 'Una decisión de la Administración que cierra la vía', respuestas, {
    administrativa: true,
    pregunta,
    avisos: ['El plazo para demandar corre desde que se agotó la vía administrativa: controlá que no quede un recurso obligatorio pendiente.'],
    tareas: DEMANDAR,
  });
const demandar = (reglaId: string, titulo = 'Presentar la demanda') => op(titulo, reglaId, 'demanda-contenciosa');
const sinPlazo = (titulo: string, fuente: Opcion['fuente'], aviso: string, modelo?: string): Opcion => ({ titulo, fuente, aviso, modelo });

const PBA: TipoNotificacion[] = [
  decision(
    [
      {
        texto: 'Un acto común',
        opciones: [
          demandar('pba-ca-demanda', 'Demandar por el proceso ordinario'),
          op('Demandar por el sumario de ilegitimidad', 'pba-ca-demanda-sumario', 'demanda-contenciosa', 'En el sumario de ilegitimidad solo se admite prueba documental (Ley 12.008, art. 69) y la sentencia se limita a la nulidad del acto (art. 70).'),
        ],
      },
      {
        texto: 'Una sanción a un empleado público',
        opciones: [demandar('pba-ca-demanda-empleo', 'Demandar por el proceso sumario'), demandar('pba-ca-demanda', 'Demandar por el proceso ordinario')],
        avisos: ['Entre el proceso ordinario y el sumario elige el actor, en el primer escrito (Ley 12.008, art. 71).'],
      },
      r('Una resolución de un colegio profesional', op('Recurso ante la Cámara, con sus fundamentos', 'pba-ca-colegios')),
    ],
    '¿Qué es?',
  ),
  tipo(
    'demanda',
    'Traslado de una demanda',
    [
      r('Proceso ordinario', contestarDemanda('pba-ca-contestacion'), { extras: [{ titulo: 'Último día para las excepciones previas', reglaId: 'pba-ca-excepciones' }] }),
      r('Sumario de ilegitimidad', contestarDemanda('pba-ca-contestacion-sumario'), {
        tipoProceso: 'contencioso_sumario',
        avisos: ['Las excepciones previas van en el mismo escrito de contestación (Ley 12.008, art. 69).'],
      }),
    ],
    { pregunta: '¿Qué trámite dice la cédula?', tareas: DEMANDA },
  ),
  tipo('excepciones', 'Rechazaron mis excepciones previas', [r('Rechazo', contestarDemanda('pba-ca-contestacion-tras-excepciones'))], { tareas: [BORRADOR] }),
  tipo('antecedentes', 'Llegó el expediente administrativo al juzgado', [r('Recepción', op('Ampliar o transformar la demanda', 'pba-ca-ampliar-demanda', 'presentacion'))], {
    tareas: [['Revisar el expediente administrativo', 'ya'], BORRADOR],
  }),
  tipo(
    'traslado',
    'Traslado de un escrito o de documentos',
    [
      r('Un escrito, sin plazo fijado', contestar('pba-ca-traslado')),
      r('Excepciones previas', op('Contestar las excepciones y ofrecer la prueba', 'pba-ca-traslado-excepciones', 'contesta-traslado')),
      r('Una reconvención', op('Contestar la reconvención', 'pba-ca-contestacion-reconvencion', 'contesta-demanda')),
      r('Documentos de la contestación de la reconvención', op('Reconocer o negar los documentos', 'pba-ca-documentos', 'contesta-traslado')),
      r('Un incidente', op('Contestar el incidente', 'pba-ca-incidente', 'contesta-traslado')),
      r('Una liquidación', op('Observar la liquidación', 'pba-ca-liquidacion', 'contesta-traslado'), { tareas: REHACER }),
      r('La reposición de la otra parte', op('Contestar la reposición', 'pba-ca-contestar-reposicion', 'contesta-traslado')),
      r('La apelación de la otra parte contra la sentencia', op('Contestar la apelación', 'pba-ca-contestar-apelacion-sentencia', 'contesta-traslado')),
      r('La apelación de la otra parte contra otra resolución', op('Contestar la apelación', 'pba-ca-contestar-apelacion', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es el traslado?' },
  ),
  tipo(
    'resolucion',
    'Una providencia o resolución que me perjudica',
    [
      {
        texto: 'Resolución',
        opciones: [
          op('Recurso de reposición', 'pba-ca-reposicion', 'reposicion'),
          op('Apelación', 'pba-ca-apelacion', 'apelacion-interlocutoria', 'Antes de apelar, controlá que esté entre las resoluciones apelables del art. 55 de la Ley 12.008.'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      { texto: 'Primera instancia', opciones: [op('Apelar la sentencia', 'pba-ca-apelacion-sentencia', APELAR_FUNDADO), op('Pedir aclaración', 'pba-ca-aclaratoria', 'aclaratoria')] },
      {
        texto: 'Cámara',
        opciones: [
          op('Recurso de inaplicabilidad de ley', 'pba-ca-inaplicabilidad'),
          op('Recurso extraordinario de nulidad', 'pba-ca-nulidad-extraordinaria'),
          op('Recurso de inconstitucionalidad', 'pba-ca-inconstitucionalidad'),
          op('Pedir aclaración', 'pba-ca-aclaratoria', 'aclaratoria'),
        ],
      },
    ],
    { pregunta: '¿De dónde es?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Me denegaron un recurso',
    [r('La apelación', op('Recurso de queja', 'pba-ca-queja')), r('El recurso extraordinario', op('Queja ante la Suprema Corte', 'pba-ca-queja-scba'))],
    { pregunta: '¿Cuál?', tareas: AVISAR_RECURSO },
  ),
  PERICIA([r('Dictamen', op('Pedir explicaciones o impugnar la pericia', 'pba-ca-pericia', 'impugna-pericia'))]),
  tipo(
    'alegar',
    'Autos para alegar',
    [r('Proceso ordinario', op('Presentar el alegato', 'pba-ca-alegato')), r('Sumario de ilegitimidad', op('Presentar el alegato', 'pba-ca-alegato-sumario'), { tipoProceso: 'contencioso_sumario' })],
    { pregunta: '¿En qué trámite?', tareas: ALEGAR },
  ),
  AUDIENCIA(),
];

const CORDOBA: TipoNotificacion[] = [
  decision([r('Acto que agota la vía', demandar('cba-ca-demanda'))]),
  tipo(
    'demanda',
    'Citación o traslado de una demanda',
    [
      {
        texto: 'Citación a comparecer',
        opciones: [sinPlazo('Comparecer', ccaCba('art. 20'), 'El plazo lo fija el tribunal, con un máximo de diez días (Ley 7182, art. 20). Después de comparecer corren aparte los 18 días para contestar la demanda (art. 23).', 'presentacion')],
        tareas: CORTAS,
      },
      r('Traslado para contestar', contestarDemanda('cba-ca-contestacion')),
    ],
    { pregunta: '¿Qué dice la cédula?', tareas: DEMANDA },
  ),
  tipo(
    'traslado',
    'Traslado o vista',
    [
      r('Un escrito, sin plazo fijado', contestar('cba-ca-traslado')),
      r('Excepciones previas', op('Contestar las excepciones', 'cba-ca-traslado-excepciones', 'contesta-traslado')),
      r('La reposición de la otra parte', op('Contestar la reposición', 'cba-ca-contestar-reposicion', 'contesta-traslado')),
      r('El Tribunal Superior corre traslado de la casación', op('Presentar el informe sobre el recurso', 'cba-ca-informe-tsj', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es el traslado?' },
  ),
  tipo(
    'resolucion',
    'Un decreto o auto que me perjudica',
    [{ texto: 'Decreto o auto', opciones: [op('Recurso de reposición', 'cba-ca-reposicion', 'reposicion'), op('Apelación', 'cba-ca-apelacion', SIN_FUNDAR)] }],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      {
        texto: 'Cámara Contencioso Administrativa',
        opciones: [
          op('Recurso de casación', 'cba-ca-casacion', 'casacion', 'Procede solo por los motivos del art. 45 de la Ley 7182.'),
          op('Apelar la sentencia', 'cba-ca-apelacion', SIN_FUNDAR),
          op('Pedir aclaración', 'cba-ca-aclaratoria', 'aclaratoria'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Novedades de mi recurso',
    [r('El expediente pasó al Tribunal Superior', op('Comparecer ante el Tribunal Superior', 'cba-ca-comparecer-tsj', 'presentacion')), r('Me lo denegaron', op('Recurso directo (queja)', 'cba-ca-recurso-directo'))],
    { pregunta: '¿Qué pasó?', tareas: AVISAR_RECURSO },
  ),
  tipo('pericia', 'Un dictamen pericial', [r('Dictamen', op('Presentar el informe del perito de control', 'cba-ca-perito-control'))], {
    avisos: ['Este plazo es para el perito de control. Las objeciones de las partes al dictamen van en los alegatos (CPCC Córdoba, art. 279).'],
    tareas: [['Mandarle el dictamen al cliente y al perito de control', 'ya'], BORRADOR],
  }),
  tipo('alegar', 'Traslado para alegar', [r('Traslado para alegar', op('Presentar el alegato', 'cba-ca-alegato'))], { tareas: ALEGAR }),
  AUDIENCIA(),
];

const MENDOZA: TipoNotificacion[] = [
  decision([r('Decisión definitiva', demandar('mza-ca-demanda'))]),
  tipo('demanda', 'Traslado de una demanda', [r('Demanda', contestarDemanda('mza-ca-contestacion'), { extras: [{ titulo: 'Último día para las excepciones previas', reglaId: 'mza-ca-excepciones' }] })], { tareas: DEMANDA }),
  tipo(
    'excepciones',
    'Rechazaron mis excepciones previas',
    [
      {
        texto: 'Rechazo',
        opciones: [
          sinPlazo('Contestar la demanda', ccaMza('art. 49'), 'El plazo de 15 días quedó suspendido con las excepciones (Ley 3918, art. 47) y vuelve a correr con esta cédula (art. 49). La ley no aclara si empieza de nuevo: por prudencia, contá solo los días que quedaban.', 'contesta-demanda'),
        ],
      },
    ],
    { tareas: [BORRADOR] },
  ),
  tipo(
    'traslado',
    'Traslado o vista',
    [
      r('Un escrito, sin plazo fijado', contestar('mza-ca-traslado')),
      r('La contestación de la demanda', op('Contestar y ofrecer nuevas pruebas', 'mza-ca-traslado-responde', 'contesta-traslado')),
      r('Excepciones previas', op('Contestar las excepciones', 'mza-ca-traslado-excepciones', 'contesta-traslado')),
      r('Un incidente', op('Contestar el incidente', 'mza-ca-incidente', 'contesta-traslado')),
      r('Una liquidación', op('Observar la liquidación', 'mza-ca-liquidacion', 'contesta-traslado'), { tareas: REHACER }),
      r('La reposición de la otra parte', op('Contestar la reposición', 'mza-ca-contestar-reposicion', 'contesta-traslado')),
      r('El recurso de nulidad de la otra parte', op('Contestar el recurso de nulidad', 'mza-ca-contestar-nulidad', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es el traslado?' },
  ),
  tipo(
    'resolucion',
    'Un decreto o auto que me perjudica',
    [{ texto: 'Decreto o auto', opciones: [op('Recurso de reposición', 'mza-ca-reposicion', 'reposicion'), op('Pedir aclaración', 'mza-ca-aclaratoria-auto', 'aclaratoria')] }],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      {
        texto: 'Sentencia de la Suprema Corte',
        opciones: [
          op('Recurso de nulidad', 'mza-ca-nulidad', undefined, 'Procede solo en los casos del art. 66 de la Ley 3918.'),
          op('Pedir aclaración', 'mza-ca-aclaratoria-sentencia', 'aclaratoria'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  PERICIA([r('Dictamen', op('Observar la pericia', 'mza-ca-pericia', 'impugna-pericia'))]),
  tipo(
    'alegar',
    'Autos para alegar',
    [r('Hubo prueba', op('Presentar el alegato', 'mza-ca-alegato')), r('No hubo prueba', op('Argumentar en derecho', 'mza-ca-puro-derecho'))],
    { pregunta: '¿Hubo prueba?', tareas: ALEGAR },
  ),
  AUDIENCIA(),
];

const EXCEPCIONES_CABA: Partial<Respuesta> = { extras: [{ titulo: 'Último día para las excepciones previas', reglaId: 'ccayt-excepciones' }] };

const CABA: TipoNotificacion[] = [
  decision(
    [
      r('La demanda va ante el juez', demandar('ccayt-demanda')),
      r('La ley da un recurso directo ante la Cámara', op('Recurso directo', 'ccayt-revision-directa', 'demanda-contenciosa')),
    ],
    '¿Qué vía corresponde?',
  ),
  tipo(
    'demanda',
    'Traslado de una demanda',
    [
      r('Contra la Administración', contestarDemanda('ccayt-contestacion-estado'), EXCEPCIONES_CABA),
      r('De la Administración contra un particular', contestarDemanda('ccayt-contestacion-particular'), EXCEPCIONES_CABA),
      r('Un recurso directo ante la Cámara', contestarDemanda('ccayt-contestacion-directa')),
      r('Desocupación de un bien del Estado', contestarDemanda('ccayt-desocupacion'), { caratula: /\b(?:desocupaci[oó]n|desalojo)\b/i, tareas: CORTAS }),
    ],
    { pregunta: '¿Qué demanda es?', tareas: DEMANDA },
  ),
  tipo(
    'subsanar',
    'Una intimación a corregir mi demanda',
    [{ texto: 'Intimación', opciones: [sinPlazo('Corregir la demanda', ccayt('art. 273'), 'El plazo lo fija el juez, con un máximo de diez días (Ley 189, art. 273).', 'presentacion')] }],
    { tareas: [['Pedirle al cliente los datos o documentos que faltan', 'ya'], BORRADOR] },
  ),
  tipo(
    'pago',
    'Intimación de pago (ejecución fiscal)',
    [
      {
        texto: 'Intimación de pago',
        opciones: [
          sinPlazo(
            'Oponer excepciones',
            ccayt('art. 453'),
            'El art. 453 de la Ley 189 cita de venta al intimado pero no dice en cuántos días se oponen las excepciones: tomá los que da el mandamiento. En la ejecución de sentencia son 5 (art. 406).',
            'excepciones-ejecutivo',
          ),
        ],
      },
    ],
    { avisos: ['Solo se admiten las excepciones del art. 453 de la Ley 189.'], tareas: PAGO },
  ),
  tipo(
    'traslado',
    'Traslado de un escrito o de documentos',
    [
      r('Un escrito, sin plazo fijado', contestar('ccayt-traslado')),
      r('La contestación de la demanda y sus documentos', op('Reconocer o negar los documentos y ampliar la prueba', 'ccayt-traslado-documentos', 'contesta-traslado')),
      r('Excepciones previas', op('Contestar las excepciones', 'ccayt-traslado-excepciones', 'contesta-traslado')),
      r('Excepciones de una ejecución fiscal', op('Contestar las excepciones y ofrecer la prueba', 'ccayt-fiscal-traslado', 'contesta-traslado')),
      r('Excepciones en la ejecución de una sentencia', op('Contestar las excepciones', 'ccayt-ejecucion-traslado', 'contesta-traslado')),
      r('Una reconvención', op('Contestar la reconvención', 'ccayt-contestacion-reconvencion', 'contesta-demanda')),
      r('Un incidente', op('Contestar el incidente y ofrecer la prueba', 'ccayt-incidente', 'contesta-traslado')),
      r('Una liquidación', op('Observar la liquidación', 'ccayt-liquidacion', 'contesta-traslado'), { tareas: REHACER }),
      r('La reposición de la otra parte', op('Contestar la reposición', 'ccayt-contestar-reposicion', 'contesta-traslado')),
      r('El memorial de la otra parte', op('Contestar el memorial', 'ccayt-contestar-memorial', 'contesta-traslado')),
      r('La expresión de agravios de la otra parte', op('Contestar los agravios', 'ccayt-contestar-agravios', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es el traslado?' },
  ),
  tipo(
    'resolucion',
    'Una providencia o resolución que me perjudica',
    [
      {
        texto: 'Resolución',
        opciones: [
          op('Recurso de reposición', 'ccayt-reposicion', 'reposicion'),
          op('Apelación', 'ccayt-apelacion', SIN_FUNDAR, 'Las providencias simples se apelan solo si el perjuicio no se puede reparar en la sentencia. Controlá también el monto mínimo (Ley 189, art. 221).'),
          op('Pedir aclaración', 'ccayt-aclaratoria', 'aclaratoria'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      {
        texto: 'Primera instancia',
        opciones: [
          op('Apelar la sentencia', 'ccayt-apelacion', SIN_FUNDAR, 'Controlá el monto mínimo para apelar (Ley 189, art. 221). En la ejecución fiscal hay otro, que fija el Consejo de la Magistratura (art. 458).'),
          op('Pedir aclaración', 'ccayt-aclaratoria', 'aclaratoria'),
        ],
      },
      {
        texto: 'Cámara',
        avisos: [TSJ_CABA],
        opciones: [
          op('Recurso de inaplicabilidad de ley', 'ccayt-inaplicabilidad', undefined, 'Procede si contradice una sentencia de otra Sala de los dos años anteriores (Ley 189, art. 254).'),
          op('Pedir aclaración', 'ccayt-aclaratoria-camara', 'aclaratoria'),
        ],
      },
    ],
    { pregunta: '¿De dónde es?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Novedades de mi apelación',
    [
      r('La concedieron en relación', op('Presentar el memorial', 'ccayt-memorial')),
      r('La Cámara pide expresar agravios', op('Expresar agravios', 'ccayt-agravios'), {
        extras: [{ titulo: 'Último día para fundar apelaciones diferidas o pedir prueba en Cámara', reglaId: 'ccayt-prueba-camara' }],
      }),
      r('La denegaron', op('Recurso de queja', 'ccayt-queja')),
    ],
    { pregunta: '¿Qué pasó?', tareas: AVISAR_RECURSO },
  ),
  PERICIA([r('Dictamen', op('Pedir explicaciones o impugnar la pericia', 'ccayt-pericia', 'impugna-pericia'))]),
  tipo('alegar', 'Autos para alegar', [r('Autos para alegar', op('Presentar el alegato', 'ccayt-alegato'))], { tareas: ALEGAR }),
  tipo('ejecucion', 'Citación de venta (ejecución de sentencia)', [r('Citación de venta', op('Oponer excepciones', 'ccayt-ejecucion-sentencia', 'excepciones-ejecutivo'))], { tareas: PAGO }),
  AUDIENCIA(),
];

const APELAR_CONSUMO = 'Con el recurso alcanza con enunciar los agravios y la prueba: se amplían en la audiencia ante la Cámara (Ley 6407, arts. 147 y 154).';

const CONSUMO: TipoNotificacion[] = [
  tipo(
    'demanda',
    'Traslado de una demanda',
    [
      r('Proceso ordinario', contestarDemanda('consumo-contestacion-ordinario'), { tareas: CORTAS }),
      r('Proceso ampliado', contestarDemanda('consumo-contestacion-ampliado')),
    ],
    { pregunta: '¿Qué proceso dice la cédula?', tareas: DEMANDA },
  ),
  tipo('subsanar', 'Una intimación a corregir mi demanda', [r('Intimación', op('Corregir la demanda', 'consumo-subsanar', 'presentacion'))], {
    tareas: [['Pedirle al cliente los datos o documentos que faltan', 'ya'], BORRADOR],
  }),
  tipo('pago', 'Intimación de pago por una sentencia', [r('Intimación de pago', op('Pagar o acreditar que se cumplió', 'consumo-intimacion-pago', 'presentacion'))], { tareas: PAGO }),
  tipo(
    'traslado',
    'Traslado de un escrito o de documentos',
    [
      r('Un escrito, en el proceso ordinario', contestar('consumo-traslado-ordinario')),
      r('Un escrito, en el proceso ampliado', contestar('consumo-traslado-ampliado')),
      r('Documentos, en el proceso ampliado', op('Reconocer o negar los documentos', 'consumo-traslado-documentos', 'contesta-traslado')),
      r('Una reconvención, en el proceso ampliado', op('Contestar la reconvención', 'consumo-contestacion-reconvencion', 'contesta-demanda')),
      r('Un incidente', op('Contestar el incidente', 'consumo-incidente', 'contesta-traslado')),
      r('La reposición de la otra parte', op('Contestar la reposición', 'consumo-contestar-reposicion', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es el traslado?' },
  ),
  tipo(
    'resolucion',
    'Una providencia o resolución que me perjudica',
    [
      {
        texto: 'Resolución',
        opciones: [
          op('Recurso de reposición', 'consumo-reposicion', 'reposicion'),
          op('Apelación', 'consumo-apelacion', 'apelacion-interlocutoria', APELAR_CONSUMO),
          op('Pedir aclaración', 'consumo-aclaratoria', 'aclaratoria'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      { texto: 'Primera instancia', opciones: [op('Apelar la sentencia', 'consumo-apelacion', APELAR_FUNDADO, APELAR_CONSUMO), op('Pedir aclaración', 'consumo-aclaratoria', 'aclaratoria')] },
      {
        texto: 'Cámara',
        avisos: [TSJ_CABA],
        opciones: [
          op('Recurso de inaplicabilidad de ley', 'consumo-inaplicabilidad', undefined, 'Procede si contradice una sentencia de otra Sala de los dos años anteriores (Ley 6407, art. 158).'),
          op('Pedir aclaración', 'consumo-aclaratoria', 'aclaratoria'),
        ],
      },
    ],
    { pregunta: '¿De dónde es?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Me denegaron la apelación',
    [r('Proceso ordinario', op('Recurso de queja', 'consumo-queja-ordinario')), r('Proceso ampliado', op('Recurso de queja', 'consumo-queja-ampliado'))],
    { pregunta: '¿En qué proceso?', tareas: AVISAR_RECURSO },
  ),
  tipo('prueba', 'Apertura a prueba', [r('Apertura a prueba', op('Acreditar que se diligenciaron los oficios', 'consumo-oficios', 'presentacion'))], {
    avisos: ['Si no se acredita en ese plazo, se pierde esa prueba de informes (Ley 6407, art. 182).'],
    tareas: [['Mandar los oficios', 'ya'], BORRADOR],
  }),
  PERICIA(
    [{ texto: 'Dictamen', opciones: [{ titulo: 'Impugnar la pericia en la vista de la causa', audiencia: true, modelo: 'impugna-pericia' }] }],
    ['Las explicaciones y las impugnaciones se plantean en la audiencia de vista de causa, con el perito presente (Ley 6407, art. 205): poné ese día.'],
  ),
  AUDIENCIA(['Si el actor falta sin justificar, se lo tiene por desistido. Si falta el demandado, el juicio sigue en rebeldía, con multa (Ley 6407, arts. 223 y 238).']),
];

export const CONTENCIOSOS: Record<string, TipoNotificacion[]> = {
  'caba-contencioso': CABA,
  'caba-consumo': CONSUMO,
  'pba-contencioso': PBA,
  'cba-contencioso': CORDOBA,
  'mza-contencioso': MENDOZA,
};
