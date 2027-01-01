import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { BotonSuave } from '@/components/secciones';
import { color, radio, rotuloChico, sombra } from '@/components/tema';
import { TextoSuave } from '@/components/ui';
import { formatoCorto } from '@/lib/fechas';
import { AMBITO_TRIBUNALES_NACIONALES } from '@/lib/gruposNormas';
import { agrupar, ID_CCYC, type Acceso, type Fuente, type GrupoDeLugar } from '@/lib/ordenBiblioteca';

import { miles } from './Filtros';
import { InsigniasDeFuente } from './Insignias';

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
  casosDe,
  accesos,
  onElegir,
}: {
  lista: Fuente[];
  /** Si se está viendo un solo tipo de fuente. */
  unTipo: boolean;
  elegida: string | null;
  /** Las que están en «Mis fuentes», por su enlace: si están cotejadas. */
  guardadas: Map<string, boolean>;
  casosDe: (f: Fuente) => number;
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
      <BotonSuave
        texto={faltan <= TANDA ? `Ver las ${miles(l.fuentes.length)}` : `Ver ${suma} más de ${miles(l.fuentes.length)}`}
        onPress={() => setAbiertos({ ...abiertos, [l.clave]: visibles + suma })}
      />
    );
  };

  return (
    <View>
      {agrupar(lista, accesos).map((g) => (
        <View key={g.id} style={{ paddingBottom: 18 }}>
          <Text accessibilityRole="header" aria-level={2} style={{ fontSize: 17, fontWeight: '700', color: color.texto }}>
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
                    style={[rotuloChico, { paddingBottom: 6 }]}>
                    {l.nombre}
                    {l.fuentes.length ? ` · ${miles(l.fuentes.length)}` : null}
                  </Text>
                ) : null}
                <View style={{ gap: 10 }}>
                  {l.fuentes.slice(0, visibles).map((f) => (
                    <TarjetaDeFuente
                      key={f.id}
                      f={f}
                      activa={f.id === elegida}
                      cotejada={f.url ? guardadas.get(f.url) : undefined}
                      casos={casosDe(f)}
                      onPress={() => onElegir(f)}
                    />
                  ))}
                </View>
                <View style={{ gap: 8, paddingTop: 8 }}>
                  {l.fuentes.length > visibles ? verMas(l, visibles) : null}
                  {accesos
                    .filter((a) => a.seccion === g.id && a.lugar === l.lugar)
                    .map((a) => (
                      <BotonSuave key={a.titulo} texto={`${a.titulo} ›`} onPress={a.onPress} />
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

function TarjetaDeFuente({
  f,
  activa,
  cotejada,
  casos,
  onPress,
}: {
  f: Fuente;
  activa: boolean;
  /** Sin valor si no está en «Mis fuentes». */
  cotejada?: boolean;
  casos: number;
  onPress: () => void;
}) {
  const fecha = f.fecha && formatoCorto(f.fecha);
  const detalle =
    f.id === ID_CCYC
      ? 'Con el comentario de Infojus (ed. 2022), artículo por artículo'
      : [fecha && (f.tipo === 'norma' ? `Sanción: ${fecha}` : fecha), f.ambito === AMBITO_TRIBUNALES_NACIONALES ? 'Rige solo en la justicia nacional y federal' : null]
          .filter(Boolean)
          .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={activa}
      onPress={onPress}
      style={({ pressed }) => [
        {
          padding: 14,
          paddingLeft: 12,
          gap: 8,
          borderWidth: 1,
          borderLeftWidth: 4,
          borderRadius: radio.medio,
          borderColor: activa ? color.primarioBorde : color.borde,
          borderLeftColor: activa ? color.primario : color.borde,
          backgroundColor: activa || pressed ? color.superficieSuave : color.superficie,
        },
        sombra,
      ]}>
      <InsigniasDeFuente f={f} cotejada={cotejada} casos={casos} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={3} style={{ fontSize: 15, lineHeight: 20, fontWeight: '700', color: color.texto }}>
            {f.titulo}
          </Text>
          {detalle ? <TextoSuave chico>{detalle}</TextoSuave> : null}
        </View>
        {cotejada !== undefined ? (
          <View accessibilityRole="image" accessibilityLabel="En Mis fuentes">
            <Icono nombre="guardado" tam={18} tinta={color.primario} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
