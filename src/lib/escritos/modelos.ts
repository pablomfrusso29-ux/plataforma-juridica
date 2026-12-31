// Modelos de escritos, redactados desde cero para la app.
//
// Cada modelo es un texto con campos entre llaves dobles ({{caratula}}). Los
// campos comunes salen del expediente y del perfil; los propios del modelo
// los completa el abogado. Cuando un escrito se funda en un plazo cargado en
// el motor (por ejemplo, la reposición), la norma sale de esa regla: así no
// hay citas escritas a mano que no se hayan cotejado. Los modelos sin regla
// no citan normas. Los de alimentos (alimentos.ts) citan artículos ya cotejados.

import { buscarPlazo, regimenesDe } from '../plazos/regimenes';
import { tienePlazos } from '../plazos/jurisdicciones';
import type { Fuero, Regla } from '../plazos/reglas';

import { MODELOS_ALIMENTOS } from './alimentos';

export type CampoModelo = {
  clave: string;
  etiqueta: string;
  ayuda?: string;
  largo?: boolean;
  /** Dato del problema con el que arranca cuando se usa desde el análisis. */
  desde?: 'hechos' | 'fundamentos' | 'contraparte';
};

export type Modelo = {
  id: string;
  titulo: string;
  /** Fuero al que apunta; null = sirve para cualquiera. */
  fuero: Fuero | null;
  /** Materia con grupo propio en la lista de modelos. */
  materia?: 'alimentos';
  /** Lo que el abogado tiene que saber antes de completarlo. No va en el escrito. */
  avisos?: string[];
  /** Regla del motor de plazos cuya norma se cita, si la hay. */
  reglaId?: string;
  /** Se completa con un dato del expediente: el tablero no lo sugiere. */
  soloExpediente?: true;
  /** Campos propios del modelo, además de los comunes. */
  campos: CampoModelo[];
  /** Sumilla (lo que va arriba a la derecha). */
  sumilla: string;
  cuerpo: string;
};

/** Campos comunes que se completan con el expediente y el perfil. */
export const CAMPOS_COMUNES: CampoModelo[] = [
  { clave: 'organismo', etiqueta: 'Juzgado u organismo' },
  { clave: 'caratula', etiqueta: 'Carátula' },
  { clave: 'numero', etiqueta: 'Número de expediente' },
  { clave: 'cliente', etiqueta: 'Cliente (nombre completo)' },
  { clave: 'rol_cliente', etiqueta: 'Carácter del cliente', ayuda: 'Ej.: parte actora' },
  { clave: 'letrado', etiqueta: 'Letrado/a' },
  { clave: 'matricula', etiqueta: 'Matrícula' },
  { clave: 'domicilio', etiqueta: 'Domicilio constituido' },
];

export const ENCABEZADO = `{{cliente}}, en su carácter de {{rol_cliente}}, con el patrocinio letrado de {{letrado}} (matrícula {{matricula}}), con domicilio constituido en {{domicilio}}, en los autos caratulados «{{caratula}}» (expediente {{numero}}), ante {{organismo}} me presento y digo:`;

export const PETITORIO = `Proveer de conformidad, que SERÁ JUSTICIA.`;

