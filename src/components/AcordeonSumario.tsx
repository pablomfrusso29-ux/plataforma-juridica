import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Sumario } from '@/lib/biblioteca';

import { ChipVoz } from './SelectorVoces';
import { color, toque } from './tema';
import { estilos } from './ui';

/** Un sumario plegable: «Sumario 1 de N», supuesto, regla resultante, fundamento y voces. */
export function AcordeonSumario({
  sumario,
  indice,
  total,
  abiertoAlInicio,
  onVoz,
}: {
  sumario: Sumario;
  indice: number;
  total: number;
  abiertoAlInicio?: boolean;
  onVoz: (voz: string) => void;
}) {
  const [abierto, setAbierto] = useState(!!abiertoAlInicio);
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: color.borde }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: abierto }}
        onPress={() => setAbierto(!abierto)}
        style={({ pressed }) => [
          { minHeight: toque, flexDirection: 'row', alignItems: 'center', gap: 8 },
          pressed && { opacity: 0.6 },
        ]}>
        <Text style={{ fontSize: 13, color: color.primario, width: 14 }}>{abierto ? '▼' : '▶'}</Text>
        <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
          Sumario {indice} de {total}
        </Text>
      </Pressable>
      {abierto ? (
        <View style={{ gap: 10, paddingBottom: 14, paddingLeft: 22 }}>
          <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
            <Text style={{ fontWeight: '700' }}>Supuesto: </Text>
            {sumario.supuesto}
          </Text>
          <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
            <Text style={{ fontWeight: '700' }}>Regla resultante: </Text>
            {sumario.regla}
          </Text>
          {sumario.fundamento ? (
            <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.textoSuave }}>
              <Text style={{ fontWeight: '700' }}>Fundamento: </Text>
              {sumario.fundamento}
            </Text>
          ) : null}
          {sumario.voces.length > 0 ? (
            <View style={estilos.fila}>
              {sumario.voces.map((v) => (
                <ChipVoz key={v} voz={v} onPress={() => onVoz(v)} />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
