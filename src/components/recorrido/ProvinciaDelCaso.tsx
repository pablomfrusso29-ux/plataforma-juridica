// En qué provincia tramita el caso: con sus normas, sus tribunales y sus plazos
// lo analiza la IA. Ya viene puesta; se cambia solo si el caso es de otro lado.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { SelectorJurisdiccion } from '@/components/SelectorJurisdiccion';
import { color } from '@/components/tema';
import { Boton, TextoSuave } from '@/components/ui';
import { NOMBRE_JURISDICCION, type Jurisdiccion } from '@/lib/portales/portales';
import type { Consulta } from '@/lib/tipos';

export function ProvinciaDelCaso({
  consulta,
  delExpediente,
  onCambio,
}: {
  consulta: Consulta;
  /** Si el caso ya tiene expediente, manda la suya. */
  delExpediente: Jurisdiccion | null;
  onCambio: (j: Jurisdiccion) => Promise<unknown>;
}) {
  const [abierto, setAbierto] = useState(false);
  const valor = delExpediente ?? consulta.jurisdiccion;
  // La base todavía no tiene la migración.
  if (!consulta.jurisdiccion || !valor) return null;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>
          Provincia del caso: <Text style={{ fontWeight: '700' }}>{NOMBRE_JURISDICCION[valor]}</Text>
        </Text>
        {delExpediente ? <TextoSuave chico>Es la del expediente.</TextoSuave> : <Boton titulo={abierto ? 'Cerrar' : 'Cambiar'} variante="suave" chico onPress={() => setAbierto(!abierto)} />}
      </View>
      {abierto && !delExpediente ? (
        <SelectorJurisdiccion
          etiqueta="¿Dónde tramita?"
          valor={valor}
          onCambio={async (j) => {
            await onCambio(j);
            setAbierto(false);
          }}
        />
      ) : null}
      {valor === 'otra' ? <TextoSuave chico>Las leyes de esa provincia todavía no están cargadas: el análisis usa solo el derecho nacional.</TextoSuave> : null}
      {abierto && consulta.analizado_at ? <TextoSuave chico>El análisis hecho usó la provincia que figura ahora. Si la cambiás, volvé a pedirlo.</TextoSuave> : null}
    </View>
  );
}