export const MODELOS: Modelo[] = [
  {
    id: 'presentacion',
    titulo: 'Se presenta y constituye domicilio',
    fuero: null,
    campos: [{ clave: 'personeria', etiqueta: 'Cómo se acredita la personería', ayuda: 'Ej.: poder general que se acompaña', largo: true }],
    sumilla: 'SE PRESENTA. CONSTITUYE DOMICILIO. ACREDITA PERSONERÍA.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Vengo a presentarme en estas actuaciones, a constituir domicilio en el indicado y a solicitar que se me tenga por parte.

II. PERSONERÍA
{{personeria}}

III. PETITORIO
Por lo expuesto, solicito:
1. Se me tenga por presentado/a, por parte y por constituido el domicilio.
2. Se agregue la documentación acompañada.

${PETITORIO}`,
  },
  {
    id: 'acompana-documental',
    titulo: 'Acompaña documental',
    fuero: null,
    campos: [{ clave: 'documentos', etiqueta: 'Documentos que se acompañan', ayuda: 'Uno por línea', largo: true }],
    sumilla: 'ACOMPAÑA DOCUMENTAL.',
    cuerpo: `${ENCABEZADO}

Que vengo a acompañar la siguiente documentación:
{{documentos}}

Solicito se la tenga presente y se la agregue a las actuaciones.

${PETITORIO}`,
  },
  {
    id: 'pronto-despacho',
    titulo: 'Solicita pronto despacho',
    fuero: null,
    campos: [
      { clave: 'pendiente', etiqueta: 'Qué está pendiente de resolver', largo: true },
      { clave: 'fecha_pedido', etiqueta: 'Desde cuándo', ayuda: 'Ej.: presentación del 01/02/2026' },
    ],
    sumilla: 'SOLICITA PRONTO DESPACHO.',
    cuerpo: `${ENCABEZADO}

Que se encuentra pendiente de resolución {{pendiente}}, desde {{fecha_pedido}}, sin que a la fecha se haya expedido.

Por ello solicito se dicte pronto despacho.

${PETITORIO}`,
  },
  {
    id: 'autoriza',
    titulo: 'Autoriza a compulsar y retirar',
    fuero: null,
    campos: [{ clave: 'autorizados', etiqueta: 'Personas autorizadas y documento', largo: true }],
    sumilla: 'AUTORIZA.',
    cuerpo: `${ENCABEZADO}

Que autorizo a {{autorizados}} a compulsar las actuaciones, extraer copias, retirar oficios, cédulas y documentación, y realizar todo otro trámite de mero impulso.

${PETITORIO}`,
  },
  {
    id: 'contesta-traslado',
    titulo: 'Contesta traslado o vista',
    fuero: 'civil',
    reglaId: 'civ-traslado',
    campos: [
      { clave: 'que_se_contesta', etiqueta: 'Qué traslado se contesta', ayuda: 'Ej.: el conferido por providencia del 01/02/2026' },
      { clave: 'contestacion', etiqueta: 'Contestación', largo: true },
    ],
    sumilla: 'CONTESTA TRASLADO.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a contestar el traslado {{que_se_contesta}}.

II. CONTESTACIÓN
{{contestacion}}

III. PETITORIO
Solicito se tenga por contestado el traslado en los términos expuestos.

${PETITORIO}`,
  },
  {
    id: 'contesta-cautelar',
    titulo: 'Contesta el pedido de una medida cautelar',
    fuero: 'contencioso',
    reglaId: 'ca-vista-cautelar',
    campos: [
      { clave: 'providencia', etiqueta: 'Providencia que corrió el traslado', ayuda: 'Fecha y, si hubo, su rectificación' },
      { clave: 'antecedentes', etiqueta: 'Antecedentes', largo: true },
      { clave: 'ilegitimidad', etiqueta: 'Por qué el acto no es manifiestamente ilegítimo', largo: true },
      { clave: 'dano', etiqueta: 'Por qué no hay un daño grave o irreparable', largo: true },
      { clave: 'interes_publico', etiqueta: 'Interés público', largo: true },
    ],
    sumilla: 'CONTESTA PEDIDO DE MEDIDA CAUTELAR.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a contestar el pedido de medida cautelar corrido por la providencia {{providencia}}, y solicito su rechazo, con costas.
Esta presentación se limita a la medida cautelar. No contesta la demanda ni consiente su admisión: esta parte se reserva hacerlo cuando se le corra el traslado.

II. ANTECEDENTES
{{antecedentes}}

III. NO HAY UNA ILEGITIMIDAD MANIFIESTA
{{ilegitimidad}}

IV. NO HAY UN DAÑO GRAVE O IRREPARABLE
{{dano}}

V. INTERÉS PÚBLICO
{{interes_publico}}

VI. PETITORIO
Solicito se tenga por contestado el pedido y se rechace la medida cautelar, con costas.

${PETITORIO}`,
  },
  {
    id: 'reposicion',
    titulo: 'Recurso de reposición',
    fuero: 'civil',
    reglaId: 'civ-reposicion',
    campos: [
      { clave: 'providencia', etiqueta: 'Providencia recurrida', ayuda: 'Fecha y contenido' },
      { clave: 'agravios', etiqueta: 'Fundamentos', largo: true },
    ],
    sumilla: 'INTERPONE RECURSO DE REPOSICIÓN.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a interponer recurso de reposición contra la providencia {{providencia}}, solicitando se la revoque por contrario imperio.

II. FUNDAMENTOS
{{agravios}}

III. PETITORIO
Solicito se haga lugar al recurso y se revoque la providencia recurrida.

${PETITORIO}`,
  },
  {
    id: 'aclaratoria',
    titulo: 'Pide aclaración',
    fuero: 'civil',
    reglaId: 'civ-aclaratoria',
    campos: [
      { clave: 'resolucion', etiqueta: 'Resolución', ayuda: 'Fecha y tipo' },
      { clave: 'que_aclarar', etiqueta: 'Qué hay que aclarar, corregir o ampliar', largo: true },
    ],
    sumilla: 'SOLICITA ACLARACIÓN.',
    cuerpo: `${ENCABEZADO}

Que en tiempo y forma ({{norma}}) solicito se aclare la resolución {{resolucion}} en el siguiente sentido:
{{que_aclarar}}

${PETITORIO}`,
  },
  {
    id: 'apelacion-interlocutoria',
    titulo: 'Apela interlocutoria',
    fuero: 'civil',
    reglaId: 'civ-apelacion-interlocutoria',
    campos: [
      { clave: 'resolucion', etiqueta: 'Resolución apelada', ayuda: 'Fecha y contenido' },
      { clave: 'agravios', etiqueta: 'Agravios', largo: true },
    ],
    sumilla: 'INTERPONE RECURSO DE APELACIÓN.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a interponer recurso de apelación contra la resolución {{resolucion}}.

II. AGRAVIOS
{{agravios}}

III. PETITORIO
Solicito se conceda el recurso y, en su oportunidad, se revoque la resolución apelada.

${PETITORIO}`,
  },
  // Los datos de la caducidad salen del cálculo del expediente, con su norma (valoresParaEscrito).
  {
    id: 'impulsa-proceso',
    titulo: 'Impulsa el proceso',
    fuero: 'civil',
    soloExpediente: true,
    campos: [
      { clave: 'pedido', etiqueta: 'Qué se pide para que el proceso avance', ayuda: 'Ej.: se abra la causa a prueba, se libre la cédula de traslado', largo: true },
    ],
    sumilla: 'IMPULSA EL PROCESO.',
    cuerpo: `${ENCABEZADO}

Que vengo a instar el curso del proceso y, según el estado de la causa, solicito:
{{pedido}}

${PETITORIO}`,
  },
  {
    id: 'pide-caducidad',
    titulo: 'Pide la caducidad de la instancia',
    fuero: 'civil',
    soloExpediente: true,
    campos: [
      { clave: 'ultimo_impulso', etiqueta: 'Última actuación que impulsó el proceso', ayuda: 'Qué fue y de qué fecha' },
      { clave: 'plazo_caducidad', etiqueta: 'Plazo de caducidad', ayuda: 'Ej.: tres meses' },
      { clave: 'vencimiento_caducidad', etiqueta: 'Cuándo se cumplió' },
      { clave: 'norma_caducidad', etiqueta: 'Norma' },
    ],
    sumilla: 'SOLICITA SE DECLARE LA CADUCIDAD DE LA INSTANCIA.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que vengo a solicitar que se declare la caducidad de la instancia ({{norma_caducidad}}).

II. FUNDAMENTOS
La última actuación que impulsó el procedimiento fue {{ultimo_impulso}}. Desde entonces transcurrió el plazo de {{plazo_caducidad}}, que se cumplió el {{vencimiento_caducidad}}, sin que se instara el curso del proceso.
Esta parte no consintió ninguna actuación posterior al vencimiento de ese plazo.

III. PETITORIO
Solicito que, previo traslado a la contraria, se declare la caducidad de la instancia, con costas.

${PETITORIO}`,
  },
  {
    id: 'reconsideracion',
    titulo: 'Recurso de reconsideración (administrativo)',
    fuero: 'administrativo',
    reglaId: 'adm-reconsideracion',
    campos: [
      { clave: 'acto', etiqueta: 'Acto recurrido', ayuda: 'Ej.: Resolución N.º 000/2026, notificada el 01/02/2026' },
      { clave: 'agravios', etiqueta: 'Fundamentos', largo: true },
    ],
    sumilla: 'INTERPONE RECURSO DE RECONSIDERACIÓN.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a interponer recurso de reconsideración contra {{acto}}, solicitando se lo revoque.

II. FUNDAMENTOS
{{agravios}}

III. PETITORIO
Solicito se haga lugar al recurso y se revoque el acto recurrido.

Saludo atentamente.`,
  },
  {
    id: 'jerarquico',
    titulo: 'Recurso jerárquico (administrativo)',
    fuero: 'administrativo',
    reglaId: 'adm-jerarquico',
    campos: [
      { clave: 'acto', etiqueta: 'Acto recurrido', ayuda: 'Número, fecha y fecha de notificación' },
      { clave: 'agravios', etiqueta: 'Fundamentos', largo: true },
    ],
    sumilla: 'INTERPONE RECURSO JERÁRQUICO.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a interponer recurso jerárquico contra {{acto}}, solicitando se lo eleve al superior para que lo revoque.

II. FUNDAMENTOS
{{agravios}}

III. PETITORIO
Solicito se eleven las actuaciones, se haga lugar al recurso y se revoque el acto recurrido.

Saludo atentamente.`,
  },
  {
    id: 'aclaratoria-administrativa',
    titulo: 'Aclaratoria (administrativo)',
    fuero: 'administrativo',
    reglaId: 'adm-aclaratoria',
    campos: [
      { clave: 'acto', etiqueta: 'Acto', ayuda: 'Número y fecha' },
      { clave: 'que_aclarar', etiqueta: 'Qué hay que aclarar', largo: true },
    ],
    sumilla: 'SOLICITA ACLARATORIA.',
    cuerpo: `${ENCABEZADO}

Que en tiempo y forma ({{norma}}) solicito se aclare {{acto}} en el siguiente sentido:
{{que_aclarar}}

Saludo atentamente.`,
  },
  {
    id: 'vista-actuaciones',
    titulo: 'Pide vista de las actuaciones (administrativo)',
    fuero: 'administrativo',
    campos: [{ clave: 'motivo', etiqueta: 'Para qué se pide', ayuda: 'Ej.: para preparar el recurso', largo: true }],
    sumilla: 'SOLICITA VISTA.',
    cuerpo: `${ENCABEZADO}

Que solicito se me conceda vista de las actuaciones {{motivo}}, con copia de lo actuado.

Saludo atentamente.`,
  },
  // Los que propone «Llegó una cédula» (src/lib/cedula/flujo.ts). El plazo depende del
  // trámite: la norma que se cita es la del plazo que se eligió ahí.
  {
    id: 'contesta-demanda',
    titulo: 'Contesta demanda',
    fuero: 'civil',
    reglaId: 'civ-contestacion-ordinario',
    soloExpediente: true,
    campos: [
      { clave: 'actora', etiqueta: 'Quién demanda' },
      { clave: 'negativas', etiqueta: 'Negativas', ayuda: 'Negativa general y de cada hecho', largo: true },
      { clave: 'hechos', etiqueta: 'Los hechos según tu cliente', largo: true },
      { clave: 'derecho', etiqueta: 'Derecho', largo: true },
      { clave: 'prueba', etiqueta: 'Prueba que se ofrece', largo: true },
    ],
    sumilla: 'CONTESTA DEMANDA. OFRECE PRUEBA.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a contestar la demanda promovida por {{actora}}, solicitando su rechazo, con costas.

II. NEGATIVAS
{{negativas}}

III. HECHOS
{{hechos}}

IV. DERECHO
{{derecho}}

V. PRUEBA
{{prueba}}

VI. PETITORIO
Solicito:
1. Se tenga por contestada la demanda y por ofrecida la prueba.
2. Se rechace la demanda, con costas.

${PETITORIO}`,
  },
  {
    id: 'apelacion-definitiva',
    titulo: 'Apela sentencia definitiva',
    fuero: 'civil',
    reglaId: 'civ-apelacion-definitiva',
    soloExpediente: true,
    campos: [
      { clave: 'resolucion', etiqueta: 'Sentencia', ayuda: 'Fecha y contenido' },
      { clave: 'agravios', etiqueta: 'Agravios', largo: true },
    ],
    sumilla: 'INTERPONE RECURSO DE APELACIÓN. EXPRESA AGRAVIOS.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a interponer recurso de apelación contra la sentencia {{resolucion}}.

II. AGRAVIOS
{{agravios}}

III. PETITORIO
Solicito se conceda el recurso y, en su oportunidad, se revoque la sentencia apelada.

${PETITORIO}`,
  },
  // En Nación, Buenos Aires, Córdoba y Mendoza se interpone sin fundar: los agravios van después.
  {
    id: 'apelacion-sin-fundar',
    titulo: 'Interpone apelación (se funda después)',
    fuero: 'civil',
    soloExpediente: true,
    avisos: ['Es para lo civil y comercial de Nación, Buenos Aires, Córdoba y Mendoza, y para las interlocutorias de la justicia nacional del trabajo, donde los agravios se presentan más adelante. En Tierra del Fuego usá «Apela sentencia definitiva» o «Apela interlocutoria».'],
    campos: [{ clave: 'resolucion', etiqueta: 'Resolución o sentencia', ayuda: 'Fecha y contenido' }],
    sumilla: 'INTERPONE RECURSO DE APELACIÓN.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a interponer recurso de apelación contra la resolución {{resolucion}}, porque causa gravamen a mi parte.

II. PETITORIO
Solicito se conceda el recurso y, en su oportunidad, se eleven las actuaciones.

${PETITORIO}`,
  },
  {
    id: 'casacion',
    titulo: 'Recurso de casación',
    fuero: 'civil',
    reglaId: 'civ-casacion',
    soloExpediente: true,
    campos: [
      { clave: 'resolucion', etiqueta: 'Sentencia', ayuda: 'Fecha y contenido' },
      { clave: 'procedencia', etiqueta: 'Por qué procede el recurso', ayuda: 'Sentencia recurrible, monto y motivo de casación', largo: true },
      { clave: 'agravios', etiqueta: 'Agravios', largo: true },
    ],
    sumilla: 'INTERPONE RECURSO DE CASACIÓN.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a interponer recurso de casación contra la sentencia {{resolucion}}.

II. PROCEDENCIA
{{procedencia}}

III. FUNDAMENTOS
{{agravios}}

IV. PETITORIO
Solicito se conceda el recurso y, en su oportunidad, se case la sentencia recurrida.

${PETITORIO}`,
  },
  {
    id: 'excepciones-ejecutivo',
    titulo: 'Opone excepciones (ejecutivo)',
    fuero: 'civil',
    reglaId: 'eje-excepciones',
    soloExpediente: true,
    campos: [
      { clave: 'excepciones', etiqueta: 'Excepciones y fundamentos', ayuda: 'Todas en este escrito', largo: true },
      { clave: 'prueba', etiqueta: 'Prueba que se ofrece', largo: true },
    ],
    sumilla: 'OPONE EXCEPCIONES. CONSTITUYE DOMICILIO. OFRECE PRUEBA.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a constituir domicilio en el indicado y a oponer excepciones contra la ejecución promovida.

II. EXCEPCIONES
{{excepciones}}

III. PRUEBA
{{prueba}}

IV. PETITORIO
Solicito:
1. Se me tenga por presentado/a, por parte y por constituido el domicilio.
2. Se tengan por opuestas las excepciones y por ofrecida la prueba.
3. Se haga lugar a las excepciones y se rechace la ejecución, con costas.

${PETITORIO}`,
  },
  {
    id: 'impugna-pericia',
    titulo: 'Pide aclaraciones o impugna la pericia',
    fuero: 'civil',
    reglaId: 'civ-pericia',
    soloExpediente: true,
    campos: [
      { clave: 'dictamen', etiqueta: 'Dictamen', ayuda: 'Perito/a y fecha' },
      { clave: 'observaciones', etiqueta: 'Aclaraciones que se piden o puntos que se impugnan', largo: true },
    ],
    sumilla: 'FORMULA OBSERVACIONES AL DICTAMEN PERICIAL.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a formular observaciones al dictamen pericial {{dictamen}}.

II. OBSERVACIONES
{{observaciones}}

III. PETITORIO
Solicito se tengan por formuladas las observaciones y se dé intervención al perito para que las conteste.

${PETITORIO}`,
  },
  {
    id: 'demanda-contenciosa',
    titulo: 'Demanda contencioso administrativa',
    fuero: 'contencioso',
    reglaId: 'ca-demanda',
    soloExpediente: true,
    campos: [
      { clave: 'demandada', etiqueta: 'A quién se demanda' },
      { clave: 'acto', etiqueta: 'Acto impugnado', ayuda: 'Número, fecha y fecha de notificación' },
      { clave: 'via', etiqueta: 'Cómo se agotó la vía administrativa', largo: true },
      { clave: 'hechos', etiqueta: 'Hechos', largo: true },
      { clave: 'derecho', etiqueta: 'Derecho', largo: true },
      { clave: 'prueba', etiqueta: 'Prueba que se ofrece', largo: true },
    ],
    sumilla: 'PROMUEVE DEMANDA CONTENCIOSO ADMINISTRATIVA.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a promover demanda contencioso administrativa contra {{demandada}}, para que se anule {{acto}}.

II. AGOTAMIENTO DE LA VÍA ADMINISTRATIVA
{{via}}

III. HECHOS
{{hechos}}

IV. DERECHO
{{derecho}}

V. PRUEBA
{{prueba}}

VI. PETITORIO
Solicito se tenga por promovida la demanda, se dé traslado de ella y, oportunamente, se anule el acto impugnado, con costas.

${PETITORIO}`,
  },
  {
    id: 'alzada',
    titulo: 'Recurso de alzada (administrativo)',
    fuero: 'administrativo',
    reglaId: 'adm-alzada',
    soloExpediente: true,
    campos: [
      { clave: 'acto', etiqueta: 'Acto recurrido', ayuda: 'Número, fecha y fecha de notificación' },
      { clave: 'agravios', etiqueta: 'Fundamentos', ayuda: 'Solo razones de legitimidad', largo: true },
    ],
    sumilla: 'INTERPONE RECURSO DE ALZADA.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a interponer recurso de alzada contra {{acto}}, por razones de legitimidad, solicitando se lo revoque.

II. FUNDAMENTOS
{{agravios}}

III. PETITORIO
Solicito se eleven las actuaciones, se haga lugar al recurso y se revoque el acto recurrido.

Saludo atentamente.`,
  },
  {
    id: 'alegato-administrativo',
    titulo: 'Alegato (administrativo)',
    fuero: 'administrativo',
    reglaId: 'adm-alegato',
    soloExpediente: true,
    campos: [
      { clave: 'prueba', etiqueta: 'Qué quedó probado', largo: true },
      { clave: 'conclusion', etiqueta: 'Conclusión', largo: true },
    ],
    sumilla: 'PRESENTA ALEGATO.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a alegar sobre la prueba producida.

II. LA PRUEBA
{{prueba}}

III. CONCLUSIÓN
{{conclusion}}

IV. PETITORIO
Solicito se tenga por presentado el alegato y se resuelva conforme a lo pedido.

Saludo atentamente.`,
  },
  {
    id: 'mejora-fundamentos',
    titulo: 'Mejora los fundamentos del recurso (administrativo)',
    fuero: 'administrativo',
    reglaId: 'adm-mejorar-recurso',
    soloExpediente: true,
    campos: [
      { clave: 'recurso', etiqueta: 'Recurso', ayuda: 'Cuál y contra qué acto' },
      { clave: 'agravios', etiqueta: 'Fundamentos que se agregan', largo: true },
    ],
    sumilla: 'MEJORA FUNDAMENTOS DEL RECURSO.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a mejorar y ampliar los fundamentos del recurso {{recurso}}.

II. FUNDAMENTOS
{{agravios}}

III. PETITORIO
Solicito se tengan por ampliados los fundamentos y se haga lugar al recurso.

Saludo atentamente.`,
  },
  {
    id: 'contesta-vista-administrativa',
    titulo: 'Contesta vista, traslado o intimación (administrativo)',
    fuero: 'administrativo',
    reglaId: 'adm-supletorio',
    soloExpediente: true,
    campos: [
      { clave: 'que_se_contesta', etiqueta: 'Qué se contesta', ayuda: 'Vista, traslado o intimación, con su fecha' },
      { clave: 'contestacion', etiqueta: 'Contestación', largo: true },
      { clave: 'prueba', etiqueta: 'Prueba que se ofrece', largo: true },
    ],
    sumilla: 'CONTESTA. OFRECE PRUEBA.',
    cuerpo: `${ENCABEZADO}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a contestar {{que_se_contesta}}.

II. CONTESTACIÓN
{{contestacion}}

III. PRUEBA
{{prueba}}

IV. PETITORIO
Solicito se tenga por contestado y por ofrecida la prueba, y se resuelva conforme a lo expuesto.

Saludo atentamente.`,
  },
  ...MODELOS_ALIMENTOS,
];

