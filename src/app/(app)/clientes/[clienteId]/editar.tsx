import { router, useLocalSearchParams } from 'expo-router';

import { FormularioCliente } from '@/components/FormularioCliente';
import { Aviso, Cargando, Pantalla } from '@/components/ui';
import { actualizarCliente, obtenerCliente } from '@/lib/datos';
import { useCarga } from '@/lib/useCarga';

export default function EditarCliente() {
  const { clienteId } = useLocalSearchParams<{ clienteId: string }>();
  const { datos, error, cargando } = useCarga(() => obtenerCliente(clienteId), clienteId);

  return (
    <Pantalla arriba={false}>
      {error ? <Aviso texto={error} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {datos ? (
        <FormularioCliente
          inicial={datos}
          textoBoton="Guardar cambios"
          onGuardar={async (cambios) => {
            await actualizarCliente(clienteId, cambios);
            router.back();
          }}
        />
      ) : null}
    </Pantalla>
  );
}
