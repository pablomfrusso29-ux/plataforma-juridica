// La barra de arriba de las pantallas principales: queda fija y se ve igual en
// la computadora y en el celular.
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Contador } from './Creditos';
import { Icono } from './Icono';
import { Isotipo, NOMBRE } from './Marca';
import { noche, radio } from './tema';
import { useEscritorio } from './ui';

export function BarraSuperior({ titulo, bajada, children }: { titulo: string; bajada?: string; /** A la derecha: la píldora de datos. */ children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const ancha = useEscritorio();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: ancha ? 24 : 16,
        paddingTop: insets.top + 12,
        paddingBottom: 12,
        backgroundColor: noche.fondo,
      }}>
      {/* En la computadora la marca ya está en la barra del costado. */}
      {ancha ? null : <Isotipo />}
      <View style={{ flexGrow: 1, flexShrink: ancha || !children ? 1 : 0, flexBasis: 'auto', minWidth: 0 }}>
        {ancha ? null : <Text style={{ fontSize: 13, lineHeight: 16, fontWeight: '600', color: noche.texto }}>{NOMBRE}</Text>}
        <Text accessibilityRole="header" numberOfLines={2} style={{ fontSize: 17, lineHeight: 22, fontWeight: '700', color: '#FFFFFF' }}>
          {titulo}
        </Text>
        {bajada ? (
          <Text numberOfLines={1} style={{ fontSize: 13, lineHeight: 18, color: noche.texto }}>
            {bajada}
          </Text>
        ) : null}
      </View>
      {children}
      {ancha ? null : <Contador />}
    </View>
  );
}

/** Un importe que se tapa y se destapa al tocarlo: la pantalla puede quedar a la vista de otro cliente. */
export function PildoraImporte({ rotulo, valor, visible, onCambio }: { rotulo: string; valor: string; visible: boolean; onCambio: () => void }) {
  const ancha = useEscritorio();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={visible ? `${rotulo}: ${valor}. Ocultar los importes` : 'Mostrar los importes'}
      onPress={onCambio}
      style={({ pressed }) => ({
        minHeight: 44,
        flexShrink: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        borderRadius: radio.chico,
        borderWidth: 1,
        borderColor: noche.linea,
        backgroundColor: pressed ? noche.linea : noche.pildora,
      })}>
      <Text numberOfLines={2} style={{ flexShrink: 1, fontSize: 12, lineHeight: 16, color: noche.texto }}>
        {rotulo}:{ancha ? ' ' : '\n'}
        <Text style={{ fontWeight: '700', color: noche.ok }}>{visible ? valor : '$ ••••'}</Text>
      </Text>
      <Icono nombre={visible ? 'ocultar' : 'ver'} tinta={noche.texto} />
    </Pressable>
  );
}
