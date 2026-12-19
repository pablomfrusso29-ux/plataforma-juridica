import { Stack } from 'expo-router';

import { color } from '@/components/tema';

// Al abrir un expediente desde Hoy, la lista queda debajo para poder volver.
export const unstable_settings = { initialRouteName: 'index' };

export default function ExpedientesLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: color.fondo },
        headerTintColor: color.primario,
        headerTitleStyle: { color: color.texto },
        headerShadowVisible: false,
        headerBackTitle: 'Volver',
      }}>
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Expedientes' }} />
      <Stack.Screen name="nuevo" options={{ title: 'Nuevo expediente' }} />
      <Stack.Screen name="[id]/index" options={{ title: 'Expediente' }} />
      <Stack.Screen name="[id]/editar" options={{ title: 'Editar expediente' }} />
      <Stack.Screen name="[id]/entrevistas/nueva" options={{ title: 'Subir entrevista' }} />
      <Stack.Screen name="[id]/entrevistas/[entrevistaId]" options={{ title: 'Entrevista' }} />
    </Stack>
  );
}
