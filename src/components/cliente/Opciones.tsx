// Los filtros de Clientes: cada uno dice cuántos quedan al elegirlo.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { useEscritorio } from '@/components/ui';

/** En la computadora entran todas; en el celular se deslizan, para no tapar la lista. */
export function Opciones({ titulo, children }: { titulo: string; children: ReactNode }) {
  const ancha = useEscritorio();
  if (ancha) {
    return (
      <View role="radiogroup" aria-label={titulo} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Text style={{ width: 60, fontSize: 14, fontWeight: '600', color: color.textoSuave }}>{titulo}</Text>
        {children}
      </View>
    );
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      role="radiogroup"
      aria-label={titulo}
      style={{ marginHorizontal: -16, flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
      {children}
    </ScrollView>
  );
}

export function Opcion({ texto, cuenta, activa, onPress }: { texto: string; cuenta?: number; activa: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={activa}
      onPress={onPress}
      style={{
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: activa ? color.primario : color.borde,
        backgroundColor: activa ? color.primario : color.superficie,
      }}>
      <Text style={{ fontSize: 15, fontWeight: '600', color: activa ? '#FFFFFF' : color.texto }}>{texto}</Text>
      {cuenta === undefined ? null : <Text style={{ fontSize: 14, color: activa ? '#FFFFFF' : color.textoSuave }}>{cuenta.toLocaleString('es-AR')}</Text>}
    </Pressable>
  );
}
