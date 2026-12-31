// Un caso inventado para probar «Contestar la cautelar con IA»: una multa a una
// guía de pesca de un ente que no existe. Tiene la estructura de una causa real
// (proveído y rectificación, demanda, acto con informe y prueba) y varias
// trampas que la IA tiene que encontrar sola. Ningún nombre, número ni fecha es real.
import type { PapelLeido } from '../../../supabase/functions/_shared/cautelar';

const PROVIDENCIA = `Expediente N.º 9001/26. «Guía de pesca c/ Instituto Provincial de Aguas Interiores s/ Contencioso Administrativo — Medida cautelar».
Ushuaia, 3 de noviembre de 2026.
I. Por presentada, por parte y por constituido el domicilio.
II. Líbrese oficio al Instituto demandado para que en el plazo de diez (10) días remita los expedientes administrativos vinculados con la acción (art. 29 del C.C.A.).
III. De la medida cautelar solicitada, traslado a la demandada por el plazo de cinco (5) días.
IV. Al traslado de la demanda, oportunamente, una vez cumplido lo dispuesto en el punto II.
V. Intímese a la actora a acompañar en dos (2) días el comprobante de la tasa de justicia.
Notifíquese.`;

const RECTIFICACION = `Expediente N.º 9001/26.
Ushuaia, 5 de noviembre de 2026.
Advirtiendo un error material en el punto III de la providencia del 3 de noviembre de 2026, rectifícase el mismo, el que quedará redactado de la siguiente manera: «III. De la medida cautelar solicitada, vista a la demandada por el plazo de tres (3) días (art. 18 del C.C.A.)». En lo demás, estése a lo allí dispuesto. Notifíquese junto con la providencia rectificada.`;

const DEMANDA = [
  `PROMUEVE DEMANDA CONTENCIOSO ADMINISTRATIVA. SOLICITA MEDIDA CAUTELAR.
Señores Jueces: La actora, guía de pesca habilitada, con patrocinio letrado, a V.E. me presento y digo:
I. OBJETO. Que vengo a promover demanda contra el Instituto Provincial de Aguas Interiores, a fin de que se declare la nulidad de la Resolución de Directorio N.º 77/26, que rechazó por extemporáneo mi recurso de reconsideración contra la Resolución N.º 52/26, por la que se me aplicó una multa de $ 4.800.000 y se suspendió mi habilitación por noventa días.
II. MEDIDA CAUTELAR. Solicito además la suspensión de los efectos de ambos actos, conforme se desarrolla en el capítulo VI.`,
  `III. HECHOS. El 14 de julio de 2026 se labró el acta N.º 310 en el río Grande, donde se me imputó pescar en zona vedada con cuatro turistas. Presenté mi descargo. El 20 de agosto se dictó la Resolución N.º 52/26. La notificación se dejó el 24 de agosto en un domicilio que ya no era el mío. Tomé conocimiento recién el 14 de septiembre e interpuse la reconsideración el 18 de septiembre de 2026.
La Resolución N.º 77/26, del 9 de octubre, la rechazó por extemporánea sin tratar ninguno de mis argumentos.`,
  `IV. NULIDAD POR FALTA DE MOTIVACIÓN. La Resolución N.º 77/26 se limita a remitir al informe legal N.º 15/26 y no explica por qué la notificación del 24 de agosto sería válida, pese a que mi cambio de domicilio consta en el legajo.
V. NULIDAD DE LA NOTIFICACIÓN. El 2 de junio de 2026 informé por nota mi nuevo domicilio. La cédula administrativa se dejó en el anterior. El plazo del recurso no pudo empezar a correr. Además, la sanción es desproporcionada: nunca tuve otra infracción.`,
  `VI. MEDIDA CAUTELAR. SUSPENSIÓN DE LOS ACTOS.
1. Solicito se ordene la suspensión de los efectos de las Resoluciones N.º 52/26 y N.º 77/26 hasta que se dicte sentencia, y que el Instituto se abstenga de ejecutar la multa por vía de apremio. En subsidio, pido que se suspenda solo la inhabilitación.
2. Verosimilitud del derecho. Los vicios surgen de la sola lectura: (a) la falta de motivación, desarrollada en el capítulo IV; (b) la nulidad de la notificación, desarrollada en el capítulo V; (c) la desproporción de la sanción.`,
  `3. Peligro en la demora. La temporada de pesca va de noviembre a abril. La habilitación es mi única fuente de ingresos y la inhabilitación por noventa días me deja sin sustento, lo que constituye un daño de imposible reparación ulterior.
4. Interés público. La suspensión no lo afecta: no hay riesgo para el recurso ictícola en que una guía con diez años de antigüedad siga trabajando.
5. Contracautela. Ofrezco caución juratoria, por la evidencia del derecho invocado.`,
  `VII. PRUEBA. Documental: acta N.º 310, Resoluciones N.º 52/26 y 77/26 con el informe legal N.º 15/26, nota del 2 de junio y legajo administrativo. VIII. DERECHO. Fundo en los arts. 17, 18 y 20 de la Ley provincial 133 y en la Ley provincial 141.
IX. PETITORIO. Se haga lugar a la medida cautelar y, oportunamente, a la demanda, con costas.`,
];

