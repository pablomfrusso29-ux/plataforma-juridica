import { router, useLocalSearchParams } from 'expo-router';

import { FormularioExpediente } from '@/components/FormularioExpediente';
import { Aviso, Cargando, Pantalla, TextoSuave } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { crearExpediente, datosParaExpediente, miJurisdiccion } from '@/lib/datos';
import { sugerirExpediente, tipoSugerido } from '@/lib/expediente-sugerido';
import type { TipoExpediente } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

export default function NuevoExpediente() {
  const { clienteId, casoId, tipo } = useLocalSearchParams<{ clienteId: string; casoId: string; tipo?: string }>();
  const { sesion } = useAuth();
  const { datos, error } = useCarga(async () => {
    const [d, mia] = await Promise.all([datosParaExpediente(casoId), sesion ? miJurisdiccion(sesion.user.id) : null]);
    return { ...d, mia };
  }, casoId);
  if (!datos?.caso) {
    return (
      <Pantalla arriba={false}>{error || datos ? <Aviso texto={error ?? 'El caso no existe o no tenés acceso.'} /> : <Cargando />}</Pantalla>
    );
  }
  const { caso, problema, mia } = datos;
  const sugerir = (t: TipoExpediente) => ({
    ...sugerirExpediente(t, caso, caso.clientes?.nombre ?? null, problema),
    // La del caso; si no se sabe, la del perfil.
    jurisdiccion: problema?.consultas?.jurisdiccion ?? mia ?? undefined,
  });
  return (
    <Pantalla arriba={false}>
      <TextoSuave>
        Cargá el expediente cuando el caso pasa a juicio o a un trámite administrativo. Si el caso no tiene un
        tipo elegido y estaba en consulta, negociación o mediación, pasa a «Juicio o trámite». Lo que ya se sabía del caso
        viene completo: revisalo.
      </TextoSuave>
      <FormularioExpediente
        inicial={sugerir(tipo === 'administrativo' || tipo === 'judicial' ? tipo : tipoSugerido(problema))}
        sugerir={sugerir}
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
