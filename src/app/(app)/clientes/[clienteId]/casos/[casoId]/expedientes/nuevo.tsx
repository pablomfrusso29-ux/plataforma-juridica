import { router, useLocalSearchParams } from 'expo-router';

import { FormularioExpediente } from '@/components/FormularioExpediente';
import { Pantalla, TextoSuave } from '@/components/ui';
import { crearExpediente } from '@/lib/datos';

export default function NuevoExpediente() {
  const { clienteId, casoId, tipo } = useLocalSearchParams<{ clienteId: string; casoId: string; tipo?: string }>();
  return (
    <Pantalla arriba={false}>
      <TextoSuave>
        Cargá el expediente cuando el caso pasa a juicio o a un trámite administrativo. Si el caso no tiene un
        tipo elegido y estaba en consulta, negociación o mediación, pasa a «Juicio o trámite».
      </TextoSuave>
      <FormularioExpediente
        inicial={{ tipo: tipo === 'administrativo' ? 'administrativo' : 'judicial' }}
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
