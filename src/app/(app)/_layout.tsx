import { Tabs } from 'expo-router';
import { Text, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CuidarSaldo } from '@/components/Creditos';
import { Icono, type NombreIcono } from '@/components/Icono';
import { BarraPrincipal, EstadoClaro } from '@/components/Navegacion';
import { color, noche } from '@/components/tema';
import { useEscritorio } from '@/components/ui';

function icono(nombre: NombreIcono) {
  return function IconoDeBarra({ color: tinte }: { color: ColorValue }) {
    return <Icono nombre={nombre} tinta={tinte} tam={24} />;
  };
}

export default function AppLayout() {
  const insets = useSafeAreaInsets();
  const escritorio = useEscritorio();
  return (
    <>
      <EstadoClaro />
      <CuidarSaldo />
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
          // Con cinco secciones, «Expedientes» entra justo en un celular angosto.
          tabBarItemStyle: { paddingHorizontal: 0 },
          tabBarLabelStyle: { fontSize: 12, lineHeight: 18, fontWeight: '600', letterSpacing: -0.3, marginHorizontal: -6, maxWidth: '120%' },
        }}>
        <Tabs.Screen
          name="index"
          options={{ title: 'Hoy', tabBarIcon: icono('hoy') }}
        />
        <Tabs.Screen
          name="clientes"
          options={{
            title: 'Clientes',
            tabBarIcon: icono('clientes'),
          }}
        />
        <Tabs.Screen
          name="expedientes"
          options={{ title: 'Expedientes', tabBarIcon: icono('judicial') }}
        />
        <Tabs.Screen
          name="biblioteca"
          options={{
            title: 'Biblioteca',
            tabBarIcon: icono('biblioteca'),
          }}
        />
        <Tabs.Screen
          name="cuenta"
          options={{ title: 'Cuenta', tabBarIcon: icono('cuenta') }}
        />
        {/* Lo que llega con «Compartir» desde otra app; no va en la barra. */}
        <Tabs.Screen name="compartido" options={{ href: null }} />
        {/* «Llegó una cédula»: se abre desde Hoy o desde el expediente. */}
        <Tabs.Screen name="cedula" options={{ href: null }} />
        {/* «Pegar proveído»: se abre desde Expedientes o desde el expediente. */}
        <Tabs.Screen name="proveido" options={{ href: null }} />
        {/* «Importar causas» desde una planilla: se abre desde Expedientes o desde Clientes. */}
        <Tabs.Screen name="importar-causas" options={{ href: null }} />
        {/* Un vencimiento y «Agregar vencimiento»: se abren desde Hoy, el caso o el expediente. */}
        <Tabs.Screen name="vencimiento" options={{ href: null }} />
        <Tabs.Screen name="agregar-vencimiento" options={{ href: null }} />
        {/* La dirección de antes: lleva a la cédula o a «Agregar vencimiento». */}
        <Tabs.Screen name="plazos" options={{ href: null }} />
        {/* «Avisar al cliente»: se abre desde Hoy, desde el caso o al presentar un escrito. */}
        <Tabs.Screen name="avisar" options={{ href: null }} />
        {/* Avisos por correo de los portales: se abre desde Hoy o desde Cuenta. */}
        <Tabs.Screen name="avisos-portales" options={{ href: null }} />
        {/* Créditos de IA: se abre desde el contador. */}
        <Tabs.Screen name="creditos" options={{ href: null }} />
        {/* Panel de administración: se abre desde Cuenta, si la persona administra. */}
        <Tabs.Screen name="administracion" options={{ href: null }} />
      </Tabs>
    </>
  );
}
