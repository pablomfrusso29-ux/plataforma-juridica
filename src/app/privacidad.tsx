import { TextoLegal, type SeccionLegal } from '@/components/TextoLegal';
import { dato } from '@/lib/responsable';

/**
 * Política de privacidad pública (se ve sin iniciar sesión, en /privacidad).
 * Redactada desde cero sobre la Ley 25.326, cotejada con el texto de InfoLEG.
 * Lo que dice de cada proveedor sale de su documentación: Supabase
 * (guides/platform/backups), Anthropic (privacy.claude.com) y Deepgram
 * (docs/data-privacy-compliance), vista el 30/12/2026.
 */

const LEY = 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/60000-64999/64790/texact.htm';

const SECCIONES: SeccionLegal[] = [
  {
    titulo: 'Quién es el responsable',
    parrafos: [
      `Responsable de la base de datos: ${dato('nombre')}, CUIT ${dato('cuit')}, con domicilio en ${dato('domicilio')}. Contacto para temas de privacidad: ${dato('correo')}.`,
      'Cada abogado o estudio que usa la app es, a su vez, responsable de los datos de sus clientes que carga, y está alcanzado por el secreto profesional. La app trata esos datos por cuenta del abogado y solo para prestarle el servicio (art. 25 de la Ley 25.326).',
    ],
  },
  {
    titulo: 'Qué datos guardamos',
    parrafos: [
      'De la cuenta: correo electrónico, nombre, matrícula, domicilios y provincia que cargue el abogado, y cuánto usó la inteligencia artificial.',
      'Del trabajo del abogado: clientes, consultas, casos, expedientes, partes, movimientos, vencimientos, notas, escritos, honorarios y archivos que el propio abogado carga. Pueden incluir datos sensibles, como los de salud, si el caso los tiene.',
      'De las entrevistas: el audio que sube el abogado, con la constancia del consentimiento del cliente, su transcripción y el resumen. El audio puede borrarse después de transcribirlo.',
      'Las cédulas que se suben para calcular un plazo no se guardan: se leen y se descartan. Los PDF que se suben al historial de un expediente también se leen, y quedan guardados como adjuntos si el abogado confirma el movimiento. Los PDF de fallos y normas que se suben a «Mis fuentes» se leen con IA y quedan guardados: los ve solo la cuenta que los subió.',
      'De las fallas de la app: qué pantalla o servicio falló, cuándo, en qué tipo de dispositivo y en qué cuenta pasó, para poder arreglarlo. Antes de guardarlo se quitan nombres entre comillas, correos, enlaces y números.',
    ],
  },
  {
    titulo: 'Para qué los usamos',
    parrafos: [
      'Solo para prestar el servicio: mostrar la agenda, calcular plazos, armar escritos, transcribir audios y analizar consultas cuando el abogado lo pide. No vendemos datos, no los usamos para publicidad ni para entrenar inteligencia artificial, y no los cedemos a terceros fuera de los proveedores que se indican abajo.',
      'Si el abogado forma parte de un estudio en la app, los demás miembros del estudio ven lo que carga, según su rol.',
    ],
  },
  {
    titulo: 'Proveedores y datos fuera del país',
    parrafos: [
      'La base de datos y los archivos están en Estados Unidos, en servidores contratados a Supabase, que también maneja el inicio de sesión.',
      'Anthropic (Estados Unidos): inteligencia artificial que analiza consultas, resume entrevistas, redacta borradores y lee cédulas y actuaciones, solo cuando el abogado lo pide. Informa que borra lo que recibe y lo que responde dentro de los 30 días, salvo que deba conservarlo por ley o por un uso contrario a sus reglas.',
      'Deepgram (Estados Unidos): transcripción de audios. Se le pide en cada audio que no lo use para entrenar sus modelos, y con ese pedido informa que no conserva ni el audio ni el texto.',
      'Si sumamos o cambiamos un proveedor que reciba datos de tus casos, te avisamos en la app con al menos 30 días, para que puedas oponerte o dar de baja la cuenta.',
      'La Ley 25.326 regula la transferencia internacional de datos en su artículo 12. [completar: garantía elegida para la transferencia, por ejemplo las cláusulas contractuales modelo de la Agencia de Acceso a la Información Pública firmadas con cada proveedor].',
    ],
  },
  {
    titulo: 'Cuánto tiempo los guardamos',
    parrafos: [
      'Mientras la cuenta esté abierta. El abogado puede borrar cada cliente, caso, expediente o audio cuando quiera.',
      'Desde Cuenta, «Borrar la cuenta» elimina en el momento la cuenta, todo lo que cargó el abogado y sus archivos. No se puede deshacer.',
      'Las copias de seguridad automáticas de la base se reemplazan a los 7 días. Las copias que el responsable guarda cifradas fuera de línea, para poder recuperar el servicio, se hacen una vez por semana y cada una se borra a los 30 días; los datos de una cuenta borrada no se restauran desde ellas.',
    ],
  },
  {
    titulo: 'Seguridad',
    parrafos: [
      'Cada fila de la base tiene reglas de acceso: un abogado solo ve lo suyo y lo de su estudio. La cuenta puede protegerse con verificación en dos pasos. Las claves de los servicios de IA y transcripción están solo en el servidor, nunca en la app.',
      'Si un incidente de seguridad afecta tus datos, te lo avisamos al correo de la cuenta con lo que pasó y lo que conviene hacer.',
    ],
  },
  {
    titulo: 'Tus derechos',
    parrafos: [
      'Podés pedir acceso a tus datos (art. 14 de la Ley 25.326), y su rectificación, actualización o supresión (art. 16), escribiendo al contacto de arriba y acreditando tu identidad. La información se entrega en forma clara y completa (art. 15).',
      'El pedido de acceso se contesta dentro de los 10 días corridos y es gratis cada seis meses, o antes si acreditás un interés legítimo (art. 14). La rectificación, actualización o supresión se hace dentro de los 5 días hábiles y sin cargo (arts. 16 y 19).',
      'Los clientes de un abogado ejercen estos derechos ante su abogado, que es quien cargó sus datos; nosotros lo asistimos para cumplirlos.',
      'La Agencia de Acceso a la Información Pública es el órgano de control de la Ley 25.326 y recibe denuncias y reclamos por incumplimientos.',
    ],
  },
  {
    titulo: 'Cambios',
    parrafos: ['Si cambia esta política, lo avisamos en la app con al menos 30 días. Cada versión lleva su fecha y podés pedirnos las anteriores.'],
  },
];

export default function Privacidad() {
  return (
    <TextoLegal
      titulo="Política de privacidad"
      resumen="Qué datos guarda A Término, para qué, dónde están y cómo ejercer tus derechos según la Ley 25.326 de protección de los datos personales."
      secciones={SECCIONES}
      enlaces={[
        { texto: 'Texto de la Ley 25.326 en InfoLEG', href: LEY },
        { texto: 'Términos de uso', href: '/terminos' },
      ]}
    />
  );
}
