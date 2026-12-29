import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Text, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarraPrincipal, EstadoClaro } from '@/components/Navegacion';
import { color, noche } from '@/components/tema';
import { useEscritorio } from '@/components/ui';

function icono(name: SymbolViewProps['name']) {
  return function Icono({ color: tinte }: { color: ColorValue }) {
    return <SymbolView name={name} tintColor={tinte} size={24} />;
  };
}

export default function AppLayout() {
  const insets = useSafeAreaInsets();
  const escritorio = useEscritorio();
  return (
    <>
      <EstadoClaro />
      {process.env.EXPO_PUBLIC_COPIA ? (
        <View style={{ backgroundColor: '#FFE9B8', paddingHorizontal: 14, paddingVertical: 5, paddingTop: insets.top + 5 }}>
          <Text style={{ fontSize: 13, lineHeight: 18, fontWeight: '600', color: '#5C3D00' }}>
            Copia de prueba. Ves tus mismos clientes y casos, y lo que cargues acá también queda en la app publicada.
          </Text>
        </View>
      ) : null}
      <Tabs
        tabBar={(props) => <BarraPrincipal {...props} />}
        screenOptions={{
          headerShown: false,
          tabBarPosition: escritorio ? 'left' : 'bottom',
          sceneStyle: { backgroundColor: color.fondo },
          tabBarActiveTintColor: '#FFFFFF',
          tabBarInactiveTintColor: noche.texto,
          // Barra más alta para que las etiquetas no se corten y sea fácil de tocar.
          tabBarStyle: {
            backgroundColor: noche.barra,
            borderTopColor: noche.barra,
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
        {/* «Llegó una cédula»: se abre desde Hoy o desde el expediente. */}
        <Tabs.Screen name="cedula" options={{ href: null }} />
        {/* «Avisar al cliente»: se abre desde Hoy, desde el caso o al presentar un escrito. */}
        <Tabs.Screen name="avisar" options={{ href: null }} />
        {/* Avisos por correo de los portales: se abre desde Hoy o desde Cuenta. */}
        <Tabs.Screen name="avisos-portales" options={{ href: null }} />
        {/* Panel de administración: se abre desde Cuenta, si la persona administra. */}
        <Tabs.Screen name="administracion" options={{ href: null }} />
      </Tabs>
    </>
  );
}
