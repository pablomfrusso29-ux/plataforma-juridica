import { Text, View } from 'react-native';

import { NOMBRE_TIPO_BIBLIOTECA, type TipoBiblioteca } from '@/lib/biblioteca';

import { color } from './tema';

/** Insignia del tipo de fuente: letra azul sobre celeste. */
export function InsigniaTipo({ tipo, chica }: { tipo: TipoBiblioteca; chica?: boolean }) {
  return (
    <View
      accessibilityRole="text"
      style={{
        backgroundColor: color.primarioSuave,
        borderRadius: 6,
        paddingHorizontal: chica ? 7 : 9,
        paddingVertical: chica ? 2 : 4,
        alignSelf: 'flex-start',
      }}>
      <Text style={{ color: color.primario, fontSize: chica ? 12 : 13, fontWeight: '700', letterSpacing: 0.2 }}>
        {NOMBRE_TIPO_BIBLIOTECA[tipo]}
      </Text>
    </View>
  );
}
