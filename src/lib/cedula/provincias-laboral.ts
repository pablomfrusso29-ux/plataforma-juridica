// «Llegó una cédula» en lo laboral, fuera de Tierra del Fuego: qué plazo sigue
// a cada notificación. Los días y la norma salen de
// src/lib/plazos/regimenes-fueros.ts; la relación se leyó el 31/12/2026 en cada
// código. Si falta un dato para saber el plazo, se pregunta.
import { AVISAR_RECURSO, BORRADOR, DEMANDA, PEDIR_VERSION, type Respuesta, type TipoNotificacion } from './flujo';
import { ALEGAR, AUDIENCIA, contestar, contestarDemanda, op, PAGO, PERICIA, r, REHACER, SIN_FUNDAR, tipo } from './piezas';

const LEGAJO: TipoNotificacion['tareas'] = [['Pedirle recibos, legajo, contratos y registros', 'ya'], ...DEMANDA];
const APELAR_FUNDADO = 'apelacion-definitiva';
const DEPOSITO: TipoNotificacion['tareas'] = [...AVISAR_RECURSO, ['Ver con el cliente el depósito para recurrir', 'ya']];

const subsanar = (reglaId: string) =>
  tipo('subsanar', 'Una intimación a corregir mi demanda', [r('Intimación', op('Corregir la demanda', reglaId, 'presentacion'))], {
    tareas: [['Pedirle al cliente los datos o documentos que faltan', 'ya'], BORRADOR],
  });

