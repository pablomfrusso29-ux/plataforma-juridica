import { TextoLegal, type SeccionLegal } from '@/components/TextoLegal';
import { dato } from '@/lib/responsable';

/**
 * Términos de uso públicos (en /terminos). Redactados desde cero; los artículos
 * citados se cotejaron con el texto cargado en la Biblioteca. Los tiene que
 * revisar un especialista antes de cobrar. Faltan los planes y precios.
 */

const SECCIONES: SeccionLegal[] = [
  {
    titulo: 'Quién presta el servicio',
    parrafos: [`${dato('nombre')}, CUIT ${dato('cuit')}, con domicilio en ${dato('domicilio')}. Contacto: ${dato('correo')}.`],
  },
  {
    titulo: 'Qué es la app',
    parrafos: [
      'Una herramienta de trabajo para abogados: agenda de expedientes, cálculo de plazos, biblioteca de normas y fallos, apuntes de entrevistas, análisis de casos y borradores de escritos.',
      'No da asesoramiento jurídico ni reemplaza el criterio del abogado. Está pensada para profesionales matriculados y su equipo, no para que una persona resuelva sola un problema legal.',
    ],
  },
  {
    titulo: 'La inteligencia artificial y los plazos se revisan',
    parrafos: [
      'La inteligencia artificial puede equivocarse, omitir algo o entender mal un hecho. Lo que propone es un borrador. Antes de usarlo, el abogado tiene que leerlo entero, abrir cada norma y cada fallo citado y comprobar que siga vigente. La app muestra la fuente de cada cita y permite marcar cuáles se cotejaron.',
      'El cálculo de plazos muestra la norma y los días inhábiles que usó. Feriados, asuetos, suspensiones y reglas de cada tribunal pueden cambiarlo: el vencimiento se controla siempre en el expediente.',
      'La app indica qué provincias y fueros cubre. Fuera de ellos puede no tener la norma o el plazo que corresponde.',
    ],
  },
  {
    titulo: 'Tu cuenta',
    parrafos: [
      'La cuenta es personal. Cuidá tu contraseña, activá la verificación en dos pasos y avisanos si creés que entró otra persona. Para trabajar con colegas, usá un estudio en la app en vez de compartir la contraseña.',
      'Los datos que cargues para la cuenta tienen que ser verdaderos.',
    ],
  },
  {
    titulo: 'Los datos de tus clientes',
    parrafos: [
      'Lo que cargás sigue siendo tuyo y de tus clientes. Lo usamos solo para prestarte el servicio, como explica la política de privacidad.',
      'Vos decidís qué cargar y respondés por tener derecho a hacerlo. Antes de grabar o subir una entrevista, tenés que contar con el consentimiento de quien habla. Los datos se guardan y procesan en Estados Unidos: evaluá si tenés que informarlo a tu cliente.',
      'Si trabajás para un organismo público, no cargues expedientes ni documentos internos sin autorización del organismo.',
    ],
  },
  {
    titulo: 'Lo que no se puede hacer',
    parrafos: [
      'Entrar a datos de otros, probar las defensas de la app sin permiso, extraer en forma masiva la biblioteca, revender el servicio, compartir una cuenta entre varias personas o usarla para algo ilegal.',
      'Si pasa algo de esto podemos suspender la cuenta. Salvo urgencia, primero te avisamos y te damos la posibilidad de responder y de llevarte tus datos.',
    ],
  },
  {
    titulo: 'La biblioteca',
    parrafos: [
      'Las normas y los fallos vienen de sitios oficiales, con su enlace. El texto que vale es el publicado por el organismo. Los resúmenes y las voces propias de la app son una ayuda para buscar.',
      'Cada fuente puede tener sus propias condiciones de uso, que figuran en su ficha cuando las conocemos.',
    ],
  },
  {
    titulo: 'Planes, topes y precio',
    parrafos: [
      'Cada plan tiene un tope mensual de análisis, cédulas y minutos de audio, y otro por caso. Se ven en Cuenta. Al llegar al tope, la app sigue funcionando sin inteligencia artificial hasta el mes siguiente.',
      '[completar: planes, precios, forma de pago y cómo se avisan los aumentos].',
      'Si contratás como consumidor, podés arrepentirte dentro de los 10 días de contratar, sin dar motivos y sin costo (art. 1110 del Código Civil y Comercial y art. 34 de la Ley 24.240).',
    ],
  },
  {
    titulo: 'Baja',
    parrafos: [
      'Podés dejar el servicio cuando quieras. «Borrar la cuenta», en Cuenta, elimina todo lo que cargaste y no se puede deshacer: guardá antes lo que necesites.',
      'Si dejamos de prestar el servicio, te avisamos con al menos 60 días para que puedas llevarte tus datos.',
    ],
  },
  {
    titulo: 'Disponibilidad y responsabilidad',
    parrafos: [
      'Trabajamos para que la app funcione siempre, pero puede haber cortes propios, de los proveedores o de los sitios oficiales. No la uses como único registro de tus vencimientos.',
      'Respondemos por los daños que cause nuestro incumplimiento, según la ley. No respondemos por la estrategia, las presentaciones ni las decisiones del abogado, ni por lo que resulte de usar un borrador, una cita o un plazo sin haberlo revisado. Nada de esto limita los derechos que la ley no permite limitar.',
    ],
  },
  {
    titulo: 'Cambios y ley aplicable',
    parrafos: [
      'Si cambian estos términos, te avisamos en la app con al menos 30 días. Si no estás de acuerdo, podés dar de baja la cuenta antes de que rijan.',
      'Se aplica la ley argentina. [completar: tribunales competentes, sin afectar los que la ley le reconoce al consumidor].',
    ],
  },
];

export default function Terminos() {
  return (
    <TextoLegal
      titulo="Términos de uso"
      resumen="Las reglas para usar la plataforma jurídica: qué hace, qué tenés que revisar vos y cómo dejarla."
      secciones={SECCIONES}
      enlaces={[{ texto: 'Política de privacidad', href: '/privacidad' }]}
    />
  );
}
