// Piezas del recorrido del caso: tarjetas, renglones con semáforo y la barra de
// los cinco pasos. En el celular la barra se desliza y el paso actual queda siempre a la vista.
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';

import { Icono } from '@/components/Icono';
import { color, radio, rotuloChico, sombra } from '@/components/tema';
import { useEscritorio } from '@/components/ui';
import { pasoHecho, PASOS_RECORRIDO, sePuedeAbrir, type PasoRecorrido, type SituacionRecorrido } from '@/lib/recorrido';

export const semaforo = {
  verde: { fondo: '#ECFDF5', borde: '#A7F3D0', texto: '#065F46' },
  amarillo: { fondo: '#FFFBEB', borde: '#FDE68A', texto: '#92400E' },
} as const;

export function Caja({ titulo, rotulo, detalle, children, tono }: { titulo?: string; /** Título chico en mayúsculas, para el costado. */ rotulo?: string; detalle?: string; children?: ReactNode; tono?: 'elegido' | 'amarillo' }) {
  const amarillo = tono === 'amarillo';
  return (
    <View
      style={{
        gap: 12,
        padding: 18,
        borderRadius: radio.medio,
        borderWidth: tono === 'elegido' ? 2 : 1,
        borderColor: tono === 'elegido' ? color.primario : amarillo ? semaforo.amarillo.borde : color.borde,
        backgroundColor: amarillo ? semaforo.amarillo.fondo : color.superficie,
        ...sombra,
      }}>
      {rotulo ? (
        <Text accessibilityRole="header" style={rotuloChico}>
          {rotulo}
        </Text>
      ) : null}
      {titulo ? (
        <View style={{ gap: 2 }}>
          <Text accessibilityRole="header" style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: amarillo ? semaforo.amarillo.texto : color.texto }}>
            {titulo}
          </Text>
          {detalle ? <Text style={{ fontSize: 14, lineHeight: 20, color: color.textoSuave }}>{detalle}</Text> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Parrafo({ children, tinta = color.texto }: { children: ReactNode; tinta?: string }) {
  return (
    <Text selectable style={{ fontSize: 15, lineHeight: 23, color: tinta }}>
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
      <Icono nombre={tono === 'verde' ? 'bien' : 'alerta'} tam={17} tinta={tono === 'verde' ? color.okFuerte : color.urgenteFuerte} />
      <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, fontWeight: estado ? '400' : '600', color: c.texto }}>{texto}</Text>
      {estado ? <Text style={{ fontSize: 13, fontWeight: '700', color: c.texto }}>{estado}</Text> : null}
    </View>
  );
}

export function Barra({ paso, situacion, onIr }: { paso: PasoRecorrido; situacion: SituacionRecorrido; onIr: (n: PasoRecorrido) => void }) {
  const ancha = useEscritorio();
  const tira = useRef<ScrollViewInstance>(null);
  const lugares = useRef(new Map<PasoRecorrido, number>());
  const mostrar = useCallback((n: PasoRecorrido) => {
    const x = lugares.current.get(n);
    if (x !== undefined) tira.current?.scrollTo({ x: Math.max(0, x - 48), animated: true });
  }, []);
  useEffect(() => {
    mostrar(paso);
  }, [mostrar, paso]);

  const pasos = PASOS_RECORRIDO.map(({ n, titulo, bajada }) => {
    const actual = n === paso;
    const abierto = sePuedeAbrir(n, situacion);
    const hecho = pasoHecho(n, situacion);
    const verde = hecho && !actual;
    const tinta = actual ? color.primario : verde ? semaforo.verde.texto : color.textoSuave;
    return (
      <Pressable
        key={n}
        accessibilityRole="tab"
        accessibilityState={{ selected: actual, disabled: !abierto }}
        aria-selected={actual}
        accessibilityLabel={`Paso ${n}, ${titulo}${hecho ? ', hecho' : ''}`}
        disabled={!abierto}
        onPress={() => onIr(n)}
        onLayout={(e) => {
          lugares.current.set(n, e.nativeEvent.layout.x);
          if (n === paso) mostrar(n);
        }}
        style={({ pressed }) => ({
          ...(ancha && { flex: 1, minWidth: 0 }),
          minHeight: ancha ? 54 : 46,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          // El borde del activo es más grueso: el relleno lo compensa para que nada se mueva.
          paddingHorizontal: actual ? 11 : 12,
          paddingVertical: actual ? 5 : 6,
          borderRadius: radio.chico,
          borderWidth: actual ? 2 : 1,
          borderColor: actual ? '#1E40AF' : verde ? '#6EE7B7' : color.borde,
          backgroundColor: actual ? color.primarioSuave : verde ? semaforo.verde.fondo : color.superficie,
          opacity: pressed ? 0.8 : 1,
        })}>
        <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: actual ? color.primario : hecho ? '#047857' : color.borde }}>
          {verde ? <Icono nombre="hecho" tam={15} tinta="#FFFFFF" /> : <Text style={{ fontSize: 12, fontWeight: '700', color: actual ? '#FFFFFF' : color.neutroTexto }}>{n}</Text>}
        </View>
        <View style={ancha ? { flex: 1, minWidth: 0 } : undefined}>
          <Text numberOfLines={1} style={{ fontSize: 14, lineHeight: 19, fontWeight: '700', color: tinta }}>
            {titulo}
          </Text>
          {ancha ? (
            <Text numberOfLines={1} style={{ fontSize: 13, lineHeight: 17, color: tinta }}>
              {bajada}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  });
  if (ancha) {
    return (
      <View accessibilityRole="tablist" accessibilityLabel="Pasos del caso" style={{ flexDirection: 'row', gap: 8 }}>
        {pasos}
      </View>
    );
  }
  return (
    <ScrollView
      ref={tira}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel="Pasos del caso"
      style={{ marginHorizontal: -16, flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
      {pasos}
    </ScrollView>
  );
}

export function TituloDelPaso({ paso, titulo, ayuda }: { paso: PasoRecorrido; titulo?: string; ayuda?: string }) {
  const ancha = useEscritorio();
  const x = PASOS_RECORRIDO[paso - 1];
  return (
    <View style={{ gap: 4, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: color.borde }}>
      <Text style={[rotuloChico, { color: color.primario }]}>
        Paso {paso} de 5 · {x.titulo}
      </Text>
      <Text accessibilityRole="header" style={{ fontSize: ancha ? 22 : 20, lineHeight: ancha ? 29 : 27, fontWeight: '700', color: color.texto }}>
        {titulo ?? x.pregunta}
      </Text>
      <Text style={{ maxWidth: 760, fontSize: 14, lineHeight: 20, color: color.textoSuave }}>{ayuda ?? x.ayuda}</Text>
    </View>
  );
}
