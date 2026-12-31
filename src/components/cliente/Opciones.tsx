// Los filtros de Clientes: cada uno dice cuántos quedan al elegirlo.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Icono, type NombreIcono } from '@/components/Icono';
import { color, radio, rotuloChico } from '@/components/tema';
import { useEscritorio } from '@/components/ui';

/** Una fila de grupos (`Opciones`). En la computadora entran todos; en el celular se deslizan, para no tapar la lista. */
export function FilaDeFiltros({ children }: { children: ReactNode }) {
  const ancha = useEscritorio();
  if (ancha) return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, columnGap: 28 }}>{children}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap: 20, paddingHorizontal: 16 }}>
      {children}
    </ScrollView>
  );
}

export function Opciones({ titulo, children }: { titulo: string; children: ReactNode }) {
  const ancha = useEscritorio();
  return (
    <View role="radiogroup" aria-label={titulo} style={{ flexDirection: 'row', flexWrap: ancha ? 'wrap' : 'nowrap', alignItems: 'center', gap: 6 }}>
      <Text style={[rotuloChico, { marginRight: 4 }]}>{titulo}</Text>
      {children}
    </View>
  );
}

export function Opcion({ texto, icono, cuenta, activa, onPress }: { texto: string; icono?: NombreIcono; cuenta?: number; activa: boolean; onPress: () => void }) {
  const ancha = useEscritorio();
  const tinta = activa ? '#FFFFFF' : color.textoSuave;
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={activa}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
        minHeight: ancha ? 34 : 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 13,
        borderRadius: radio.pildora,
        backgroundColor: activa ? color.primario : pressed || hovered ? color.borde : color.fondo,
      })}>
      {icono ? <Icono nombre={icono} tam={15} tinta={tinta} /> : null}
      <Text style={{ fontSize: 13, fontWeight: '600', color: tinta }}>{texto}</Text>
      {cuenta === undefined ? null : <Text style={{ fontSize: 13, color: tinta }}>{cuenta.toLocaleString('es-AR')}</Text>}
    </Pressable>
  );
}
