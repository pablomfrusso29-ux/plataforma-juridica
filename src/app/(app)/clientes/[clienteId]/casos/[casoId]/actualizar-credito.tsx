import { Stack, useLocalSearchParams } from 'expo-router';

import { ActualizarCredito, type CreditoInicial } from '@/components/ActualizarCredito';
import { Aviso, Cargando, Pantalla } from '@/components/ui';
import { primerDiaDeMora } from '@/lib/creditos';
import { detalleCaso, liquidacionGuardada } from '@/lib/datos';
import { escenariosGuardados } from '@/lib/escenarios';
import { hoyISO } from '@/lib/fechas';
import { leerDeTexto, liquidar } from '@/lib/liquidacion';
import { useCarga } from '@/lib/useCarga';
import { useMiJurisdiccion } from '@/lib/useMiJurisdiccion';

export default function ActualizarCreditoDelCaso() {
  const { casoId } = useLocalSearchParams<{ casoId: string }>();
  const mia = useMiJurisdiccion();
  const { datos, error } = useCarga(async () => {
    const { expedientes, problema } = await detalleCaso(casoId);
    const guardada = problema ? await liquidacionGuardada(problema.id) : null;
    const l = guardada ? leerDeTexto(guardada) : null;
    const e = problema ? escenariosGuardados(problema) : null;
    const judicial = expedientes.filter((x) => x.tipo === 'judicial').at(-1);
    const egreso = l?.egreso || e?.egreso || '';
    return {
      capital: (l && liquidar(l, hoyISO())?.total) || 0,
      inicio: egreso ? primerDiaDeMora(egreso) : '',
      inicioJuicio: e?.inicio_juicio || judicial?.fecha_inicio || '',
      jurisdiccion: (judicial ?? expedientes.at(-1))?.jurisdiccion ?? null,
    };
  }, casoId);
  const inicial: CreditoInicial | null = datos && (datos.jurisdiccion || mia) ? { ...datos, jurisdiccion: (datos.jurisdiccion ?? mia)! } : null;

  return (
    <Pantalla arriba={false} titulo="Actualizar un crédito laboral">
      <Stack.Screen options={{ title: 'Actualizar un crédito' }} />
      {error ? <Aviso texto={error} /> : inicial ? <ActualizarCredito inicial={inicial} /> : <Cargando />}
    </Pantalla>
  );
}
