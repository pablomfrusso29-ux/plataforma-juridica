import { router, useLocalSearchParams } from 'expo-router';

import { SubirAudio } from '@/components/SubirAudio';

export default function SubirAudioCaso() {
  const { clienteId, casoId, tipo } = useLocalSearchParams<{ clienteId: string; casoId: string; tipo?: string }>();
  return (
    <SubirAudio
      casoId={casoId}
      tipoInicial={tipo}
      alSubir={(entrevistaId, aviso) =>
        router.replace({
          pathname: '/clientes/[clienteId]/casos/[casoId]/entrevistas/[entrevistaId]',
          params: { clienteId, casoId, entrevistaId, ...(aviso ? { aviso } : {}) },
        })
      }
    />
  );
}
