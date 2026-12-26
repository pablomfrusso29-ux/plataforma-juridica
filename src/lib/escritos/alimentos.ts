// Modelos de escritos de alimentos, para los dos lados del reclamo.
//
// A diferencia de los de modelos.ts, estos citan artículos en el texto: cada
// uno se cotejó el 26/12/2026 con la norma cargada en la Biblioteca, y un test
// controla que no aparezca ninguno que no esté en NORMAS_COTEJADAS. Los fallos
// van solo en los avisos: qué fallo se cita en el escrito lo decide el abogado.

import type { CampoModelo, Modelo } from './modelos';

/** Artículos que se pueden citar en estos modelos. */
export const NORMAS_COTEJADAS: Record<string, string[]> = {
  'Ley provincial 147': ['433.2', '438.2', '586', '587', '588', '589', '590', '591', '592.1', '592.2', '593.1', '595', '596', '598.1', '598.2'],
  'Ley provincial 804': ['18'],
  'Ley provincial 531': ['3', '4', '5'],
  'Ley provincial 162': ['13 inc. i'],
  'Código Civil y Comercial': ['541', '543', '544', '547', '548', '550', '551', '552', '554', '658', '659', '660', '661', '669', '670'],
};

const CIERRE = `Proveer de conformidad, que SERÁ JUSTICIA.`;

/** Todavía no hay expediente: no se piden la carátula ni el número. */
const INICIO = `{{cliente}}, DNI {{documento}}, con domicilio real en {{domicilio_real}}, {{calidad}}, con el patrocinio letrado de {{letrado}} (matrícula {{matricula}}), con domicilio constituido en {{domicilio}}, ante {{organismo}} me presento y digo:`;

const EN_AUTOS = `{{cliente}}, en su carácter de {{rol_cliente}}, con el patrocinio letrado de {{letrado}} (matrícula {{matricula}}), con domicilio constituido en {{domicilio}}, en los autos caratulados «{{caratula}}» (expediente {{numero}}), ante {{organismo}} me presento y digo:`;

const DOCUMENTO: CampoModelo = { clave: 'documento', etiqueta: 'DNI del cliente' };
const DOMICILIO_REAL: CampoModelo = { clave: 'domicilio_real', etiqueta: 'Domicilio real' };
const CALIDAD: CampoModelo = {
  clave: 'calidad',
  etiqueta: 'En qué carácter reclama',
  ayuda: 'Ej.: en representación de sus hijos menores de edad, o por derecho propio si reclama el hijo mayor',
};
const OTRA_PARTE: CampoModelo = { clave: 'otra_parte', etiqueta: 'La otra parte (nombre completo)', desde: 'contraparte' };
const DOMICILIO_OTRA: CampoModelo = { clave: 'domicilio_otra', etiqueta: 'Domicilio de la otra parte' };
const HIJOS: CampoModelo = {
  clave: 'hijos',
  etiqueta: 'Para quién es la cuota',
  ayuda: 'Nombre, DNI y fecha de nacimiento de cada hijo',
  largo: true,
};
const HECHOS: CampoModelo = {
  clave: 'hechos',
  etiqueta: 'Hechos',
  ayuda: 'Con quién viven los hijos, quién los cuida cada día y qué se viene pagando',
  largo: true,
  desde: 'hechos',
};
const GASTOS: CampoModelo = {
  clave: 'gastos',
  etiqueta: 'Gastos del mes',
  ayuda: 'Alquiler, comida, escuela, salud, ropa: uno por línea, con su monto',
  largo: true,
};
const CAUDAL: CampoModelo = {
  clave: 'caudal',
  etiqueta: 'Trabajo, ingresos y bienes de quien debe pagar',
  ayuda: 'Aunque sea aproximado. Si es informal: cuántos días al mes y cuánto por día',
  largo: true,
};
const CUOTA: CampoModelo = {
  clave: 'cuota',
  etiqueta: 'Cuota que se pide',
  ayuda: 'Monto o porcentaje. Lo decidís vos: la app no recomienda uno',
};
const CUOTA_PROVISORIA: CampoModelo = { ...CUOTA, clave: 'cuota_provisoria', etiqueta: 'Cuota provisoria que se pide' };
const ACTUALIZACION: CampoModelo = {
  clave: 'actualizacion',
  etiqueta: 'Cómo se actualiza',
  ayuda: 'Ej.: cada tres meses por el IPC, o con el sueldo si es un porcentaje',
};
const URGENCIA: CampoModelo = {
  clave: 'urgencia',
  etiqueta: 'Por qué no se puede esperar la sentencia',
  ayuda: 'Qué gastos no se están cubriendo',
  largo: true,
};
const PRUEBA: CampoModelo = {
  clave: 'prueba',
  etiqueta: 'Prueba',
  ayuda: 'Documental, informes al empleador, ARCA y bancos, y hasta tres testigos',
  largo: true,
};
const MEDIACION: CampoModelo = {
  clave: 'mediacion',
  etiqueta: 'Qué pasó con la mediación',
  ayuda: 'Fecha en que se presentó el formulario y cómo terminó. Si no la hubo todavía, decilo',
  largo: true,
};
const FUNDAMENTOS: CampoModelo = {
  clave: 'fundamentos',
  etiqueta: 'Otras normas y fallos',
  ayuda: 'Si no hay, borrá ese renglón del texto',
  largo: true,
  desde: 'fundamentos',
};
const GASTOS_ANTERIORES: CampoModelo = {
  clave: 'gastos_anteriores',
  etiqueta: 'Lo gastado antes del reclamo',
  ayuda: 'En este juicio o aparte: lo decidís vos. Es un derecho propio del progenitor que pagó. Si va aparte: «Hago reserva de reclamarlo por separado»',
  largo: true,
};

