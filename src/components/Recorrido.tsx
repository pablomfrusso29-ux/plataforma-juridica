import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Tarjeta } from '@/components/ui';
import { fechaCorta, type ResultadoPlazo } from '@/lib/plazos';

/** El cálculo del plazo, día por día, plegado. */
export function Recorrido({ resultado }: { resultado: ResultadoPlazo }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setAbierto((v) => !v)} style={{ paddingVertical: 6 }}>
        <Text style={{ color: color.primario, fontWeight: '600', fontSize: 14 }}>
          {abierto ? 'Ocultar el cálculo día por día' : 'Ver el cálculo día por día'}
        </Text>
      </Pressable>
      {abierto ? (
        <Tarjeta style={{ gap: 0 }}>
          {resultado.recorrido.map((d) => (
            <View
              key={d.fecha}
              style={{ flexDirection: 'row', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: color.borde }}>
              <Text style={{ width: 110, fontSize: 13, color: color.texto, fontVariant: ['tabular-nums'] }}>{fechaCorta(d.fecha)}</Text>
              <Text
                style={{
                  width: 34,
                  fontSize: 13,
                  fontWeight: '600',
                  color: d.numero === null ? color.textoSuave : d.dudoso ? color.urgente : color.primario,
                }}>
                {d.numero ?? '·'}
              </Text>
              <Text style={{ flex: 1, fontSize: 13, color: color.textoSuave }}>
                {d.motivo ?? 'Hábil'}
                {d.fuente ? ` (${d.fuente.norma})` : ''}
              </Text>
            </View>
          ))}
        </Tarjeta>
      ) : null}
    </>
  );
}
