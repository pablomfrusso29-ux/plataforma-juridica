import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { color } from '@/components/tema';

function icono(name: SymbolViewProps['name']) {
  return function Icono({ color: tinte }: { color: ColorValue }) {
    return <SymbolView name={name} tintColor={tinte} size={24} />;
  };
}

export default function AppLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.primario,
        tabBarInactiveTintColor: color.textoSuave,
        // Barra más alta para que las etiquetas no se corten y sea fácil de tocar.
        tabBarStyle: {
          backgroundColor: color.superficie,
          borderTopColor: color.borde,
          height: 70 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 10,
        },
        tabBarLabelStyle: { fontSize: 12, lineHeight: 18, fontWeight: '600' },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Hoy', tabBarIcon: icono({ ios: 'calendar', android: 'today', web: 'today' }) }}
      />
      <Tabs.Screen
        name="clientes"
        options={{
          title: 'Clientes',
          tabBarIcon: icono({ ios: 'person.2', android: 'group', web: 'group' }),
        }}
      />
      <Tabs.Screen
        name="plazos"
        options={{
          title: 'Plazos',
          tabBarIcon: icono({ ios: 'hourglass', android: 'hourglass_empty', web: 'hourglass_empty' }),
        }}
      />
      <Tabs.Screen
        name="biblioteca"
        options={{
          title: 'Biblioteca',
          tabBarIcon: icono({ ios: 'books.vertical', android: 'local_library', web: 'local_library' }),
        }}
      />
      <Tabs.Screen
        name="cuenta"
        options={{ title: 'Cuenta', tabBarIcon: icono({ ios: 'person', android: 'person', web: 'person' }) }}
      />
      {/* Lo que llega con «Compartir» desde otra app; no va en la barra. */}
      <Tabs.Screen name="compartido" options={{ href: null }} />
    </Tabs>
  );
}