const AVISO_CUOTA =
  'Ejemplos de fallos, en casos muy distintos entre sí: 30% de los ingresos para dos hijos (Cámara Norte, 11299/2025) y 13% provisorio (Cámara Norte, 11417/2025). No son una recomendación.';
const AVISO_INGRESOS = 'Sin datos de los ingresos del otro, la cuota puede salir más baja (Cámara Norte, 11400/2025).';
const AVISO_MEDIACION =
  'La mediación previa es obligatoria en alimentos: para demandar hay que acompañar la constancia (Ley provincial 804, art. 18). La cuota provisoria se pide directo al juez.';
const AVISO_APELAR_INCIDENTE =
  'Ningún fallo leído resuelve en cuántos días se apela lo decidido en un incidente de aumento, reducción o cese: conviene presentar dentro de los 5.';

const DERECHO_CUOTA = `La obligación alcanza a los dos progenitores, aunque el cuidado personal esté a cargo de uno (Código Civil y Comercial, art. 658), y comprende manutención, educación, esparcimiento, vestimenta, habitación, asistencia y gastos por enfermedad (Código Civil y Comercial, art. 659). Las tareas cotidianas de quien cuida a los hijos tienen valor económico y son un aporte a su manutención (Código Civil y Comercial, art. 660).`;

const DERECHO_PROVISORIA = `El juez puede fijar alimentos provisorios desde el principio de la causa (Código Civil y Comercial, art. 544) y debe pronunciarse sobre la cuota provisoria antes de derivar el caso a mediación (Ley provincial 804, art. 18).`;

