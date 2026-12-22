import { Stack } from 'expo-router';

import { color } from '@/components/tema';

export const unstable_settings = { initialRouteName: 'index' };

export default function BibliotecaLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: color.fondo },
        headerTintColor: color.primario,
        headerTitleStyle: { color: color.texto },
        headerShadowVisible: false,
        headerBackTitle: 'Volver',
      }}>
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Biblioteca' }} />
      <Stack.Screen name="[id]" options={{ title: 'Ficha de fuente' }} />
      <Stack.Screen name="[tipo]/[id]" options={{ title: 'Ficha de fuente' }} />
      <Stack.Screen name="norma/[id]" options={{ title: 'Norma' }} />
      <Stack.Screen name="voz/[id]" options={{ title: 'Voz' }} />
      <Stack.Screen name="revisar" options={{ title: 'Revisar voces' }} />
      <Stack.Screen name="fallos" options={{ title: 'Fallos de Tierra del Fuego' }} />
      <Stack.Screen name="ccyc/[articulo]" options={{ title: 'Código Civil y Comercial' }} />
      <Stack.Screen name="mias/nueva" options={{ title: 'Nueva fuente' }} />
      <Stack.Screen name="mias/[fuenteId]/index" options={{ title: 'Mi fuente' }} />
      <Stack.Screen name="mias/[fuenteId]/editar" options={{ title: 'Editar fuente' }} />
    </Stack>
  );
}
