// Piezas del recorrido del caso: tarjetas, renglones con semáforo y la barra de
// los cinco pasos. En el celular la barra muestra solo los números.
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { color, radio } from '@/components/tema';
import { useEscritorio } from '@/components/ui';
import { pasoHecho, PASOS_RECORRIDO, sePuedeAbrir, type PasoRecorrido, type SituacionRecorrido } from '@/lib/recorrido';

export const semaforo = {
  verde: { fondo: '#ECFDF5', borde: '#A7F3D0', texto: '#065F46' },
  amarillo: { fondo: '#FFFBEB', borde: '#FDE68A', texto: '#92400E' },
} as const;

export function Caja({ titulo, detalle, children, tono }: { titulo?: string; detalle?: string; children?: ReactNode; tono?: 'elegido' | 'amarillo' }) {
  const amarillo = tono === 'amarillo';
  return (
    <View
      style={{
        gap: 12,
        padding: 18,
        borderRadius: 12,
        borderWidth: tono === 'elegido' ? 2 : 1,
        borderColor: tono === 'elegido' ? color.primario : amarillo ? semaforo.amarillo.borde : color.borde,
        backgroundColor: amarillo ? semaforo.amarillo.fondo : color.superficie,
      }}>
      {titulo ? (
        <View style={{ gap: 2 }}>
          <Text accessibilityRole="header" style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: amarillo ? semaforo.amarillo.texto : color.texto }}>
            {titulo}
          </Text>
          {detalle ? <Text style={{ fontSize: 15, lineHeight: 21, color: color.textoSuave }}>{detalle}</Text> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Parrafo({ children, tinta = color.texto }: { children: ReactNode; tinta?: string }) {
  return (
    <Text selectable style={{ fontSize: 16, lineHeight: 24, color: tinta }}>
      {children}
    </Text>
  );
}

export function Negrita({ children }: { children: ReactNode }) {
  return <Text style={{ fontWeight: '700' }}>{children}</Text>;
}

/** Un renglón en verde o amarillo, para lo que se tiene y lo que falta. */
export function Renglon({ texto, estado, tono }: { texto: string; estado?: string; tono: keyof typeof semaforo }) {
  const c = semaforo[tono];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: radio.chico,
        borderWidth: 1,
        borderColor: c.borde,
        backgroundColor: c.fondo,
      }}>
      <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, fontWeight: estado ? '400' : '600', color: c.texto }}>{texto}</Text>
      {estado ? <Text style={{ fontSize: 14, fontWeight: '700', color: c.texto }}>{estado}</Text> : null}
    </View>
  );
}

export function Barra({ paso, situacion, onIr }: { paso: PasoRecorrido; situacion: SituacionRecorrido; onIr: (n: PasoRecorrido) => void }) {
  const ancha = useEscritorio();
  return (
    <View accessibilityRole="tablist" accessibilityLabel="Pasos del caso" style={{ flexDirection: 'row', gap: ancha ? 10 : 6 }}>
      {PASOS_RECORRIDO.map(({ n, titulo, bajada }) => {
        const actual = n === paso;
        const abierto = sePuedeAbrir(n, situacion);
        const hecho = pasoHecho(n, situacion);
        const verde = hecho && !actual;
        const redondel = actual ? color.primario : hecho ? '#047857' : color.neutroSuave;
        return (
          <Pressable
            key={n}
            accessibilityRole="tab"
            accessibilityState={{ selected: actual, disabled: !abierto }}
            aria-selected={actual}
            accessibilityLabel={`Paso ${n}, ${titulo}${hecho ? ', hecho' : ''}`}
            disabled={!abierto}
            onPress={() => onIr(n)}
            style={({ pressed }) => ({
              flex: 1,
              minWidth: 0,
              minHeight: ancha ? 56 : 46,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: ancha ? 'flex-start' : 'center',
              gap: 10,
              paddingHorizontal: ancha ? 12 : 0,
              paddingVertical: 6,
              borderRadius: radio.medio,
              borderWidth: 2,
              borderColor: actual ? color.primario : verde ? semaforo.verde.borde : color.borde,
              backgroundColor: actual ? color.primarioSuave : verde ? semaforo.verde.fondo : color.superficie,
              opacity: pressed ? 0.8 : 1,
            })}>
            <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: redondel }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: actual || hecho ? '#FFFFFF' : color.textoSuave }}>{verde ? '✓' : n}</Text>
            </View>
            {ancha ? (
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontSize: 16, lineHeight: 21, fontWeight: '700', color: actual ? color.primario : verde ? semaforo.verde.texto : color.textoSuave }}>
                  {titulo}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: 14, lineHeight: 19, color: actual ? color.primario : verde ? semaforo.verde.texto : color.textoSuave }}>
                  {bajada}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function TituloDelPaso({ paso, titulo, ayuda }: { paso: PasoRecorrido; titulo?: string; ayuda?: string }) {
  const ancha = useEscritorio();
  const x = PASOS_RECORRIDO[paso - 1];
  return (
    <View style={{ gap: 4, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: color.borde }}>
      <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.primario }}>
        Paso {paso} de 5 · {x.titulo}
      </Text>
      <Text accessibilityRole="header" style={{ fontSize: ancha ? 28 : 24, lineHeight: ancha ? 35 : 30, fontWeight: '700', color: color.texto }}>
        {titulo ?? x.pregunta}
      </Text>
      <Text style={{ maxWidth: 760, fontSize: 16, lineHeight: 23, color: color.textoSuave }}>{ayuda ?? x.ayuda}</Text>
    </View>
  );
}
