import { router, useLocalSearchParams } from 'expo-router';

import { FormularioExpediente } from '@/components/FormularioExpediente';
import { Pantalla, TextoSuave } from '@/components/ui';
import { crearExpediente } from '@/lib/datos';

export default function NuevoExpediente() {
  const { clienteId, casoId } = useLocalSearchParams<{ clienteId: string; casoId: string }>();
  return (
    <Pantalla arriba={false}>
      <TextoSuave>
        Cargá el expediente cuando el caso pasa a juicio o a un trámite administrativo. Si el caso estaba en consulta,
        negociación o mediación, pasa a «Juicio o trámite».
      </TextoSuave>
      <FormularioExpediente
        textoBoton="Crear expediente"
        onGuardar={async (datos) => {
          const exp = await crearExpediente(casoId, datos);
          router.replace({
            pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]',
            params: { clienteId, casoId, id: exp.id },
          });
        }}
      />
    </Pantalla>
  );
}
