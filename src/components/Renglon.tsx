import { Pressable, Text } from 'react-native';

import { color, radio } from './tema';
import { TextoSuave } from './ui';

/** Una opción de una lista, con su detalle: un expediente, un caso. */
export function Renglon({ titulo, detalle, elegido, onPress }: { titulo: string; detalle: string; elegido?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: !!elegido }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        padding: 12,
        gap: 2,
        borderRadius: radio.chico,
        borderWidth: 1,
        borderColor: elegido ? color.primario : color.bordeFuerte,
        backgroundColor: elegido || pressed ? color.primarioSuave : color.superficie,
      })}>
      <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{titulo}</Text>
      {detalle ? <TextoSuave chico>{detalle}</TextoSuave> : null}
    </Pressable>
  );
}
