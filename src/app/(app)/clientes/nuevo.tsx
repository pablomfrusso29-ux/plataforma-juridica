import { router, useLocalSearchParams } from 'expo-router';

import { FormularioCliente } from '@/components/FormularioCliente';
import { Pantalla } from '@/components/ui';
import { crearCliente } from '@/lib/datos';
import { empezarCaso } from '@/lib/empezar-caso';

export default function NuevoCliente() {
  /** Se vino de «Empezar un caso»: al crearlo se sigue con la entrevista. */
  const { empezar } = useLocalSearchParams<{ empezar?: string }>();
  return (
    <Pantalla arriba={false}>
      <FormularioCliente
        textoBoton={empezar ? 'Crear cliente y empezar el caso' : 'Crear cliente'}
        onGuardar={async (datos) => {
          const c = await crearCliente(datos);
          if (empezar) await empezarCaso(c.id, null, true);
          else router.replace({ pathname: '/clientes/[clienteId]', params: { clienteId: c.id } });
        }}
      />
    </Pantalla>
  );
}
