import { Link, type Href } from 'expo-router';
import { Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Pantalla, Subtitulo, TextoSuave } from '@/components/ui';
import { textosListos, VERSION_LEGAL } from '@/lib/responsable';

export type SeccionLegal = { titulo: string; parrafos: string[] };

/** Página pública de un texto legal: se ve con o sin sesión. */
export function TextoLegal({
  titulo,
  resumen,
  secciones,
  enlaces,
}: {
  titulo: string;
  resumen: string;
  secciones: SeccionLegal[];
  enlaces: { texto: string; href: Href }[];
}) {
  return (
    <Pantalla titulo={titulo}>
      {textosListos ? null : <Aviso tono="primario" texto="Borrador: faltan los datos del responsable y la revisión de un especialista." />}
      <TextoSuave>{resumen}</TextoSuave>
      {secciones.map((s) => (
        <View key={s.titulo} style={{ gap: 6 }}>
          <Subtitulo>{s.titulo}</Subtitulo>
          {s.parrafos.map((p) => (
            <Text key={p} selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
              {p}
            </Text>
          ))}
        </View>
      ))}
      <TextoSuave chico>{`Versión del ${VERSION_LEGAL.split('-').reverse().join('/')}.`}</TextoSuave>
      {[...enlaces, { texto: 'Volver a la app', href: '/' as Href }].map((e) => (
        <Link key={e.texto} href={e.href} style={{ color: color.primario, fontSize: 14 }}>
          {e.texto}
        </Link>
      ))}
    </Pantalla>
  );
}
