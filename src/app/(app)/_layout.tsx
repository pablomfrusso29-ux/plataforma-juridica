import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { color } from '@/components/tema';

function icono(name: SymbolViewProps['name']) {
  return function Icono({ color: tinte }: { color: ColorValue }) {
    return <SymbolView name={name} tintColor={tinte} size={24} />;
  };
}

export default function AppLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.primario,
        tabBarInactiveTintColor: color.textoSuave,
        tabBarStyle: { backgroundColor: color.superficie, borderTopColor: color.borde },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Hoy', tabBarIcon: icono({ ios: 'calendar', android: 'today', web: 'today' }) }}
      />
      <Tabs.Screen
        name="expedientes"
        options={{
          title: 'Expedientes',
          tabBarIcon: icono({ ios: 'folder', android: 'folder_open', web: 'folder_open' }),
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
        name="cuenta"
        options={{ title: 'Cuenta', tabBarIcon: icono({ ios: 'person', android: 'person', web: 'person' }) }}
      />
    </Tabs>
  );
}
