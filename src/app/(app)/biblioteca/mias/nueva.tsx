import { router } from 'expo-router';

import { FormularioFuente } from '@/components/FormularioFuente';
import { Pantalla } from '@/components/ui';
import { crearFuente } from '@/lib/datos';

export default function NuevaFuente() {
  return (
    <Pantalla arriba={false}>
      <FormularioFuente
        textoBoton="Guardar en la biblioteca"
        onGuardar={async (datos) => {
          const f = await crearFuente(datos);
          router.replace({ pathname: '/biblioteca/mias/[fuenteId]', params: { fuenteId: f.id } });
        }}
      />
    </Pantalla>
  );
}