/**
 * Regla en la que se funda el escrito. El mismo modelo sirve para plazos
 * distintos (una sentencia se apela en 15, 6 o 5 días): si se eligió uno,
 * `valores.regla_id` lo guarda y pisa el del modelo.
 */
export function reglaDelModelo(m: Modelo, valores: Record<string, string> = {}): Omit<Regla, 'fuero'> | null {
  const id = valores.regla_id || m.reglaId;
  return id ? (buscarPlazo(id)?.regla ?? null) : null;
}

/** Lo que va en {{norma}} cuando el plazo no sale de una regla del motor (valor de `regla_id`). */
export const NORMA_SIN_REGLA: Record<string, string> = {
  cedula: 'plazo fijado en la cédula',
  'lab-audiencia': 'Ley 147 (TDF), art. 642.2',
  'a-mano': '[completar: norma del plazo]',
};

/** Modelos y campos que pueden arrancar con la fecha de notificación. */
const CAMPO_NOTIFICADO: [clave: string, texto: string][] = [
  ['acto', '[completar: número y fecha del acto], según notificación del'],
  ['resolucion', '[completar: fecha y contenido], notificada el'],
  ['providencia', '[completar: fecha y contenido], notificada el'],
  ['dictamen', '[completar: perito/a y fecha], notificado el'],
];

