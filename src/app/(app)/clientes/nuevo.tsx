import { router, useLocalSearchParams } from 'expo-router';

import { FormularioCliente } from '@/components/FormularioCliente';
import { Pantalla } from '@/components/ui';
import { crearCliente, listarClientes } from '@/lib/datos';
import { useCarga } from '@/lib/useCarga';

export default function NuevoCliente() {
  /** Se vino de «Empezar caso o contrato» («1») o de algo que mandó por WhatsApp («mando»): al crearlo se sigue con eso. */
  const { empezar } = useLocalSearchParams<{ empezar?: string }>();
  // Solo para avisar si ya está: si no carga, se puede crear igual.
  const { datos: clientes } = useCarga(listarClientes);
  return (
    <Pantalla arriba={false}>
      <FormularioCliente
        otros={clientes?.map((c) => ({ id: c.id, nombre: c.nombre, casos: c.casos.length }))}
        textoBoton={empezar ? 'Crear cliente y seguir' : 'Crear cliente'}
        onGuardar={async (datos) => {
          const c = await crearCliente(datos);
          if (empezar === 'mando') router.replace({ pathname: '/clientes/[clienteId]/lo-que-mando', params: { clienteId: c.id } });
          else if (empezar) router.replace({ pathname: '/clientes/analizar', params: { elegido: c.id } });
          else router.replace({ pathname: '/clientes/[clienteId]', params: { clienteId: c.id } });
        }}
      />
    </Pantalla>
  );
}
