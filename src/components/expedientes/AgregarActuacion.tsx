// «Agregar una actuación» en la ficha del expediente: pegar el proveído, subir
// el PDF o cargarla a mano. Nada se guarda sin que el abogado lo confirme.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { CargaManual, SubirDocumento, type NuevoMovimiento } from '@/components/Movimientos';
import { PegarEnLaFicha } from '@/components/PegarProveido';
import { color, radio } from '@/components/tema';
import type { ArchivoAdjunto } from '@/lib/datos';
import type { Expediente } from '@/lib/tipos';

import { Hoja } from './Dialogos';

export type FormaDeCarga = 'pegar' | 'pdf' | 'mano';
const FORMAS: { id: FormaDeCarga; titulo: string }[] = [
  { id: 'pegar', titulo: 'Pegar proveído' },
  { id: 'pdf', titulo: 'Subir PDF' },
  { id: 'mano', titulo: 'Carga manual' },
];

export function AgregarActuacion({
  expediente,
  inicial,
  onGuardar,
  onRecargar,
  onCerrar,
}: {
  expediente: Expediente;
  inicial: FormaDeCarga;
  onGuardar: (m: NuevoMovimiento, archivo: ArchivoAdjunto | null) => Promise<void>;
  onRecargar: () => Promise<unknown>;
  onCerrar: () => void;
}) {
  const [forma, setForma] = useState(inicial);
  const judicial = expediente.tipo === 'judicial';
  return (
    <Hoja titulo="Agregar una actuación" ancho={600} encima onCerrar={onCerrar}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', padding: 4, gap: 4, borderRadius: radio.chico, backgroundColor: color.neutroSuave }}>
        {FORMAS.map((f) => {
          const activa = f.id === forma;
          return (
            <Pressable
              key={f.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              aria-selected={activa}
              onPress={() => setForma(f.id)}
              style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderRadius: 6, backgroundColor: activa ? color.superficie : 'transparent' }}>
              <Text style={{ fontSize: 14, lineHeight: 18, textAlign: 'center', fontWeight: activa ? '700' : '500', color: activa ? color.primario : color.textoSuave }}>{f.titulo}</Text>
            </Pressable>
          );
        })}
      </View>
      {/* Quedan montadas: al cambiar de pestaña no se pierde lo escrito ni una lectura ya pagada. */}
      <Panel visible={forma === 'pegar'}>
        <PegarEnLaFicha expediente={expediente} onGuardado={onRecargar} onCerrar={onCerrar} />
      </Panel>
      <Panel visible={forma === 'pdf'}>
        <SubirDocumento
          numero={expediente.numero}
          judicial={judicial}
          onGuardar={async (m, archivo) => {
            await onGuardar(m, archivo);
            onCerrar();
          }}
        />
      </Panel>
      <Panel visible={forma === 'mano'}>
        <CargaManual judicial={judicial} onGuardar={onGuardar} onCerrar={onCerrar} />
      </Panel>
    </Hoja>
  );
}

function Panel({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  return <View style={{ gap: 14, display: visible ? 'flex' : 'none' }}>{children}</View>;
}
