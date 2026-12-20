import { router, useLocalSearchParams } from 'expo-router';

import { FormularioCaso } from '@/components/FormularioCaso';
import { Aviso, Cargando, Pantalla } from '@/components/ui';
import { actualizarCaso, listarClientes, obtenerCaso } from '@/lib/datos';
import { useCarga } from '@/lib/useCarga';

export default function EditarCaso() {
  const { casoId } = useLocalSearchParams<{ clienteId: string; casoId: string }>();
  const { datos, error, cargando } = useCarga(async () => {
    const [caso, clientes] = await Promise.all([obtenerCaso(casoId), listarClientes()]);
    return { caso, clientes };
  }, casoId);

  return (
    <Pantalla arriba={false}>
      {error ? <Aviso texto={error} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {datos?.caso ? (
        <FormularioCaso
          inicial={datos.caso}
          clientes={datos.clientes}
          textoBoton="Guardar cambios"
          onGuardar={async (cambios) => {
            await actualizarCaso(casoId, cambios);
            if (cambios.cliente_id !== datos.caso!.cliente_id) {
              // Cambió de cliente: la ficha del caso cuelga ahora del otro cliente.
              router.dismissTo({
                pathname: '/clientes/[clienteId]',
                params: { clienteId: cambios.cliente_id },
              });
            } else {
              router.back();
            }
          }}
        />
      ) : null}
    </Pantalla>
  );
}
