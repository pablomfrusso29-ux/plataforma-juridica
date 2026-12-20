import { router } from 'expo-router';

import { FormularioCliente } from '@/components/FormularioCliente';
import { Pantalla } from '@/components/ui';
import { crearCliente } from '@/lib/datos';

export default function NuevoCliente() {
  return (
    <Pantalla arriba={false}>
      <FormularioCliente
        textoBoton="Crear cliente"
        onGuardar={async (datos) => {
          const c = await crearCliente(datos);
          router.replace({ pathname: '/clientes/[clienteId]', params: { clienteId: c.id } });
        }}
      />
    </Pantalla>
  );
}
