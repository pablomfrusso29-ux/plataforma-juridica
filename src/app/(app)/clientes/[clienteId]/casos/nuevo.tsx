import { router, useLocalSearchParams } from 'expo-router';

import { FormularioCaso } from '@/components/FormularioCaso';
import { Pantalla, TextoSuave } from '@/components/ui';
import { crearCaso } from '@/lib/datos';

export default function NuevoCaso() {
  const { clienteId } = useLocalSearchParams<{ clienteId: string }>();
  return (
    <Pantalla arriba={false}>
      <TextoSuave>
        El caso arranca en «Consulta». Después lo vas pasando a negociación, mediación o juicio, y si llega a juicio o a
        un trámite le agregás el expediente.
      </TextoSuave>
      <FormularioCaso
        inicial={{ cliente_id: clienteId }}
        textoBoton="Crear caso"
        onGuardar={async (datos) => {
          const caso = await crearCaso(datos);
          router.replace({
            pathname: '/clientes/[clienteId]/casos/[casoId]',
            params: { clienteId, casoId: caso.id },
          });
        }}
      />
    </Pantalla>
  );
}
