import { router, useLocalSearchParams } from 'expo-router';

import { FormularioFuente } from '@/components/FormularioFuente';
import { Aviso, Cargando, Pantalla } from '@/components/ui';
import { actualizarFuente, obtenerFuente } from '@/lib/datos';
import { useCarga } from '@/lib/useCarga';

export default function EditarFuente() {
  const { fuenteId } = useLocalSearchParams<{ fuenteId: string }>();
  const { datos, error, cargando } = useCarga(() => obtenerFuente(fuenteId), fuenteId);

  return (
    <Pantalla arriba={false}>
      {error ? <Aviso texto={error} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {datos ? (
        <FormularioFuente
          inicial={datos}
          conPdf={!!datos.archivo}
          textoBoton="Guardar cambios"
          onGuardar={async (cambios) => {
            // Si cambió el enlace o la cita, hay que volver a cotejarla.
            const cambioClave = cambios.url !== datos.url || cambios.titulo !== datos.titulo;
            await actualizarFuente(fuenteId, cambioClave ? { ...cambios, verificada: false } : cambios);
            router.back();
          }}
        />
      ) : null}
    </Pantalla>
  );
}
