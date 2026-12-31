// La charla con la IA sobre el análisis, al costado de «Evaluar». Los cambios los
// hace el servidor: el análisis no se escribe desde la app.
import { useState } from 'react';

import { useEscritorio } from '@/components/ui';
import { cambiarEnElAnalisis } from '@/lib/datos';
import { gastoDeAnalisis } from '@/lib/saldoIA';
import type { Problema } from '@/lib/tipos';

import { lugarEnElAnalisis, textoDelAnalisis, type PartesDelAnalisis } from '../../../supabase/functions/_shared/analisis-en-renglones';

import { AbrirCharla, Charla, HojaDeCharla, useDialogo } from './Dialogo';
import { Caja } from './piezas';

export function HablarDelAnalisis({ p, recargar, onReanalizar }: { p: Problema; recargar: () => Promise<void>; onReanalizar: () => Promise<unknown> }) {
  const ancha = useEscritorio();
  const dialogo = useDialogo(p.id, null);
  const [abierta, setAbierta] = useState(false);
  if (!dialogo.turnos) return null;
  const partes: PartesDelAnalisis = { estrategia: p.estrategia, riesgos: p.riesgos, contraargumentos: p.contraargumentos };
  const charla = (
    <Charla
      problemaId={p.id}
      escritoId={null}
      dialogo={dialogo}
      texto={textoDelAnalisis(partes)}
      lugar={(c) => lugarEnElAnalisis(partes, c)}
      onAplicar={async (m, indices, deshacer) => {
        try {
          // De a uno: cada cambio parte de cómo quedó el anterior.
          for (const i of indices) await cambiarEnElAnalisis(m.id, i, deshacer);
        } finally {
          await recargar();
        }
        return [];
      }}
      onDatos={recargar}
      rehacer={{ boton: 'Analizar de nuevo', gasto: gastoDeAnalisis([p.materia]), onPress: onReanalizar }}
    />
  );
  if (!ancha)
    return (
      <>
        <AbrirCharla dialogo={dialogo} onPress={() => setAbierta(true)} />
        <HojaDeCharla titulo="Volver al análisis" abierta={abierta} onCerrar={() => setAbierta(false)}>
          {charla}
        </HojaDeCharla>
      </>
    );
  return <Caja titulo="¿Algo no te cierra? Hablá con la IA">{charla}</Caja>;
}