export const MODELOS_ALIMENTOS: Modelo[] = [
  {
    id: 'alim-intimacion',
    titulo: 'Intimación por alimentos (carta documento)',
    fuero: 'civil',
    materia: 'alimentos',
    avisos: [
      'Desde que la otra parte la recibe hay 6 meses para demandar. Si se pasan, no se puede cobrar desde esa fecha (Código Civil y Comercial, art. 669).',
      AVISO_CUOTA,
    ],
    campos: [
      { clave: 'lugar_fecha', etiqueta: 'Lugar y fecha' },
      OTRA_PARTE, DOMICILIO_OTRA, DOCUMENTO, CALIDAD, HIJOS, HECHOS, CUOTA,
      { clave: 'plazo', etiqueta: 'Plazo para pagar', ayuda: 'Ej.: cinco días' },
      { clave: 'como_pagar', etiqueta: 'Dónde se paga', ayuda: 'CBU o alias' },
    ],
    sumilla: 'CARTA DOCUMENTO. INTIMA PAGO DE ALIMENTOS.',
    cuerpo: `{{lugar_fecha}}

Destinatario: {{otra_parte}}
Domicilio: {{domicilio_otra}}

{{cliente}}, DNI {{documento}}, {{calidad}}, lo/la intimo a que en el plazo de {{plazo}} de recibida la presente comience a pagar una cuota alimentaria mensual de {{cuota}}, por mes adelantado, en {{como_pagar}}, a favor de:
{{hijos}}

{{hechos}}

La presente es interpelación fehaciente en los términos de los arts. 548 y 669 del Código Civil y Comercial: los alimentos se deben desde su recepción. Si no cumple, iniciaré las acciones judiciales que correspondan, con costas a su cargo.

Queda usted debidamente notificado/a.`,
  },
  {
    id: 'alim-mediacion',
    titulo: 'Requerimiento de mediación por alimentos',
    fuero: 'civil',
    materia: 'alimentos',
    avisos: [
      'El Centro de Mediación tiene su propio formulario (Ley provincial 804, Anexo III, art. 1): este texto trae los datos que pide, para copiarlos ahí.',
      'Guardá la constancia con la fecha: la cuota se debe desde que se presenta el formulario (Ley provincial 147, art. 592.1).',
    ],
    campos: [
      DOCUMENTO, DOMICILIO_REAL,
      { clave: 'contacto', etiqueta: 'Teléfono y correo del cliente' },
      { clave: 'contacto_letrado', etiqueta: 'Teléfono y correo del letrado' },
      CALIDAD, OTRA_PARTE, DOMICILIO_OTRA, HIJOS, HECHOS, CUOTA,
      { clave: 'terceros', etiqueta: 'Terceros interesados', ayuda: 'Con sus datos para notificarlos. Si no hay: «No hay»' },
    ],
    sumilla: 'REQUIERE MEDIACIÓN. ALIMENTOS.',
    cuerpo: `Al Centro de Mediación:

I. PARTE REQUIRENTE
{{cliente}}, DNI {{documento}}, {{calidad}}.
Domicilio real: {{domicilio_real}}.
Teléfono y correo electrónico: {{contacto}}.

II. LETRADO/A PATROCINANTE
{{letrado}} (matrícula {{matricula}}), con domicilio constituido en {{domicilio}}.
Teléfono y correo electrónico: {{contacto_letrado}}.

III. PARTE REQUERIDA
{{otra_parte}}, con domicilio real en {{domicilio_otra}}, que se denuncia bajo responsabilidad de la parte requirente.

IV. TERCEROS INTERESADOS
{{terceros}}

V. PRETENSIÓN
Se requiere mediación previa por alimentos (Ley provincial 804, art. 18) para acordar una cuota mensual de {{cuota}}, a favor de:
{{hijos}}

VI. ANTECEDENTES
{{hechos}}`,
  },
  {
    id: 'alim-provisorios',
    titulo: 'Pide cuota provisoria de alimentos',
    fuero: 'civil',
    materia: 'alimentos',
    avisos: ['Se pide directo al juez, sin esperar la mediación (Ley provincial 804, art. 18).', AVISO_INGRESOS, AVISO_CUOTA],
    campos: [DOCUMENTO, DOMICILIO_REAL, CALIDAD, OTRA_PARTE, DOMICILIO_OTRA, HIJOS, HECHOS, GASTOS, CAUDAL, URGENCIA, CUOTA_PROVISORIA, ACTUALIZACION, PRUEBA, FUNDAMENTOS],
    sumilla: 'SOLICITA CUOTA PROVISORIA DE ALIMENTOS.',
    cuerpo: `${INICIO}

I. OBJETO
Que vengo a solicitar que se fije una cuota provisoria de alimentos de {{cuota_provisoria}}, con esta actualización: {{actualizacion}}. La cuota estará a cargo de {{otra_parte}}, con domicilio en {{domicilio_otra}}, y será a favor de:
{{hijos}}

II. HECHOS
{{hechos}}

III. NECESIDADES
{{gastos}}

IV. INGRESOS DE QUIEN DEBE PAGAR
{{caudal}}

V. URGENCIA
{{urgencia}}

VI. DERECHO
${DERECHO_PROVISORIA}
${DERECHO_CUOTA}
{{fundamentos}}

VII. PRUEBA
{{prueba}}

VIII. PETITORIO
Solicito:
1. Se me tenga por presentado/a, por parte y por constituido el domicilio.
2. Se fije la cuota provisoria pedida, antes de la derivación a mediación si correspondiera.
3. Se ordene depositarla por mes adelantado y, si hay empleo registrado, que el empleador la descuente y la deposite.
4. Se tenga presente que la actuación no paga tasa de justicia (Ley provincial 162, art. 13 inc. i).

${CIERRE}`,
  },
  {
    id: 'alim-demanda',
    titulo: 'Demanda de alimentos',
    fuero: 'civil',
    materia: 'alimentos',
    avisos: [
      'Todo va en este escrito: el vínculo, el caudal del otro y la prueba (Ley provincial 147, art. 586).',
      AVISO_MEDIACION, AVISO_INGRESOS, AVISO_CUOTA,
    ],
    campos: [DOCUMENTO, DOMICILIO_REAL, CALIDAD, OTRA_PARTE, DOMICILIO_OTRA, HIJOS, MEDIACION, HECHOS, GASTOS, CAUDAL, CUOTA, ACTUALIZACION, GASTOS_ANTERIORES, FUNDAMENTOS, PRUEBA],
    sumilla: 'PROMUEVE DEMANDA DE ALIMENTOS. OFRECE PRUEBA.',
    cuerpo: `${INICIO}

I. OBJETO
Que vengo a promover demanda de alimentos contra {{otra_parte}}, con domicilio en {{domicilio_otra}}, para que se fije una cuota mensual de {{cuota}}, con esta actualización: {{actualizacion}}, más intereses y costas.

II. VÍNCULO
La cuota se reclama a favor de:
{{hijos}}
El vínculo se acredita con las partidas que se acompañan (Ley provincial 147, art. 586).

III. MEDIACIÓN PREVIA
{{mediacion}}

IV. HECHOS
{{hechos}}

V. NECESIDADES
{{gastos}}

VI. CAUDAL DE LA PARTE DEMANDADA
{{caudal}}

VII. DESDE CUÁNDO SE DEBE
Solicito que la cuota se fije desde la presentación del formulario de mediación (Ley provincial 147, art. 592.1) o desde la interpelación fehaciente anterior, si la demanda se inicia dentro de los seis meses (Código Civil y Comercial, art. 669).
Gastos anteriores: {{gastos_anteriores}}

VIII. DERECHO
${DERECHO_CUOTA}
Las cuotas devengan intereses desde la fecha fijada para el pago de cada una (Ley provincial 147, art. 592.2) y, si se incumplen, a la tasa del Código Civil y Comercial, art. 552.
{{fundamentos}}

IX. PRUEBA
{{prueba}}

X. PETITORIO
Solicito:
1. Se me tenga por presentado/a, por parte y por constituido el domicilio.
2. Se ordene la prueba de informes y se señale la audiencia (Ley provincial 147, art. 587).
3. Se acompañe a la cédula de notificación el texto de la Ley provincial 531 (Ley provincial 531, art. 5).
4. Se haga lugar a la demanda, con intereses y costas, y se fije la cuota suplementaria por lo devengado durante el juicio (Ley provincial 147, art. 593.1).
5. Se tenga presente que la demanda no paga tasa de justicia (Ley provincial 162, art. 13 inc. i).

${CIERRE}`,
  },
  {
    id: 'alim-demanda-provisorios',
    titulo: 'Demanda de alimentos con pedido de cuota provisoria',
    fuero: 'civil',
    materia: 'alimentos',
    avisos: [
      'Reúne la demanda y el pedido de provisorios. Si preferís separarlos, están los dos modelos por su lado.',
      'Si ya hubo mediación, acompañá la constancia. Si todavía no la hubo, el juez resuelve la cuota provisoria antes de derivar a mediación (Ley provincial 804, art. 18).',
      AVISO_INGRESOS, AVISO_CUOTA,
    ],
    campos: [DOCUMENTO, DOMICILIO_REAL, CALIDAD, OTRA_PARTE, DOMICILIO_OTRA, HIJOS, MEDIACION, HECHOS, GASTOS, CAUDAL, CUOTA, ACTUALIZACION, CUOTA_PROVISORIA, URGENCIA, GASTOS_ANTERIORES, FUNDAMENTOS, PRUEBA],
    sumilla: 'PROMUEVE DEMANDA DE ALIMENTOS. SOLICITA CUOTA PROVISORIA. OFRECE PRUEBA.',
    cuerpo: `${INICIO}

I. OBJETO
Que vengo a promover demanda de alimentos contra {{otra_parte}}, con domicilio en {{domicilio_otra}}, para que se fije una cuota mensual de {{cuota}}, con esta actualización: {{actualizacion}}, más intereses y costas.
Solicito además que, hasta la sentencia, se fije una cuota provisoria de {{cuota_provisoria}}, con la misma actualización.

II. VÍNCULO
La cuota se reclama a favor de:
{{hijos}}
El vínculo se acredita con las partidas que se acompañan (Ley provincial 147, art. 586).

III. MEDIACIÓN PREVIA
{{mediacion}}

IV. HECHOS
{{hechos}}

V. NECESIDADES
{{gastos}}

VI. CAUDAL DE LA PARTE DEMANDADA
{{caudal}}

VII. CUOTA PROVISORIA
{{urgencia}}
${DERECHO_PROVISORIA}

VIII. DESDE CUÁNDO SE DEBE
Solicito que la cuota se fije desde la presentación del formulario de mediación (Ley provincial 147, art. 592.1) o desde la interpelación fehaciente anterior, si la demanda se inicia dentro de los seis meses (Código Civil y Comercial, art. 669).
Gastos anteriores: {{gastos_anteriores}}

IX. DERECHO
${DERECHO_CUOTA}
Las cuotas devengan intereses desde la fecha fijada para el pago de cada una (Ley provincial 147, art. 592.2) y, si se incumplen, a la tasa del Código Civil y Comercial, art. 552.
{{fundamentos}}

X. PRUEBA
{{prueba}}

XI. PETITORIO
Solicito:
1. Se me tenga por presentado/a, por parte y por constituido el domicilio.
2. Se fije de inmediato la cuota provisoria y se ordene depositarla por mes adelantado; si hay empleo registrado, que el empleador la descuente y la deposite.
3. Se ordene la prueba de informes y se señale la audiencia (Ley provincial 147, art. 587).
4. Se acompañe a la cédula de notificación el texto de la Ley provincial 531 (Ley provincial 531, art. 5).
5. Se haga lugar a la demanda, con intereses y costas, y se fije la cuota suplementaria por lo devengado durante el juicio (Ley provincial 147, art. 593.1).
6. Se tenga presente que la demanda no paga tasa de justicia (Ley provincial 162, art. 13 inc. i).

${CIERRE}`,
  },
  {
    id: 'alim-audiencia',
    titulo: 'Se presenta para la audiencia de alimentos (parte demandada)',
    fuero: 'civil',
    materia: 'alimentos',
    soloExpediente: true,
    avisos: [
      'Solo se pueden acompañar documentos y pedir informes que no demoren la sentencia (Ley provincial 147, art. 591).',
      'Si el cliente falta sin justificar, el juez dicta sentencia en el acto (Ley provincial 147, art. 588).',
      'Los pagos en especie sin probar no se descuentan (Cámara Norte, 11417/2025).',
    ],
    campos: [
      { clave: 'fecha_audiencia', etiqueta: 'Fecha y hora de la audiencia' },
      { clave: 'pagos', etiqueta: 'Qué se viene pagando', ayuda: 'Cada pago con su comprobante', largo: true },
      { clave: 'situacion', etiqueta: 'Ingresos, gastos fijos y otros hijos a cargo', largo: true },
      { clave: 'cuidado', etiqueta: 'Cuánto tiempo pasan los hijos con el cliente', largo: true },
      { clave: 'propuesta', etiqueta: 'Cuota que se ofrece', ayuda: 'Lo que se ofrece no obliga al juez' },
      { clave: 'documentos', etiqueta: 'Documentos que se acompañan', ayuda: 'Uno por línea', largo: true },
      { clave: 'informes', etiqueta: 'Informes que se piden', ayuda: 'A quién y sobre qué', largo: true },
    ],
    sumilla: 'SE PRESENTA. ACOMPAÑA DOCUMENTAL. SOLICITA INFORMES. FORMULA PROPUESTA.',
    cuerpo: `${EN_AUTOS}

I. OBJETO
Que vengo a presentarme para la audiencia del {{fecha_audiencia}} y a ejercer la intervención que prevé la Ley provincial 147, art. 591.

II. LO QUE SE VIENE PAGANDO
{{pagos}}

III. SITUACIÓN PATRIMONIAL
{{situacion}}

IV. CUIDADO DE LOS HIJOS
{{cuidado}}

V. PROPUESTA
Ofrezco una cuota mensual de {{propuesta}}.

VI. DOCUMENTAL
{{documentos}}

VII. INFORMES
{{informes}}

VIII. PETITORIO
Solicito:
1. Se me tenga por presentado/a, por parte y por constituido el domicilio.
2. Se agregue la documental y se libren los informes pedidos.
3. Se tenga presente la propuesta y, si no hay acuerdo, se fije la cuota según los ingresos y las cargas acreditados.

${CIERRE}`,
  },
  {
    id: 'alim-justifica-inasistencia',
    titulo: 'Justifica la inasistencia a la audiencia de alimentos',
    fuero: 'civil',
    materia: 'alimentos',
    soloExpediente: true,
    avisos: ['Se admite una sola vez. Si la causa sigue, hay que ir con apoderado (Ley provincial 147, art. 590).'],
    campos: [
      { clave: 'fecha_audiencia', etiqueta: 'Fecha y hora de la audiencia' },
      { clave: 'causa', etiqueta: 'Por qué no puede ir', largo: true },
      { clave: 'documentos', etiqueta: 'Cómo se prueba', ayuda: 'Ej.: certificado médico con fecha y diagnóstico', largo: true },
    ],
    sumilla: 'JUSTIFICA INASISTENCIA. SOLICITA NUEVA AUDIENCIA.',
    cuerpo: `${EN_AUTOS}

I. OBJETO
Que vengo a justificar la inasistencia a la audiencia del {{fecha_audiencia}}, en los términos de la Ley provincial 147, art. 590, y a solicitar que se fije una nueva.

II. CAUSA
{{causa}}

III. PRUEBA
{{documentos}}

IV. PETITORIO
Solicito se tenga por justificada la inasistencia, no se aplique el apercibimiento previsto para la incomparecencia injustificada y se señale nueva audiencia.

${CIERRE}`,
  },
  {
    id: 'alim-apelacion',
    titulo: 'Apela la sentencia de alimentos',
    fuero: 'civil',
    materia: 'alimentos',
    reglaId: 'civ-apelacion-sumarisimo',
    soloExpediente: true,
    avisos: [
      'Son 5 días, no 15, y el recurso va fundado (Superior Tribunal, 2734/20).',
      'La apelación no frena el cobro si la sentencia fijó alimentos (Ley provincial 147, art. 595).',
      AVISO_APELAR_INCIDENTE,
    ],
    campos: [
      { clave: 'resolucion', etiqueta: 'Sentencia', ayuda: 'Fecha y contenido' },
      { clave: 'agravios', etiqueta: 'Agravios', largo: true },
      { clave: 'pedido', etiqueta: 'Qué se pide a la Cámara', ayuda: 'Ej.: que eleve la cuota a…, que la reduzca a…' },
    ],
    sumilla: 'INTERPONE RECURSO DE APELACIÓN. EXPRESA AGRAVIOS.',
    cuerpo: `${EN_AUTOS}

I. OBJETO
Que en tiempo y forma ({{norma}}; Código Civil y Comercial, art. 543) vengo a interponer recurso de apelación contra la sentencia de alimentos {{resolucion}}.

II. AGRAVIOS
{{agravios}}

III. PETITORIO
Solicito se conceda el recurso, sin efecto suspensivo si la sentencia admitió los alimentos (Ley provincial 147, art. 595), y que la Cámara resuelva: {{pedido}}.

${CIERRE}`,
  },
  {
    id: 'alim-liquidacion',
    titulo: 'Practica liquidación de alimentos',
    fuero: 'civil',
    materia: 'alimentos',
    soloExpediente: true,
    avisos: [
      'Lleva los ajustes que fijó la sentencia y los intereses desde el vencimiento de cada cuota, y descuenta lo pagado como provisorio (Cámara Norte, 11287/2025).',
      'Tasa de las cuotas devengadas durante el juicio: la Cámara Sur usó el promedio entre la activa máxima y la pasiva mínima del Banco de Tierra del Fuego (1633/2024). No encontramos un fallo de la Cámara Norte que fije una. Confirmala antes de presentar.',
    ],
    campos: [
      { clave: 'resolucion', etiqueta: 'Sentencia o acuerdo que se liquida', ayuda: 'Fecha y qué fijó' },
      { clave: 'periodo', etiqueta: 'Período', ayuda: 'Desde qué mes hasta qué mes' },
      { clave: 'planilla', etiqueta: 'Planilla mes por mes', ayuda: 'Mes, cuota, ajuste, pagado, saldo e interés', largo: true },
      { clave: 'tasa', etiqueta: 'Tasa de interés y de dónde sale' },
      { clave: 'total', etiqueta: 'Total adeudado' },
    ],
    sumilla: 'PRACTICA LIQUIDACIÓN DE ALIMENTOS.',
    cuerpo: `${EN_AUTOS}

I. OBJETO
Que vengo a practicar liquidación de los alimentos adeudados según {{resolucion}}, por el período {{periodo}}.

II. LIQUIDACIÓN
{{planilla}}

Total: {{total}}.

III. CÓMO SE CALCULÓ
Los intereses corren desde la fecha de pago de cada cuota (Ley provincial 147, art. 592.2). Tasa aplicada: {{tasa}}. Los pagos acreditados están descontados.

IV. PETITORIO
Solicito se dé traslado de la liquidación por cinco días (Ley provincial 147, art. 438.2) y, oportunamente, se la apruebe.

${CIERRE}`,
  },
  {
    id: 'alim-impugna-liquidacion',
    titulo: 'Impugna la liquidación de alimentos',
    fuero: 'civil',
    materia: 'alimentos',
    reglaId: 'civ-traslado-liquidacion',
    soloExpediente: true,
    avisos: [
      'El traslado de la liquidación es de 5 días. Ningún fallo leído dice si en alimentos se aplican los 3 días del sumarísimo: conviene presentarla dentro de los 3.',
      'Conviene acompañar siempre una planilla propia.',
    ],
    campos: [
      { clave: 'liquidacion', etiqueta: 'Liquidación que se impugna', ayuda: 'Fecha y total' },
      { clave: 'errores', etiqueta: 'Qué está mal', ayuda: 'Pagos no descontados, ajustes, intereses, meses', largo: true },
      { clave: 'planilla', etiqueta: 'Planilla propia', largo: true },
      { clave: 'total', etiqueta: 'Total que corresponde' },
      { clave: 'documentos', etiqueta: 'Comprobantes que se acompañan', largo: true },
    ],
    sumilla: 'IMPUGNA LIQUIDACIÓN. ACOMPAÑA PLANILLA.',
    cuerpo: `${EN_AUTOS}

I. OBJETO
Que en tiempo y forma ({{norma}}) vengo a impugnar la liquidación {{liquidacion}}.

II. FUNDAMENTOS
{{errores}}

III. PLANILLA QUE CORRESPONDE
{{planilla}}

Total: {{total}}.

IV. DOCUMENTAL
{{documentos}}

V. PETITORIO
Solicito se rechace la liquidación practicada y se apruebe la que acompaño.

${CIERRE}`,
  },
  {
    id: 'alim-intima-embargo',
    titulo: 'Pide intimación de pago y embargo por alimentos',
    fuero: 'civil',
    materia: 'alimentos',
    soloExpediente: true,
    avisos: [
      'Desde la intimación hay 5 días para pagar; después se embarga sin otro trámite (Ley provincial 147, art. 596).',
      'El descuento directo del sueldo no es un embargo en sentido técnico (Cámara Norte, 11417/2025).',
    ],
    campos: [
      { clave: 'deuda', etiqueta: 'Deuda', ayuda: 'Monto, meses y resolución que aprobó la liquidación' },
      OTRA_PARTE,
      { clave: 'bienes', etiqueta: 'Qué se embarga', ayuda: 'Cuentas, vehículos, inmuebles o créditos', largo: true },
      { clave: 'empleador', etiqueta: 'Empleador', ayuda: 'Nombre y domicilio, para el descuento. Si no tiene, borrá ese punto' },
    ],
    sumilla: 'SOLICITA INTIMACIÓN DE PAGO. EMBARGO. DESCUENTO DIRECTO.',
    cuerpo: `${EN_AUTOS}

I. OBJETO
Que vengo a solicitar que se intime a {{otra_parte}} a pagar la deuda alimentaria de {{deuda}}, bajo apercibimiento de embargo y venta de bienes (Ley provincial 147, art. 596).

II. EMBARGO
Si no paga dentro del quinto día, solicito que se trabe embargo sobre:
{{bienes}}

III. CUOTAS FUTURAS
Para asegurar las cuotas que venzan (Código Civil y Comercial, art. 550), solicito que se ordene a {{empleador}} que descuente la cuota y la deposite. Pido que se le haga saber que, si no cumple la orden, responde solidariamente por la deuda (Código Civil y Comercial, art. 551).

IV. PETITORIO
Solicito:
1. Se intime el pago en los términos expuestos.
2. Vencido el plazo, se trabe el embargo y se decrete la venta de los bienes necesarios.
3. Se libre oficio al empleador.

${CIERRE}`,
  },
  {
    id: 'alim-incidente',
    titulo: 'Incidente de aumento, reducción o cese de la cuota',
    fuero: 'civil',
    materia: 'alimentos',
    soloExpediente: true,
    avisos: [
      'Mientras tramita se siguen pagando las cuotas ya fijadas. El aumento rige desde que se notifica el pedido (Ley provincial 147, art. 598).',
      AVISO_APELAR_INCIDENTE,
    ],
    campos: [
      { clave: 'pedido', etiqueta: 'Qué se pide', ayuda: 'Ej.: el aumento de la cuota a…, su reducción a…, su cese' },
      { clave: 'cuota_vigente', etiqueta: 'Cuota vigente', ayuda: 'Monto, fecha y resolución o acuerdo que la fijó' },
      { clave: 'cambios', etiqueta: 'Qué cambió desde entonces', largo: true },
      PRUEBA, FUNDAMENTOS,
    ],
    sumilla: 'PROMUEVE INCIDENTE DE ALIMENTOS. OFRECE PRUEBA.',
    cuerpo: `${EN_AUTOS}

I. OBJETO
Que vengo a promover incidente, en este mismo proceso (Ley provincial 147, art. 598.1), para solicitar {{pedido}}.

II. CUOTA VIGENTE
{{cuota_vigente}}

III. QUÉ CAMBIÓ
{{cambios}}

IV. DERECHO
El pedido de aumento, reducción o cese tramita por el procedimiento más breve que prevé la ley local (Código Civil y Comercial, art. 554) y, en la Provincia, por las normas de los incidentes (Ley provincial 147, art. 598.1).
{{fundamentos}}

V. PRUEBA
{{prueba}}

VI. PETITORIO
Solicito se dé trámite al incidente, se corra traslado y, oportunamente, se haga lugar a lo pedido, con costas.

${CIERRE}`,
  },
  {
    id: 'alim-registro-deudores',
    titulo: 'Pide inscribir en el registro de deudores alimentarios',
    fuero: 'civil',
    materia: 'alimentos',
    soloExpediente: true,
    avisos: ['Hacen falta 3 cuotas seguidas, o 5 alternadas en 24 meses, totales o parciales (Ley provincial 531, art. 3).'],
    campos: [
      OTRA_PARTE,
      { clave: 'documento_otra', etiqueta: 'DNI de la otra parte' },
      { clave: 'cuota_vigente', etiqueta: 'Cuota fijada u homologada', ayuda: 'Resolución, fecha y que está firme' },
      { clave: 'cuotas_impagas', etiqueta: 'Cuotas impagas', ayuda: 'Mes por mes, con lo que se pagó y lo que falta', largo: true },
    ],
    sumilla: 'SOLICITA INSCRIPCIÓN EN EL REGISTRO DE DEUDORES ALIMENTARIOS.',
    cuerpo: `${EN_AUTOS}

I. OBJETO
Que vengo a solicitar que se ordene inscribir a {{otra_parte}}, DNI {{documento_otra}}, en el Registro de Deudores Alimentarios Morosos (Ley provincial 531, art. 4).

II. CUOTA
{{cuota_vigente}}

III. CUOTAS IMPAGAS
{{cuotas_impagas}}
El incumplimiento alcanza las cuotas que exige la Ley provincial 531, art. 3.

IV. PETITORIO
Solicito se ordene la inscripción y se libre el oficio correspondiente.

${CIERRE}`,
  },
];
