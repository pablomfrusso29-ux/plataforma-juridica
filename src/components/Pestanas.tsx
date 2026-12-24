import { useCallback, useEffect, useRef } from 'react';
import { Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';

import { color, toque } from './tema';
import { useEscritorio } from './ui';

/** Pestañas debajo del título. En el celular se deslizan y la elegida queda siempre a la vista. */
export function Pestanas<T extends string>({
  items,
  valor,
  onCambio,
}: {
  items: { id: T; titulo: string; cuenta?: number }[];
  valor: T;
  onCambio: (id: T) => void;
}) {
  const escritorio = useEscritorio();
  const tira = useRef<ScrollViewInstance>(null);
  const lugares = useRef(new Map<T, number>());

  const mostrar = useCallback((id: T) => {
    const x = lugares.current.get(id);
    if (x !== undefined) tira.current?.scrollTo({ x: Math.max(0, x - 40), animated: true });
  }, []);
  useEffect(() => {
    mostrar(valor);
  }, [mostrar, valor]);

  return (
    <View style={{ backgroundColor: color.superficie, borderBottomWidth: 1, borderBottomColor: color.borde }}>
      <ScrollView
        ref={tira}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        contentContainerStyle={{ paddingHorizontal: escritorio ? 12 : 4 }}>
        {items.map((p) => {
          const activa = p.id === valor;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              aria-selected={activa}
              accessibilityLabel={p.cuenta ? `${p.titulo}, ${p.cuenta} pendientes` : p.titulo}
              onPress={() => onCambio(p.id)}
              onLayout={(e) => {
                lugares.current.set(p.id, e.nativeEvent.layout.x);
                if (p.id === valor) mostrar(p.id);
              }}
              style={({ pressed }) => ({
                minHeight: toque,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 12,
                borderBottomWidth: 3,
                borderBottomColor: activa ? color.primario : 'transparent',
                backgroundColor: pressed ? color.primarioSuave : 'transparent',
              })}>
              <Text style={{ fontSize: 15, fontWeight: activa ? '700' : '600', color: activa ? color.primario : color.textoSuave }}>
                {p.titulo}
              </Text>
              {p.cuenta ? <Text style={{ fontSize: 14, color: activa ? color.primario : color.textoSuave }}>{p.cuenta}</Text> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
