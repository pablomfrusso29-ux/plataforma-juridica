import { Stack } from 'expo-router';

import { color } from '@/components/tema';

// Al abrir un caso desde Hoy, la lista de clientes queda debajo para poder volver.
export const unstable_settings = { initialRouteName: 'index' };

const C = '[clienteId]/casos/[casoId]';
const Q = '[clienteId]/consultas/[consultaId]';

export default function ClientesLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: color.fondo },
        headerTintColor: color.primario,
        headerTitleStyle: { color: color.texto },
        headerShadowVisible: false,
        headerBackTitle: 'Volver',
      }}>
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Clientes' }} />
      <Stack.Screen name="nuevo" options={{ title: 'Nuevo cliente' }} />
      <Stack.Screen name="analizar" options={{ title: 'Analizar un caso' }} />
      <Stack.Screen name="[clienteId]/index" options={{ title: 'Cliente' }} />
      <Stack.Screen name="[clienteId]/editar" options={{ title: 'Editar cliente' }} />
      <Stack.Screen name="[clienteId]/casos/nuevo" options={{ title: 'Nuevo caso' }} />
      <Stack.Screen name="[clienteId]/honorarios" options={{ title: 'Honorarios y tiempo' }} />
      <Stack.Screen name="[clienteId]/consultas/nueva" options={{ title: 'Nueva consulta' }} />
      <Stack.Screen name={`${Q}/index`} options={{ title: 'Consulta' }} />
      <Stack.Screen name={`${Q}/tablero`} options={{ title: 'Tablero de análisis' }} />
      <Stack.Screen name={`${Q}/informe`} options={{ title: 'Informe' }} />
      <Stack.Screen name={`${Q}/escrito`} options={{ title: 'Escrito' }} />
      <Stack.Screen name={`${Q}/redactar`} options={{ title: 'Redactar escrito' }} />
      <Stack.Screen name={`${Q}/audio`} options={{ title: 'Subir audio' }} />
      <Stack.Screen name={`${Q}/entrevistas/[entrevistaId]`} options={{ title: 'Audio' }} />
      <Stack.Screen name={`${C}/index`} options={{ title: 'Caso' }} />
      <Stack.Screen name={`${C}/editar`} options={{ title: 'Editar caso' }} />
      <Stack.Screen name={`${C}/audio`} options={{ title: 'Subir audio' }} />
      <Stack.Screen name={`${C}/entrevistas/[entrevistaId]`} options={{ title: 'Audio' }} />
      <Stack.Screen name={`${C}/expedientes/nuevo`} options={{ title: 'Nuevo expediente' }} />
      <Stack.Screen name={`${C}/expedientes/[id]/index`} options={{ title: 'Expediente' }} />
      <Stack.Screen name={`${C}/expedientes/[id]/editar`} options={{ title: 'Editar expediente' }} />
    </Stack>
  );
}