const NACION: TipoNotificacion[] = [
  tipo('demanda', 'Traslado de una demanda', [r('Demanda', contestarDemanda('nac-lab-contestacion'))], { tareas: LEGAJO }),
  subsanar('nac-lab-subsanar'),
  tipo('pago', 'Citación en un juicio ejecutivo', [r('Citación', op('Oponer excepciones', 'nac-lab-ejecutivo-excepciones', 'excepciones-ejecutivo'))], { tareas: PAGO }),
  tipo(
    'traslado',
    'Traslado, vista o intimación',
    [
      r('La contestación de la demanda y sus documentos', contestar('nac-lab-traslado-responde'), {
        avisos: ['Hay que reconocer o negar los documentos que acompañó la demandada (Ley 18.345, art. 71).'],
      }),
      r('Una reconvención', op('Contestar la reconvención y ofrecer la prueba', 'nac-lab-contestacion-reconvencion', 'contesta-demanda')),
      r('Reconocer documentos agregados después', op('Reconocer o negar los documentos', 'nac-lab-documentos', 'contesta-traslado')),
      r('Otro escrito', contestar('nac-lab-traslado')),
      r('La reposición de la otra parte', op('Contestar la reposición', 'nac-lab-contestar-reposicion', 'contesta-traslado')),
      r('La expresión de agravios de la otra parte', op('Contestar los agravios', 'nac-lab-contestar-agravios', 'contesta-traslado')),
      r('El recurso extraordinario de la otra parte', op('Contestar el recurso extraordinario', 'nac-lab-contestar-extraordinario', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es?' },
  ),
  tipo(
    'resolucion',
    'Una providencia o resolución que me perjudica',
    [
      {
        texto: 'Una providencia o interlocutoria',
        opciones: [
          op('Recurso de reposición', 'nac-lab-reposicion', 'reposicion'),
          op(
            'Apelación',
            'nac-lab-apelacion-interlocutoria',
            SIN_FUNDAR,
            'Antes de apelar, controlá que sea apelable (Ley 18.345, arts. 105 y 106). Si resuelve sobre la competencia o la falta de legitimación, la reforma de la Ley 27.802 dice que la apelación no espera a la sentencia (art. 110): controlá si hay que fundarla ahora.',
          ),
          op('Pedir aclaración', 'nac-lab-aclaratoria', 'aclaratoria'),
        ],
      },
      { texto: 'Una medida cautelar', opciones: [op('Apelar la medida cautelar', 'nac-lab-apelacion-sentencia', 'apelacion-interlocutoria')] },
    ],
    { pregunta: '¿Qué resuelve?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      {
        texto: 'Primera instancia',
        opciones: [
          op('Apelar la sentencia', 'nac-lab-apelacion-sentencia', APELAR_FUNDADO, 'Controlá el monto mínimo para apelar (Ley 18.345, art. 106). Si tenías apelaciones diferidas, se fundan en este mismo plazo (art. 117).'),
          op('Pedir aclaración', 'nac-lab-aclaratoria', 'aclaratoria'),
        ],
      },
      { texto: 'Cámara', opciones: [op('Recurso extraordinario federal', 'nac-lab-extraordinario'), op('Pedir aclaración', 'nac-lab-aclaratoria', 'aclaratoria')] },
    ],
    { pregunta: '¿De dónde es?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Me denegaron un recurso',
    [
      r('La apelación de la sentencia o de una cautelar', op('Recurso de queja', 'nac-lab-queja')),
      r('Otra apelación, anterior a la sentencia', op('Manifestar que se recurre la denegatoria', 'nac-lab-queja-diferida')),
      r('El recurso extraordinario', op('Queja ante la Corte Suprema', 'nac-lab-queja-csjn')),
    ],
    { pregunta: '¿Cuál?', tareas: AVISAR_RECURSO },
  ),
  PERICIA([r('Dictamen', op('Impugnar la pericia', 'nac-lab-pericia', 'impugna-pericia'))]),
  tipo('alegar', 'Autos para alegar', [r('Autos para alegar', op('Presentar el alegato', 'nac-lab-alegato'))], { tareas: ALEGAR }),
  AUDIENCIA(),
];

const EXTRAORDINARIOS_PBA: Respuesta = {
  texto: 'Sentencia',
  opciones: [
    op('Recurso de inaplicabilidad de ley', 'pba-lab-inaplicabilidad'),
    op('Recurso extraordinario de nulidad', 'pba-lab-nulidad-extraordinaria'),
    op('Recurso de inconstitucionalidad', 'pba-lab-inconstitucionalidad'),
    op('Pedir aclaración', 'pba-lab-aclaratoria', 'aclaratoria'),
  ],
  // La sentencia se notifica junto con la liquidación (arts. 16 inc. g y 59).
  extras: [{ titulo: 'Último día para observar la liquidación', reglaId: 'pba-lab-liquidacion' }],
  avisos: ['Si la sentencia condena, para recurrir hay que depositar el capital, los intereses y las costas, salvo los honorarios de los letrados de la parte que recurre (Ley 15.057, art. 83).'],
};

const PBA: TipoNotificacion[] = [
  tipo('demanda', 'Traslado de una demanda', [r('Demanda', contestarDemanda('pba-lab-contestacion'))], { tareas: LEGAJO }),
  subsanar('pba-lab-subsanar'),
  tipo(
    'traslado',
    'Traslado de un escrito',
    [
      r('La contestación de la demanda, con o sin excepciones', contestar('pba-lab-traslado-responde'), {
        avisos: ['Hay que reconocer o negar los documentos que acompañó la otra parte y se puede ampliar la prueba sobre los hechos nuevos (Ley 15.057, art. 34).'],
      }),
      r('Una reconvención', op('Contestar la reconvención y ofrecer la prueba', 'pba-lab-contestacion-reconvencion', 'contesta-demanda')),
      r('La contestación de mi reconvención', contestar('pba-lab-traslado-responde')),
      r('La revocatoria de la otra parte', op('Contestar la revocatoria', 'pba-lab-contestar-reposicion', 'contesta-traslado')),
      r('Una liquidación', op('Observar la liquidación', 'pba-lab-liquidacion', 'contesta-traslado'), { tareas: REHACER }),
    ],
    { pregunta: '¿De qué es el traslado?' },
  ),
  tipo(
    'resolucion',
    'Una providencia o resolución que me perjudica',
    [{ texto: 'Resolución', opciones: [op('Recurso de revocatoria', 'pba-lab-reposicion', 'reposicion'), op('Pedir aclaración', 'pba-lab-aclaratoria', 'aclaratoria')] }],
    { tareas: AVISAR_RECURSO },
  ),
  tipo('sentencia', 'La sentencia del tribunal del trabajo', [EXTRAORDINARIOS_PBA], { tareas: DEPOSITO }),
  tipo('recurso', 'Me denegaron un recurso extraordinario', [r('Denegatoria', op('Queja ante la Suprema Corte', 'pba-lab-queja-scba'))], { tareas: AVISAR_RECURSO }),
  PERICIA([r('Dictamen', op('Pedir explicaciones o impugnar la pericia', 'pba-lab-pericia', 'impugna-pericia'))]),
  tipo(
    'audiencia',
    'Una audiencia',
    [
      { texto: 'Audiencia preliminar u otra', opciones: [{ titulo: 'Ir a la audiencia', audiencia: true }] },
      {
        texto: 'Vista de la causa',
        opciones: [{ titulo: 'Ir a la vista de la causa', audiencia: true }],
        extras: [{ titulo: 'Último día para denunciar hechos nuevos', reglaId: 'pba-lab-hechos-nuevos' }],
      },
    ],
    {
      pregunta: '¿Cuál?',
      tareas: [['Avisarle al cliente y ver si tiene que ir en persona', 'ya'], ['Preparar la audiencia con el cliente', 'borrador']],
      despues: undefined,
    },
  ),
];

const CORDOBA: TipoNotificacion[] = [
  tipo(
    'demanda',
    'Citación por una demanda',
    [
      {
        texto: 'Juicio común: cita a la audiencia de conciliación',
        opciones: [{ titulo: 'Ir a la conciliación y contestar la demanda', audiencia: true, modelo: 'contesta-demanda' }],
        avisos: ['Si no hay acuerdo, en esa audiencia se contesta la demanda, se reconviene y se oponen las excepciones (Ley 7987, arts. 47 y 51): llevá el escrito listo.'],
        tareas: [
          ['Avisarle al cliente que tiene que ir a la audiencia', 'ya'],
          ['Pedirle recibos, legajo, contratos y registros', 'ya'],
          PEDIR_VERSION,
          ['Tener lista la contestación', 'borrador'],
        ],
      },
      r('Procedimiento abreviado: contestar por escrito', contestarDemanda('cba-lab-contestacion-abreviado')),
    ],
    { pregunta: '¿Qué trámite dice la cédula?', tareas: LEGAJO },
  ),
  tipo('pago', 'Citación de remate (ejecutivo)', [r('Citación de remate', op('Oponer excepciones', 'cba-lab-ejecutivo-excepciones', 'excepciones-ejecutivo'))], {
    avisos: ['La prueba se ofrece al oponer las excepciones (Ley 7987, art. 73).'],
    tareas: PAGO,
  }),
  tipo(
    'traslado',
    'Traslado, vista o emplazamiento',
    [
      r('La contestación de la demanda, en un abreviado', op('Contestar las excepciones y ampliar la prueba', 'cba-lab-traslado-abreviado', 'contesta-traslado')),
      r('Una reconvención', op('Contestar la reconvención', 'cba-lab-contestacion-reconvencion', 'contesta-demanda')),
      r('Un incidente', op('Contestar el incidente y ofrecer la prueba', 'cba-lab-incidente', 'contesta-traslado')),
      r('Excepciones de un ejecutivo', op('Contestar las excepciones', 'cba-lab-ejecutivo-traslado', 'contesta-traslado')),
      r('La reposición de la otra parte', op('Contestar la reposición', 'cba-lab-contestar-reposicion', 'contesta-traslado')),
      r('La apelación de la otra parte', op('Contestar los agravios o adherir', 'cba-lab-contestar-agravios', 'contesta-traslado')),
      r('La apelación de la otra parte, en un abreviado', op('Contestar los agravios o adherir', 'cba-lab-contestar-agravios-abreviado', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es?' },
  ),
  tipo('prueba', 'Emplazamiento para ofrecer la prueba', [r('Emplazamiento', op('Ofrecer la prueba', 'cba-lab-ofrecer-prueba'))], {
    tareas: [['Pedirle al cliente testigos y documentos', 'ya'], BORRADOR],
  }),
  tipo('avocamiento', 'El avocamiento del tribunal de sentencia', [r('Avocamiento', op('Recusar, si hay motivo', 'cba-lab-recusacion'))], {
    tareas: [['Revisar quiénes integran el tribunal', 'ya']],
  }),
  tipo(
    'resolucion',
    'Un decreto o auto que me perjudica',
    [
      {
        texto: 'Decreto o auto',
        opciones: [
          op('Recurso de reposición', 'cba-lab-reposicion', 'reposicion'),
          op('Apelación', 'cba-lab-apelacion', 'apelacion-interlocutoria', 'La resolución tiene que causar un gravamen irreparable o estar declarada apelable (Ley 7987, art. 94). En el abreviado solo se apela la sentencia (art. 83 septies).'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      r('Cámara o Sala, en un juicio común', op('Recurso de casación', 'cba-lab-casacion', 'casacion', 'Procede solo por los motivos del art. 99 de la Ley 7987.')),
      r('Juez de conciliación, en un abreviado', op('Apelar la sentencia', 'cba-lab-apelacion-abreviado', APELAR_FUNDADO)),
      r(
        'Cámara, que resolvió la apelación de un abreviado',
        op('Recurso de casación', 'cba-lab-casacion', 'casacion', 'En el abreviado, la casación por error en la aplicación de la ley solo procede si hay fallos contradictorios (Ley 7987, art. 99).'),
      ),
    ],
    { pregunta: '¿De dónde es?', tareas: AVISAR_RECURSO },
  ),
  tipo(
    'recurso',
    'Me denegaron un recurso',
    [
      r('El tribunal superior está en la misma circunscripción', op('Recurso directo (queja)', 'cba-lab-recurso-directo')),
      r('Está en otra circunscripción', op('Recurso directo (queja)', 'cba-lab-recurso-directo-distinta')),
    ],
    { pregunta: '¿Dónde está el tribunal que tiene que resolverlo?', tareas: AVISAR_RECURSO },
  ),
  tipo('administrativa', 'Una sanción de la autoridad del trabajo', [r('Sanción', op('Apelar la sanción', 'cba-lab-multa-administrativa', 'apelacion-interlocutoria'))], { administrativa: true, tareas: AVISAR_RECURSO }),
  AUDIENCIA(),
];

const MENDOZA: TipoNotificacion[] = [
  tipo('demanda', 'Traslado de una demanda', [r('Demanda', contestarDemanda('mza-lab-contestacion'))], { tareas: LEGAJO }),
  tipo('pago', 'Una sentencia monitoria', [r('Sentencia monitoria', op('Oponerse a la sentencia monitoria', 'mza-lab-monitorio-oposicion', 'excepciones-ejecutivo'))], {
    avisos: ['Si no hay oposición, la sentencia monitoria queda firme (CPCCT Mendoza, art. 235.V).'],
    tareas: PAGO,
  }),
  tipo(
    'traslado',
    'Traslado de un escrito',
    [
      r('La contestación de la demanda', op('Ampliar la prueba por los hechos nuevos', 'mza-lab-traslado-responde', 'contesta-traslado')),
      r('Una reconvención o excepciones previas', op('Contestar y ofrecer la prueba', 'mza-lab-traslado-reconvencion', 'contesta-traslado')),
      r('Un incidente', op('Contestar el incidente y ofrecer la prueba', 'mza-lab-incidente', 'contesta-traslado')),
      r('La oposición a una sentencia monitoria', op('Contestar la oposición', 'mza-lab-monitorio-traslado', 'contesta-traslado')),
      r('El recurso extraordinario de la otra parte', op('Contestar el recurso extraordinario', 'mza-lab-contestar-extraordinario', 'contesta-traslado')),
    ],
    { pregunta: '¿De qué es el traslado?' },
  ),
  tipo('resolucion', 'Un decreto o auto que me perjudica', [r('Decreto o auto', op('Recurso de reposición', 'mza-lab-reposicion', 'reposicion'))], { tareas: AVISAR_RECURSO }),
  tipo(
    'sentencia',
    'Una sentencia',
    [
      {
        texto: 'Sentencia de la Cámara del Trabajo',
        opciones: [
          op('Recurso extraordinario provincial', 'mza-lab-extraordinario', undefined, 'Lleva un depósito previo, con excepciones (CPCCT Mendoza, art. 146.IV).'),
          op('Pedir aclaración', 'mza-lab-aclaratoria', 'aclaratoria'),
        ],
      },
    ],
    { tareas: AVISAR_RECURSO },
  ),
  tipo(
    'administrativa',
    'Una resolución de la autoridad del trabajo',
    [
      r('Una multa', op('Apelar la multa', 'mza-lab-apelacion-multa', 'apelacion-interlocutoria')),
      r('No concedieron mi apelación de una multa', op('Ir directo a la Cámara', 'mza-lab-queja-multa')),
      r('Otra resolución', op('Apelar la resolución', 'mza-lab-apelacion-administrativa', 'apelacion-interlocutoria')),
    ],
    { administrativa: true, pregunta: '¿Qué resuelve?', tareas: AVISAR_RECURSO },
  ),
  AUDIENCIA(),
];

export const LABORAL: Record<string, TipoNotificacion[]> = {
  'nac-laboral': NACION,
  'pba-laboral': PBA,
  'cba-laboral': CORDOBA,
  'mza-laboral': MENDOZA,
};
