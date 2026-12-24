import { router, Stack, useLocalSearchParams } from 'expo-router';

import { FichaCliente } from '@/components/cliente/FichaCliente';
import { MesaClientes } from '@/components/cliente/MesaClientes';
import { useEscritorio } from '@/components/ui';

/** En el celular, la ficha sola; en escritorio, la misma pantalla de Clientes con este cliente abierto. */
export default function PantallaCliente() {
  const escritorio = useEscritorio();
  const { clienteId } = useLocalSearchParams<{ clienteId: string }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: !escritorio }} />
      {escritorio ? (
        <MesaClientes elegido={clienteId} onElegir={(id) => router.setParams({ clienteId: id })} />
      ) : (
        <FichaCliente
          clienteId={clienteId}
          alBorrar={() => (router.canGoBack() ? router.back() : router.replace('/clientes'))}
        />
      )}
    </>
  );
}