/** Lo que ya se sabe por la cédula, para no volver a pedirlo en el escrito. */
export function valoresDesdeCedula(modelo: Modelo, fecha: string, reglaId: string): Record<string, string> {
  const campo = CAMPO_NOTIFICADO.find(([clave]) => modelo.campos.some((c) => c.clave === clave));
  return { ...(reglaId ? { regla_id: reglaId } : {}), ...(campo && fecha ? { [campo[0]]: `${campo[1]} ${fecha}` } : {}) };
}

// --- Aclaratoria y reposición, en cualquier provincia ------------------------------

/** Los modelos que también se pueden redactar con IA (supabase/functions/redactar-recurso). */
export const CON_IA = ['aclaratoria', 'reposicion'];

/** Cuando el fuero no está entre los cargados: el escrito sale sin norma, con la marca para completarla. */
export const OTRO_FUERO = 'a-mano';

/** Los plazos cargados para ese recurso en los tribunales de la provincia. */
export function plazosDelRecurso(modeloId: string, jurisdiccion: string): { valor: string; etiqueta: string }[] {
  if (!tienePlazos(jurisdiccion)) return [];
  return regimenesDe(jurisdiccion)
    .filter((r) => r.tipoDias === 'habiles_judiciales')
    .flatMap((r) => {
      const suyos = r.reglas.filter((x) => new RegExp(`^[a-z]+(-[a-z]+)?-${modeloId}(-(camara|auto|sentencia))?$`).test(x.id) && !x.id.includes('contestar') && !x.id.includes('traslado'));
      return suyos.map((x) => ({ valor: x.id, etiqueta: suyos.length > 1 ? `${r.nombre}: ${x.titulo}` : r.nombre }));
    });
}

