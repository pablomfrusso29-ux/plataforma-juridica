import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icono, type NombreIcono } from '@/components/Icono';
import { color, radio } from '@/components/tema';
import { Etiqueta, Subtitulo, TextoSuave, estilos } from '@/components/ui';

/** Una tarea del panel: qué es, para qué sirve y cómo está. Se toca entera. */
export function TarjetaPanel({
  titulo,
  paraQue,
  estado,
  icono,
  href,
}: {
  titulo: string;
  paraQue: string;
  /** Cómo está hoy, a la vista. Sin dato todavía, no se muestra. */
  estado?: { texto: string; tono: 'ok' | 'urgente' | 'primario' | 'neutro' } | null;
  icono: NombreIcono;
  href: Href;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${titulo}. ${estado?.texto ?? ''}`}
      onPress={() => router.push(href)}
      style={({ pressed }) => [
        estilos.tarjeta,
        { flexDirection: 'row', gap: 16, alignItems: 'center', padding: 20 },
        pressed && { backgroundColor: color.primarioSuave },
      ]}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: radio.medio,
          backgroundColor: color.primarioSuave,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icono nombre={icono} tinta={color.primario} tam={28} />
      </View>
      <View style={{ flex: 1, gap: 6, alignItems: 'flex-start' }}>
        <Subtitulo>{titulo}</Subtitulo>
        <TextoSuave>{paraQue}</TextoSuave>
        {estado ? <Etiqueta texto={estado.texto} tono={estado.tono} /> : null}
      </View>
      <Icono nombre="cerrado" tinta={color.textoAyuda} tam={20} />
    </Pressable>
  );
}
