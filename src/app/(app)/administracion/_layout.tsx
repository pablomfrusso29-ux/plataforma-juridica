import { Stack } from 'expo-router';

import { useOpcionesEncabezado } from '@/components/Navegacion';

export const unstable_settings = { initialRouteName: 'index' };

export default function AdministracionLayout() {
  const opciones = useOpcionesEncabezado();
  return (
    <Stack screenOptions={opciones}>
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Administración' }} />
      <Stack.Screen name="novedades" options={{ title: 'Administración' }} />
      <Stack.Screen name="respaldo" options={{ title: 'Administración' }} />
    </Stack>
  );
}
