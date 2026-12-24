import { router, useLocalSearchParams } from 'expo-router';

import { MesaClientes } from '@/components/cliente/MesaClientes';
import { useEscritorio } from '@/components/ui';

export default function Clientes() {
  const escritorio = useEscritorio();
  // En escritorio el elegido va en la dirección, para que «Volver» y recargar lo conserven.
  const { ver } = useLocalSearchParams<{ ver?: string }>();
  return (
    <MesaClientes
      elegido={ver}
      onElegir={(id) => {
        if (escritorio) router.setParams({ ver: id });
        else router.push({ pathname: '/clientes/[clienteId]', params: { clienteId: id } });
      }}
    />
  );
}
