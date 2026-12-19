import { router, useLocalSearchParams } from 'expo-router';

import { FormularioExpediente } from '@/components/FormularioExpediente';
import { Aviso, Cargando, Pantalla } from '@/components/ui';
import { actualizarExpediente, obtenerExpediente } from '@/lib/datos';
import { useCarga } from '@/lib/useCarga';

export default function EditarExpediente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { datos, error, cargando } = useCarga(() => obtenerExpediente(id), id);

  return (
    <Pantalla arriba={false}>
      {error ? <Aviso texto={error} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {datos ? (
        <FormularioExpediente
          inicial={datos}
          textoBoton="Guardar cambios"
          onGuardar={async (cambios) => {
            await actualizarExpediente(id, cambios);
            router.back();
          }}
        />
      ) : null}
    </Pantalla>
  );
}
