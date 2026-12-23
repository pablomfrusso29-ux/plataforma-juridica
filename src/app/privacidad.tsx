import { Link } from 'expo-router';
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Pantalla, Subtitulo, TextoSuave, Titulo } from '@/components/ui';

/**
 * Política de privacidad pública (se ve sin iniciar sesión, en /privacidad).
 * Redactada desde cero sobre la Ley 25.326, cotejada con el texto de InfoLEG.
 * Los datos del responsable los completa Pablo antes de publicarla como final.
 */

const LEY = 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/60000-64999/64790/texact.htm';

const SECCIONES: { titulo: string; parrafos: string[] }[] = [
  {
    titulo: 'Quién es el responsable',
    parrafos: [
      'Responsable de la base de datos: [completar: nombre o razón social, CUIT y domicilio]. Contacto para temas de privacidad: [completar: correo].',
      'Cada abogado o estudio que usa la app es, a su vez, responsable de los datos de sus clientes que carga, y está alcanzado por el secreto profesional. La app trata esos datos por cuenta del abogado y solo para prestarle el servicio.',
    ],
  },
  {
    titulo: 'Qué datos guardamos',
    parrafos: [
      'De la cuenta: correo electrónico, nombre y matrícula que cargue el abogado.',
      'Del trabajo del abogado: clientes, consultas, casos, expedientes, partes, movimientos, vencimientos, notas, escritos, honorarios y archivos adjuntos que el propio abogado carga.',
      'De las entrevistas: el audio que sube el abogado, con la constancia del consentimiento del cliente, su transcripción y el resumen. El audio puede borrarse después de transcribirlo.',
      'Las cédulas que se suben para calcular un plazo no se guardan: se leen y se descartan. Los PDF que se suben al historial de un expediente también se leen, y quedan guardados como adjuntos si el abogado confirma el movimiento.',
    ],
  },
  {
    titulo: 'Para qué los usamos',
    parrafos: [
      'Solo para prestar el servicio: mostrar la agenda, calcular plazos, armar escritos, transcribir audios y analizar consultas cuando el abogado lo pide. No vendemos datos, no los usamos para publicidad y no los cedemos a terceros fuera de los proveedores que se indican abajo.',
      'Si el abogado forma parte de un estudio en la app, los demás miembros del estudio ven lo que carga, según su rol.',
    ],
  },
  {
    titulo: 'Proveedores que procesan datos',
    parrafos: [
      'Supabase: base de datos, archivos e inicio de sesión.',
      'Anthropic (Estados Unidos): inteligencia artificial que analiza consultas, resume entrevistas y lee cédulas y actuaciones, solo cuando el abogado lo pide.',
      'Deepgram (Estados Unidos): transcripción de audios. Se le pide que no use los audios para entrenar sus modelos.',
      'Estos proveedores reciben solo lo necesario para cada tarea. Parte del procesamiento ocurre fuera de la Argentina; la Ley 25.326 regula la transferencia internacional de datos en su artículo 12.',
    ],
  },
  {
    titulo: 'Seguridad',
    parrafos: [
      'Cada fila de la base tiene reglas de acceso: un abogado solo ve lo suyo y lo de su estudio. Las claves de los servicios de IA y transcripción están solo en el servidor, nunca en la app.',
    ],
  },
  {
    titulo: 'Tus derechos',
    parrafos: [
      'Podés pedir acceso a tus datos (art. 14 de la Ley 25.326), y su rectificación, actualización o supresión (art. 16), escribiendo al contacto de arriba. La información se entrega en forma clara y completa (art. 15).',
      'Los clientes de un abogado ejercen estos derechos ante su abogado, que es quien cargó sus datos; nosotros lo asistimos para cumplirlos.',
      'El órgano de control de la Ley 25.326 puede recibir denuncias y reclamos por incumplimientos.',
    ],
  },
  {
    titulo: 'Cambios',
    parrafos: ['Si cambia esta política, lo avisamos en la app antes de que rija.'],
  },
];

export default function Privacidad() {
  return (
    <Pantalla>
      <Titulo>Política de privacidad</Titulo>
      <Aviso tono="primario" texto="Borrador: faltan los datos del responsable antes de publicarla como versión final." />
      <TextoSuave>
        Esta política explica qué datos guarda la plataforma jurídica, para qué y cómo ejercer tus derechos según la Ley 25.326 de
        protección de los datos personales.
      </TextoSuave>
      {SECCIONES.map((s) => (
        <View key={s.titulo} style={{ gap: 6 }}>
          <Subtitulo>{s.titulo}</Subtitulo>
          {s.parrafos.map((p) => (
            <Text key={p} style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
              {p}
            </Text>
          ))}
        </View>
      ))}
      <Link href={LEY} style={{ color: color.primario, fontSize: 14 }}>
        Texto de la Ley 25.326 en InfoLEG
      </Link>
      <Link href="/" style={{ color: color.primario, fontSize: 14 }}>
        Volver a la app
      </Link>
    </Pantalla>
  );
}
