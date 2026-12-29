import { router, useLocalSearchParams } from 'expo-router';

import { FichaCliente } from '@/components/cliente/FichaCliente';

export default function PantallaCliente() {
  const { clienteId } = useLocalSearchParams<{ clienteId: string }>();
  return (
    // La clave rehace la ficha: nunca se ven datos de un cliente con las acciones de otro.
    <FichaCliente key={clienteId} clienteId={clienteId} alBorrar={() => (router.canGoBack() ? router.back() : router.replace('/clientes'))} />
  );
}
