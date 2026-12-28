import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { TextoSuave } from '@/components/ui';
import { formatoCorto } from '@/lib/fechas';
import { AMBITO_TRIBUNALES_NACIONALES } from '@/lib/gruposNormas';
import { agrupar, ID_CCYC, type Acceso, type Fuente, type GrupoDeLugar } from '@/lib/ordenBiblioteca';

import { Enlace, miles } from './Filtros';

/** Fuentes a la vista en cada jurisdicción: pocas si se ven todos los tipos, más si se eligió uno. */
const POCAS = 4;
const VARIAS = 12;
const TANDA = 30;

export type AccesoConDestino = Acceso & { titulo: string; onPress: () => void };

/** La lista, por clase de fuente y jurisdicción. */
export function Resultados({
  lista,
  unTipo,
  elegida,
  guardadas,
  accesos,
  onElegir,
}: {
  lista: Fuente[];
  /** Si se está viendo un solo tipo de fuente. */
  unTipo: boolean;
  elegida: string | null;
  /** Enlaces de las que están en «Mis fuentes». */
  guardadas: Set<string>;
  accesos: AccesoConDestino[];
  onElegir: (f: Fuente) => void;
}) {
  /** Cuántas se ven en los subgrupos que se abrieron. */
  const [abiertos, setAbiertos] = useState<Record<string, number>>({});
  const inicial = unTipo ? VARIAS : POCAS;

  const verMas = (l: GrupoDeLugar, visibles: number) => {
    const faltan = l.fuentes.length - visibles;
    const suma = Math.min(TANDA, faltan);
    return (
      <Enlace
        titulo={faltan <= TANDA ? `Ver las ${miles(l.fuentes.length)}` : `Ver ${suma} más de ${miles(l.fuentes.length)}`}
        onPress={() => setAbiertos({ ...abiertos, [l.clave]: visibles + suma })}
      />
    );
  };

  return (
    <View>
      {agrupar(lista, accesos).map((g) => (
        <View key={g.id} style={{ paddingTop: 18 }}>
          <Text accessibilityRole="header" aria-level={2} style={{ fontSize: 17, fontWeight: '700', color: color.texto, paddingHorizontal: 16 }}>
            {g.nombre}
            {g.total ? <Text style={{ fontSize: 13, fontWeight: '400', color: color.textoSuave }}>{`  ${miles(g.total)}`}</Text> : null}
          </Text>
          {g.lugares.map((l) => {
            const visibles = Math.min(l.fuentes.length, abiertos[l.clave] ?? inicial);
            return (
              <View key={l.clave} style={{ paddingTop: 8 }}>
                {l.nombre ? (
                  <Text
                    accessibilityRole="header"
                    aria-level={3}
                    style={{ fontSize: 13, fontWeight: '600', color: color.neutroTexto, paddingHorizontal: 16, paddingBottom: 6 }}>
                    {l.nombre}
                    {l.fuentes.length ? <Text style={{ fontWeight: '400', color: color.textoSuave }}>{` · ${miles(l.fuentes.length)}`}</Text> : null}
                  </Text>
                ) : null}
                {l.fuentes.slice(0, visibles).map((f) => (
                  <Renglon key={f.id} f={f} activa={f.id === elegida} mia={!!f.url && guardadas.has(f.url)} onPress={() => onElegir(f)} />
                ))}
                <View style={{ paddingHorizontal: 8 }}>
                  {l.fuentes.length > visibles ? verMas(l, visibles) : null}
                  {accesos
                    .filter((a) => a.seccion === g.id && a.lugar === l.lugar)
                    .map((a) => (
                      <Enlace key={a.titulo} titulo={`${a.titulo} ›`} onPress={a.onPress} />
                    ))}
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Renglon({ f, activa, mia, onPress }: { f: Fuente; activa: boolean; mia: boolean; onPress: () => void }) {
  const detalle =
    f.id === ID_CCYC
      ? 'Con el comentario de Infojus (ed. 2022), artículo por artículo'
      : [
          f.categoria,
          f.fecha && formatoCorto(f.fecha),
          f.ambito === AMBITO_TRIBUNALES_NACIONALES ? 'Rige solo en la justicia nacional y federal' : null,
        ]
          .filter(Boolean)
          .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={activa}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: 10,
        minHeight: 56,
        paddingHorizontal: 16,
        paddingVertical: 11,
        borderTopWidth: 1,
        borderTopColor: color.linea,
        backgroundColor: activa || pressed ? color.primarioSuave : color.superficie,
      })}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={2} style={{ fontSize: 15, lineHeight: 20, fontWeight: '600', color: activa ? color.primario : color.texto }}>
          {f.titulo}
        </Text>
        <TextoSuave chico>{detalle}</TextoSuave>
      </View>
      {mia ? (
        <View accessibilityRole="image" accessibilityLabel="En Mis fuentes" style={{ paddingTop: 2 }}>
          <SymbolView name={{ ios: 'bookmark.fill', android: 'bookmark', web: 'bookmark' }} tintColor={color.primario} size={20} />
        </View>
      ) : null}
    </Pressable>
  );
}

