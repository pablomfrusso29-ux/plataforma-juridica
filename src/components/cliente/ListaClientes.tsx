// La lista de clientes por urgencia: a quién atender primero.
import { Pressable, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { TextoSuave } from '@/components/ui';
import type { agruparClientes, ClienteConProximo } from '@/lib/clientes';

import { CajaFecha } from './CajaFecha';

export function ListaClientes({
  grupos,
  elegido,
  onElegir,
}: {
  grupos: ReturnType<typeof agruparClientes>;
  /** El que se ve al lado, en escritorio. */
  elegido?: string;
  onElegir: (id: string) => void;
}) {
  return (
    <View>
      {grupos.map((g) => (
        <View key={g.id}>
          <Text
            accessibilityRole="header"
            style={{
              paddingHorizontal: 16,
              paddingTop: 16,
              paddingBottom: 8,
              fontSize: 14,
              lineHeight: 20,
              fontWeight: '700',
              color: g.id === 'vence' ? color.urgente : g.id === 'espera' ? color.primario : color.neutroTexto,
            }}>
            {g.titulo} <Text style={{ fontWeight: '400' }}>{g.filas.length}</Text>
          </Text>
          {g.filas.map((f) => (
            <Renglon key={f.cliente.id} f={f} activo={f.cliente.id === elegido} onPress={() => onElegir(f.cliente.id)} />
          ))}
        </View>
      ))}
    </View>
  );
}

function Renglon({ f, activo, onPress }: { f: ClienteConProximo; activo: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: color.linea,
        backgroundColor: activo || pressed ? color.primarioSuave : color.superficie,
      })}>
      <CajaFecha p={f.proximo} />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.primario }}>{f.cliente.nombre}</Text>
        <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{f.proximo.titulo}</Text>
        {f.detalle ? <TextoSuave>{f.detalle}</TextoSuave> : null}
      </View>
    </Pressable>
  );
}
