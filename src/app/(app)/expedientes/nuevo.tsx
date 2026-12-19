import { router } from 'expo-router';

import { FormularioExpediente } from '@/components/FormularioExpediente';
import { Pantalla } from '@/components/ui';
import { crearExpediente } from '@/lib/datos';

export default function NuevoExpediente() {
  return (
    <Pantalla arriba={false}>
      <FormularioExpediente
        textoBoton="Crear expediente"
        onGuardar={async (datos) => {
          const exp = await crearExpediente(datos);
          router.replace({ pathname: '/expedientes/[id]', params: { id: exp.id } });
        }}
      />
    </Pantalla>
  );
}
