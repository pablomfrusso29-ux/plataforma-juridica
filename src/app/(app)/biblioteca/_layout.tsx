import { Stack } from 'expo-router';

import { useOpcionesEncabezado } from '@/components/Navegacion';

export const unstable_settings = { initialRouteName: 'index' };

export default function BibliotecaLayout() {
  const opciones = useOpcionesEncabezado();
  return (
    <Stack screenOptions={opciones}>
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Biblioteca' }} />
      <Stack.Screen name="[id]" options={{ title: 'Ficha de fuente' }} />
      <Stack.Screen name="voz/[id]" options={{ title: 'Voz' }} />
      <Stack.Screen name="revisar" options={{ title: 'Revisar voces' }} />
      <Stack.Screen name="fallos" options={{ title: 'Fallos' }} />
      <Stack.Screen name="fallos-prueba/index" options={{ title: 'Fallos de despido' }} />
      <Stack.Screen name="fallos-prueba/[id]" options={{ title: 'Fallo' }} />
      <Stack.Screen name="codigos-nacionales" options={{ title: 'Códigos nacionales' }} />
      <Stack.Screen name="leyes-tdf" options={{ title: 'Leyes de Tierra del Fuego' }} />
      <Stack.Screen name="otras-provincias" options={{ title: 'Leyes de otras provincias' }} />
      <Stack.Screen name="ccyc/[articulo]" options={{ title: 'Código Civil y Comercial' }} />
      <Stack.Screen name="mias/nueva" options={{ title: 'Nueva fuente' }} />
      <Stack.Screen name="mias/[fuenteId]/index" options={{ title: 'Mi fuente' }} />
      <Stack.Screen name="mias/[fuenteId]/editar" options={{ title: 'Editar fuente' }} />
    </Stack>
  );
}
