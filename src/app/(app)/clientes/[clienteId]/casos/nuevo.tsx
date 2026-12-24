import { router, useLocalSearchParams } from 'expo-router';

import { FormularioCaso } from '@/components/FormularioCaso';
import { Pantalla, TextoSuave } from '@/components/ui';
import { crearCaso } from '@/lib/datos';
import { elegirTipo, etapaDelPaso } from '@/lib/etapas';

export default function NuevoCaso() {
  const { clienteId } = useLocalSearchParams<{ clienteId: string }>();
  return (
    <Pantalla arriba={false}>
      <TextoSuave>
        Si elegís el tipo, el caso arranca en su primera etapa y te muestra qué hacer en cada una. También podés elegirlo
        después. El expediente se agrega cuando llega a juicio o a un trámite.
      </TextoSuave>
      <FormularioCaso
        inicial={{ cliente_id: clienteId }}
        elegirTipo
        textoBoton="Crear caso"
        onGuardar={async (datos, tipo) => {
          const guia = tipo && elegirTipo(tipo, 'consulta', null);
          const caso = await crearCaso({ ...datos, ...(guia && { ...guia, etapa: etapaDelPaso(guia.paso) }) });
          router.replace({
            pathname: '/clientes/[clienteId]/casos/[casoId]',
            params: { clienteId, casoId: caso.id },
          });
        }}
      />
    </Pantalla>
  );
}