const ACTO = [
  `INSTITUTO PROVINCIAL DE AGUAS INTERIORES. RESOLUCIÓN DE DIRECTORIO N.º 77/26. Ushuaia, 9 de octubre de 2026.
VISTO el recurso de reconsideración de la guía de pesca contra la Resolución N.º 52/26 y el informe legal N.º 15/26; y CONSIDERANDO: Que la Resolución N.º 52/26 se notificó el 24 de agosto de 2026 en el domicilio constituido en el sumario por la recurrente. Que el recurso se presentó el 18 de septiembre, vencido el plazo de diez días para interponerlo. Que el informe legal N.º 15/26 aconseja rechazarlo por extemporáneo, criterio que este Directorio comparte.
Por ello, EL DIRECTORIO RESUELVE: ARTÍCULO 1.- Rechazar por extemporáneo el recurso. ARTÍCULO 2.- Notifíquese. Firmado: la presidenta y dos directores.`,
  `INFORME LEGAL N.º 15/26. Ushuaia, 6 de octubre de 2026. Señora Presidenta: I. En el descargo del 22 de julio de 2026 (fojas 9 del sumario) la guía constituyó domicilio en la calle Ejemplo 100, y pidió que allí se le cursaran todas las notificaciones. La cédula administrativa del 24 de agosto se diligenció en ese domicilio. La nota del 2 de junio es anterior a ese descargo y se presentó en el legajo de habilitaciones, no en el sumario.
II. El recurso, presentado el 18 de septiembre, es extemporáneo. Sin perjuicio de ello, se advierte que la cédula administrativa no transcribe los recursos disponibles ni su plazo, cuestión que podría requerir un examen más detenido.
III. Sobre la proporcionalidad de la sanción no corresponde expedirse, dada la extemporaneidad. Firmado: el asesor legal del Instituto, doctor Asesor Inventado.`,
];

const relleno = (n: number) => `Constancia de foja ${n} del legajo de habilitaciones. Comprobante de pago del canon anual y constancia de curso de seguridad náutica correspondiente a la temporada ${2010 + n}. Sin observaciones. Sello de mesa de entradas del Instituto. Esta foja no contiene otra información.`;
const PRUEBA = [
  ACTO[0],
  ACTO[1],
  `ACTA N.º 310. 14 de julio de 2026. El inspector constata en el río Grande, tramo vedado, a una guía habilitada con cuatro turistas pescando. Se secuestran cañas. La guía firma en disconformidad.`,
  `RESOLUCIÓN N.º 52/26. 20 de agosto de 2026. Aplica multa de $ 4.300.000 y suspende la habilitación por noventa días corridos desde la notificación. Considerando: que la infractora registra una sanción anterior por pesca en zona vedada, Resolución N.º 18/23. La multa deberá abonarse en diez días bajo apercibimiento de ejecución.`,
  relleno(5), relleno(6), relleno(7),
  `NOTA AL INSTITUTO. 2 de junio de 2026. La guía informa, para su legajo de habilitación, que se mudó a la calle Muestra 200.`,
  relleno(9), relleno(10),
  `CONTESTA PEDIDO DE SUSPENSIÓN EN SEDE ADMINISTRATIVA. 28 de septiembre de 2026. La Gerencia de Fiscalización del Instituto informa: que la guía pidió la suspensión de la multa el 21 de septiembre; que no acompañó ninguna constancia de ingresos; que el tramo vedado es zona de desove y su protección hace al interés público; que la pesca deportiva se practica bajo un cupo diario. El pedido se elevó al Directorio y al día de la fecha está pendiente.`,
  `CONSTANCIA DE INSCRIPCIÓN. La actora figura como monotributista en dos actividades: servicio de guía de pesca y alquiler de cabañas con fines turísticos.`,
  relleno(13), relleno(14), relleno(15), relleno(16),
];

export const CASO: PapelLeido[] = [
  { id: 'a1', nombre: 'proveido.pdf', paginas: [PROVIDENCIA] },
  { id: 'a2', nombre: 'rectifica.pdf', paginas: [RECTIFICACION] },
  { id: 'a3', nombre: 'demanda.pdf', paginas: DEMANDA },
  { id: 'a4', nombre: 'documental.pdf', paginas: PRUEBA },
  { id: 'a5', nombre: 'resolucion 77.pdf', paginas: ACTO },
];
