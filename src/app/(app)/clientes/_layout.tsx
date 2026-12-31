import { Stack } from 'expo-router';

import { useOpcionesEncabezado } from '@/components/Navegacion';

// Al abrir un caso desde Hoy, la lista de clientes queda debajo para poder volver.
export const unstable_settings = { initialRouteName: 'index' };

const C = '[clienteId]/casos/[casoId]';
const Q = '[clienteId]/consultas/[consultaId]';

export default function ClientesLayout() {
  const opciones = useOpcionesEncabezado();
  return (
    <Stack screenOptions={opciones}>
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Clientes' }} />
      <Stack.Screen name="nuevo" options={{ title: 'Nuevo cliente' }} />
      <Stack.Screen name="analizar" options={{ title: 'Empezar' }} />
      <Stack.Screen name="[clienteId]/index" options={{ title: 'Cliente' }} />
      <Stack.Screen name="[clienteId]/editar" options={{ title: 'Editar cliente' }} />
      <Stack.Screen name="[clienteId]/honorarios" options={{ title: 'Honorarios y tiempo' }} />
      <Stack.Screen name="[clienteId]/lo-que-mando" options={{ title: 'Lo que te mandó' }} />
      <Stack.Screen name="[clienteId]/contratos/[consultaId]" options={{ title: 'Contrato' }} />
      <Stack.Screen name={`${Q}/index`} options={{ title: 'Caso' }} />
      <Stack.Screen name={`${Q}/tablero`} options={{ title: 'Caso' }} />
      <Stack.Screen name={`${Q}/informe`} options={{ title: 'Informe' }} />
      <Stack.Screen name={`${Q}/redactar`} options={{ title: 'Caso' }} />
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
