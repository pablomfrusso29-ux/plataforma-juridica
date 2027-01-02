// Navegación principal y encabezados de las pantallas internas. En escritorio
// la navegación va al costado, en azul noche; en el celular, abajo.
import { type Tabs } from 'expo-router';
import { BottomTabBar } from 'expo-router/js-tabs';
import { StatusBar } from 'expo-status-bar';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Contador, ContadorDelEncabezado } from './Creditos';
import { MarcaAlCostado } from './Marca';
import { color, noche, radio } from './tema';
import { useEscritorio } from './ui';

type PropsBarra = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** «Expedientes» es la etiqueta más larga. */
const ANCHO_BARRA = 100;

export function BarraPrincipal(props: PropsBarra) {
  const escritorio = useEscritorio();
  const insets = useSafeAreaInsets();
  if (!escritorio) return <BottomTabBar {...props} />;

  const { state, descriptors, emitter, navigateToTab } = props;
  return (
    <ScrollView
      accessibilityRole="tablist"
      style={{ width: ANCHO_BARRA, flexGrow: 0, flexShrink: 0, backgroundColor: noche.barra }}
      contentContainerStyle={{ padding: 8, paddingTop: 12 + insets.top, gap: 4 }}>
      <MarcaAlCostado />
      {state.routes.map((ruta, i) => {
        const { title, tabBarIcon } = descriptors[ruta.key].options;
        // Las rutas sin ícono (lo que llega con «Compartir») no van en la barra.
        if (!tabBarIcon) return null;
        const activa = state.index === i;
        const tinta = activa ? '#FFFFFF' : noche.texto;
        return (
          <Pressable
            key={ruta.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            aria-selected={activa}
            onPress={() => {
              const evento = emitter.emit({ type: 'tabPress', target: ruta.key, canPreventDefault: true });
              if (!activa && !evento.defaultPrevented) navigateToTab(ruta.key);
            }}
            style={({ pressed }) => ({
              minHeight: 64,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              borderRadius: radio.chico,
              backgroundColor: activa || pressed ? noche.linea : 'transparent',
            })}>
            <View>{tabBarIcon({ focused: activa, color: tinta, size: 24 })}</View>
            <Text style={{ fontSize: 13, lineHeight: 18, fontWeight: activa ? '700' : '600', color: tinta }}>{title}</Text>
          </Pressable>
        );
      })}
      <Contador alCostado />
    </ScrollView>
  );
}

/** La barra de estado del teléfono va en blanco, porque arriba siempre hay azul noche. */
export function EstadoClaro() {
  return <StatusBar style="light" />;
}

/** Encabezado de las pantallas internas, con el botón para volver. */
export function useOpcionesEncabezado() {
  return {
    headerStyle: { backgroundColor: noche.fondo },
    headerTintColor: '#FFFFFF',
    headerTitleStyle: { color: '#FFFFFF', fontSize: 16 },
    headerShadowVisible: false,
    headerBackTitle: 'Volver',
    headerRight: () => <ContadorDelEncabezado />,
    contentStyle: { backgroundColor: color.fondo },
  } as const;
}
