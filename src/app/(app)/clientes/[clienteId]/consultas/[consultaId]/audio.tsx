import { router, useLocalSearchParams } from 'expo-router';

import { SubirAudio } from '@/components/SubirAudio';

export default function SubirAudioConsulta() {
  const { clienteId, consultaId, tipo } = useLocalSearchParams<{ clienteId: string; consultaId: string; tipo?: string }>();
  return (
    <SubirAudio
      consultaId={consultaId}
      tipoInicial={tipo}
      alSubir={(entrevistaId, aviso) =>
        router.replace({
          pathname: '/clientes/[clienteId]/consultas/[consultaId]/entrevistas/[entrevistaId]',
          params: { clienteId, consultaId, entrevistaId, ...(aviso ? { aviso } : {}) },
        })
      }
    />
  );
}
