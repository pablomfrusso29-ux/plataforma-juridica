// Botones para filtrar las fuentes del tablero: arriba el tipo y abajo, más
// chicos, la posición y lo que falta cotejar.
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';

import { pasaElFiltro, tiposConFuentes, type FiltroFuentes, type TipoFuente } from '@/lib/filtroFuentes';
import type { FuenteProblema, PosicionFuente } from '@/lib/tipos';

import { color, radio, toque } from './tema';
import { useEscritorio } from './ui';

const POSICIONES: { id: PosicionFuente; titulo: string }[] = [
  { id: 'a_favor', titulo: 'A favor' },
  { id: 'en_contra', titulo: 'En contra' },
  { id: 'neutra', titulo: 'Neutras' },
];

export function BotonesFiltroFuentes({
  visibles,
  filtro,
  onCambio,
  margen,
}: {
  visibles: FuenteProblema[];
  filtro: FiltroFuentes;
  onCambio: (f: FiltroFuentes) => void;
  margen: number;
}) {
  const escritorio = useEscritorio();
  const tira = useRef<ScrollViewInstance>(null);
  const lugares = useRef(new Map<TipoFuente | null, number>());
  // En el celular, el tipo elegido queda siempre a la vista.
  const mostrar = useCallback((tipo: TipoFuente | null) => {
    const x = lugares.current.get(tipo);
    if (x !== undefined) tira.current?.scrollTo({ x: Math.max(0, x - 40), animated: true });
  }, []);
  useEffect(() => {
    mostrar(filtro.tipo);
  }, [mostrar, filtro.tipo]);

  const tipos = tiposConFuentes(visibles);
  const seCoteja = visibles.some((f) => f.cotejada_el !== undefined);
  const delTipo = visibles.filter((f) => pasaElFiltro(f, { tipo: filtro.tipo, posicion: null, sinCotejar: false }));
  const cuenta = (extra: Partial<FiltroFuentes>) =>
    delTipo.filter((f) => pasaElFiltro(f, { tipo: null, posicion: null, sinCotejar: false, ...extra })).length;

  const deTipo = [{ id: null, titulo: 'Todas', cuenta: visibles.length }, ...tipos];
  const pastilla = (t: (typeof deTipo)[number]) => (
    <Pastilla titulo={t.titulo} cuenta={t.cuenta} activa={filtro.tipo === t.id} onPress={() => onCambio({ ...filtro, tipo: t.id })} />
  );

  return (
    <View style={{ gap: 4, paddingTop: 4 }}>
      {tipos.length > 1 ? (
        escritorio ? (
          <Fila margen={margen}>
            {deTipo.map((t) => (
              <View key={t.titulo}>{pastilla(t)}</View>
            ))}
          </Fila>
        ) : (
          <ScrollView
            ref={tira}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ gap: 8, paddingHorizontal: margen }}>
            {deTipo.map((t) => (
              <View
                key={t.titulo}
                onLayout={(e) => {
                  lugares.current.set(t.id, e.nativeEvent.layout.x);
                }}>
                {pastilla(t)}
              </View>
            ))}
          </ScrollView>
        )
      ) : null}
      <Fila margen={margen}>
        {POSICIONES.map((x) => {
          const n = cuenta({ posicion: x.id });
          const activa = filtro.posicion === x.id;
          return n > 0 || activa ? (
            <Pastilla
              key={x.id}
              chica
              titulo={x.titulo}
              cuenta={n}
              activa={activa}
              onPress={() => onCambio({ ...filtro, posicion: activa ? null : x.id })}
            />
          ) : null;
        })}
        {seCoteja && (filtro.sinCotejar || cuenta({ sinCotejar: true }) > 0) ? (
          <Pastilla
            chica
            titulo="Sin cotejar"
            cuenta={cuenta({ sinCotejar: true })}
            activa={filtro.sinCotejar}
            onPress={() => onCambio({ ...filtro, sinCotejar: !filtro.sinCotejar })}
          />
        ) : null}
      </Fila>
    </View>
  );
}

function Fila({ margen, children }: { margen: number; children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, paddingHorizontal: margen }}>{children}</View>;
}

/** El área que se toca es más alta que la pastilla, para que sea cómoda con el dedo. */
function Pastilla({
  titulo,
  cuenta,
  activa,
  chica,
  onPress,
}: {
  titulo: string;
  cuenta: number;
  activa: boolean;
  chica?: boolean;
  onPress: () => void;
}) {
  const tinta = activa ? (chica ? color.primario : color.superficie) : color.texto;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titulo}, ${cuenta}`}
      accessibilityState={{ selected: activa }}
      aria-pressed={activa}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: toque, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          minHeight: chica ? 30 : 36,
          paddingHorizontal: chica ? 10 : 12,
          borderWidth: 1,
          borderRadius: radio.chico,
          borderColor: activa ? color.primario : chica ? color.linea : color.borde,
          backgroundColor: activa ? (chica ? color.primarioSuave : color.primario) : color.superficie,
        }}>
        <Text style={{ fontSize: chica ? 14 : 15, fontWeight: '600', color: tinta }}>{titulo}</Text>
        <Text style={{ fontSize: 14, color: activa ? tinta : color.textoSuave }}>{cuenta}</Text>
      </View>
    </Pressable>
  );
}
