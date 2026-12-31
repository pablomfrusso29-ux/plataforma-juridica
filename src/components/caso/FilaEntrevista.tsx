import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Item } from '@/components/secciones';
import { Icono } from '@/components/Icono';
import { color } from '@/components/tema';
import { Etiqueta, TextoSuave } from '@/components/ui';
import { formatoCorto } from '@/lib/fechas';
import { NOMBRE_ESTADO_ENTREVISTA, NOMBRE_TIPO_AUDIO, type Entrevista } from '@/lib/tipos';

/** Un audio o entrevista del caso; lleva a su transcripción. */
export function FilaEntrevista({ en, clienteId, casoId }: { en: Entrevista; clienteId: string; casoId: string }) {
  return (
    <Item>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push({
            pathname: '/clientes/[clienteId]/casos/[casoId]/entrevistas/[entrevistaId]',
            params: { clienteId, casoId, entrevistaId: en.id },
          })
        }
        style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: color.texto }}>
            <Icono nombre={en.tipo_audio === 'audio_cliente' ? 'mensaje' : 'microfono'} /> {en.titulo}
          </Text>
          <Etiqueta
            texto={NOMBRE_ESTADO_ENTREVISTA[en.estado]}
            tono={en.estado === 'lista' ? 'ok' : en.estado === 'error' ? 'urgente' : 'primario'}
          />
        </View>
        <TextoSuave chico>
          {formatoCorto(en.fecha_entrevista)} · {NOMBRE_TIPO_AUDIO[en.tipo_audio]}
        </TextoSuave>
        {en.apuntes || en.resumen || en.transcripcion ? (
          <Text numberOfLines={2} style={{ fontSize: 13, color: color.textoSuave }}>
            {en.apuntes || en.resumen || en.transcripcion}
          </Text>
        ) : null}
      </Pressable>
    </Item>
  );
}