const POR_FUERO: [RegExp, RegExp][] = [
  [/labor|trabaj/i, /-lab-/],
  [/famil/i, /-fam-/],
  [/contencios/i, /-ca-|^ccayt-/],
  [/consum/i, /^consumo-/],
  [/civil|comercial/i, /^(civ|nac|pba|cba|mza)-(aclaratoria|reposicion)/],
];

/** El plazo que corresponde por el fuero del expediente. Vacío si hay más de uno posible: lo elige el abogado. */
export function plazoPorFuero(opciones: { valor: string }[], jurisdiccion: string, fuero: string | null): string {
  // Sin nada cargado para la provincia no hay qué elegir.
  if (!opciones.length) return OTRO_FUERO;
  // En Tierra del Fuego la Ley 147 es la única para lo civil, lo laboral y lo de familia.
  if (jurisdiccion === 'tdf') return /contencios/i.test(fuero ?? '') ? '' : opciones[0].valor;
  const regla = POR_FUERO.find(([f]) => f.test(fuero ?? ''))?.[1];
  const suyos = regla ? opciones.filter((x) => regla.test(x.valor)) : [];
  return suyos.length === 1 ? suyos[0].valor : '';
}

/** Un movimiento del expediente como lo pide el campo de la resolución. */
export const comoResolucion = (m: { fecha: string; titulo: string; descripcion: string | null }) =>
  `del ${m.fecha.split('-').reverse().join('/')}: ${m.titulo}${m.descripcion ? `. ${m.descripcion}` : ''}`;

/** El escrito de la IA con el encabezado y el cierre de los modelos, que llevan los datos ya cargados. */
export const conEncabezado = (m: Modelo, r: { sumilla: string; cuerpo: string }): Modelo => ({ ...m, sumilla: r.sumilla, cuerpo: `${ENCABEZADO}\n\n${r.cuerpo}\n\n${PETITORIO}` });
