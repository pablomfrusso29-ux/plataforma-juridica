import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { anchoMaximo, color, fuenteTitulo, radio, toque } from './tema';

/** Color de las acciones. Una pantalla puede cambiarlo para todo lo que tiene adentro. */
export type Acento = { boton: string; enlace: string; suave: string };
const ContextoAcento = createContext<Acento>({ boton: color.tinta, enlace: color.primario, suave: color.primarioSuave });
export const ConAcento = ContextoAcento.Provider;

export function Pantalla({
  children,
  scroll = true,
  arriba = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  /** Deja lugar para la barra de estado (cuando la pantalla no tiene encabezado). */
  arriba?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const contenido = (
    <View style={[estilos.contenido, { paddingTop: arriba ? insets.top + 20 : 16 }]}>{children}</View>
  );
  if (!scroll) return <View style={estilos.pantalla}>{contenido}</View>;
  return (
    <ScrollView
      style={estilos.pantalla}
      contentContainerStyle={{ paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled">
      {contenido}
    </ScrollView>
  );
}

/**
 * Pantalla con una franja fija: `antes` se va con el desplazamiento, `fijo`
 * (por ejemplo, unas pestañas) queda pegado arriba y `children` pasa por debajo.
 */
export function PantallaConFijo({
  antes,
  fijo,
  children,
  arriba = true,
}: {
  antes: ReactNode;
  fijo: ReactNode;
  children: ReactNode;
  arriba?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={estilos.pantalla}
      contentContainerStyle={{ paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      stickyHeaderIndices={[1]}>
      <View style={[estilos.contenido, { paddingTop: arriba ? insets.top + 20 : 16, paddingBottom: 12 }]}>{antes}</View>
      <View style={{ backgroundColor: color.fondo, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: color.borde }}>
        <View style={[estilos.contenido, { gap: 0 }]}>{fijo}</View>
      </View>
      <View style={[estilos.contenido, { paddingTop: 12 }]}>{children}</View>
    </ScrollView>
  );
}

export function Titulo({ children }: { children: ReactNode }) {
  return <Text style={estilos.titulo}>{children}</Text>;
}

export function Subtitulo({ children }: { children: ReactNode }) {
  return <Text style={estilos.subtitulo}>{children}</Text>;
}

export function Rotulo({ children }: { children: ReactNode }) {
  return <Text style={estilos.rotulo}>{children}</Text>;
}

export function TextoSuave({ children, chico }: { children: ReactNode; chico?: boolean }) {
  return <Text style={[estilos.suave, chico && { fontSize: 13 }]}>{children}</Text>;
}

export function Tarjeta({
  children,
  onPress,
  urgente,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  urgente?: boolean;
  style?: ViewStyle;
}) {
  const estilo = [estilos.tarjeta, urgente && estilos.tarjetaUrgente, style];
  if (!onPress) return <View style={estilo}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [estilo, pressed && { backgroundColor: urgente ? '#FFE4D2' : color.neutroSuave }]}>
      {children}
    </Pressable>
  );
}

type Variante = 'primario' | 'secundario' | 'peligro' | 'texto';

export function Boton({
  titulo,
  onPress,
  variante = 'primario',
  cargando,
  deshabilitado,
  chico,
}: {
  titulo: string;
  onPress: () => void;
  variante?: Variante;
  cargando?: boolean;
  deshabilitado?: boolean;
  chico?: boolean;
}) {
  const acento = useContext(ContextoAcento);
  const inactivo = deshabilitado || cargando;
  const fondo: Record<Variante, ViewStyle> = {
    primario: { backgroundColor: acento.boton, borderColor: acento.boton },
    secundario: { backgroundColor: color.superficie, borderColor: color.bordeFuerte },
    peligro: { backgroundColor: color.superficie, borderColor: color.urgenteFuerte },
    texto: { backgroundColor: 'transparent', borderColor: 'transparent' },
  };
  const colorTexto: Record<Variante, string> = {
    primario: '#FFFFFF',
    secundario: color.texto,
    peligro: color.urgente,
    texto: acento.enlace,
  };
  return (
    <Pressable
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactivo, busy: !!cargando }}
      style={({ pressed }) => [
        estilos.boton,
        chico && estilos.botonChico,
        fondo[variante],
        (pressed || inactivo) && { opacity: 0.6 },
      ]}>
      {cargando ? (
        <ActivityIndicator color={colorTexto[variante]} />
      ) : (
        <Text style={[estilos.botonTexto, chico && { fontSize: 15 }, { color: colorTexto[variante] }]}>
          {titulo}
        </Text>
      )}
    </Pressable>
  );
}

export function Campo({
  etiqueta,
  ayuda,
  ...props
}: TextInputProps & { etiqueta: string; ayuda?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <TextInput
        placeholderTextColor="#8A8A8A"
        {...props}
        style={[estilos.campo, props.multiline && { minHeight: 80, textAlignVertical: 'top' }, props.style]}
      />
      {ayuda ? <TextoSuave chico>{ayuda}</TextoSuave> : null}
    </View>
  );
}

export function Selector<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambio,
  permitirVacio,
}: {
  etiqueta?: string;
  opciones: { valor: T; etiqueta: string }[];
  valor: T | null;
  onCambio: (v: T | null) => void;
  permitirVacio?: boolean;
}) {
  return (
    <View style={{ gap: 6 }}>
      {etiqueta ? <Text style={estilos.etiqueta}>{etiqueta}</Text> : null}
      <View style={estilos.fila}>
        {opciones.map((o) => {
          const activo = o.valor === valor;
          return (
            <Pressable
              key={o.valor}
              accessibilityRole="radio"
              accessibilityState={{ selected: activo }}
              onPress={() => onCambio(activo && permitirVacio ? null : o.valor)}
              style={[estilos.opcion, activo && estilos.opcionActiva]}>
              <Text style={[estilos.opcionTexto, activo && { color: color.primario, fontWeight: '600' }]}>
                {o.etiqueta}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Control segmentado: una sola fila de opciones del mismo ancho, con un número
 * debajo de cada una (por ejemplo, cuántos resultados hay en cada pestaña).
 */
export function ControlSegmentado<T extends string>({
  opciones,
  valor,
  onCambio,
}: {
  opciones: { valor: T; etiqueta: string; cantidad?: string }[];
  valor: T;
  onCambio: (v: T) => void;
}) {
  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, padding: 2, gap: 2, backgroundColor: color.fondo }}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="tab"
            accessibilityState={{ selected: activo }}
            accessibilityLabel={o.cantidad ? `${o.etiqueta}, ${o.cantidad}` : o.etiqueta}
            onPress={() => onCambio(o.valor)}
            style={({ pressed }) => [
              {
                flex: 1,
                minHeight: toque,
                borderRadius: radio.chico,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 0,
                paddingVertical: 4,
              },
              activo && { backgroundColor: color.primarioSuave },
              pressed && { opacity: 0.6 },
            ]}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ fontSize: 13, color: activo ? color.primario : color.texto, fontWeight: activo ? '700' : '500' }}>
              {o.etiqueta}
            </Text>
            {o.cantidad !== undefined ? (
              <Text style={{ fontSize: 12, color: activo ? color.primario : color.textoSuave }}>{o.cantidad}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Etiqueta({
  texto,
  tono = 'neutro',
}: {
  texto: string;
  tono?: 'neutro' | 'primario' | 'urgente' | 'ok';
}) {
  const acento = useContext(ContextoAcento);
  const t = {
    neutro: { bg: color.neutroSuave, fg: color.neutroTexto },
    primario: { bg: acento.suave, fg: acento.enlace },
    // Lo urgente va en bloque de color lleno para que salte a la vista.
    urgente: { bg: color.urgenteFuerte, fg: '#FFFFFF' },
    ok: { bg: color.okSuave, fg: color.ok },
  }[tono];
  return (
    <View style={[estilos.chip, { backgroundColor: t.bg }]}>
      <Text style={[estilos.chipTexto, { color: t.fg }]}>{texto}</Text>
    </View>
  );
}

export function Aviso({ texto, tono = 'urgente' }: { texto: string; tono?: 'urgente' | 'primario' }) {
  const urgente = tono === 'urgente';
  return (
    <View
      style={[
        estilos.aviso,
        urgente
          ? { backgroundColor: color.urgenteSuave, borderColor: color.urgenteBorde }
          : { backgroundColor: color.primarioSuave, borderColor: '#E3C3C9' },
      ]}>
      <Text style={{ color: urgente ? color.urgente : color.primario, fontSize: 14 }}>{texto}</Text>
    </View>
  );
}

export function Cargando() {
  return (
    <View style={{ padding: 40, alignItems: 'center' }}>
      <ActivityIndicator color={color.primario} />
    </View>
  );
}

/** Botón de borrar que pide un segundo toque para confirmar (funciona igual en web y celular). */
export function BotonBorrar({ onConfirmar, titulo = 'Borrar' }: { onConfirmar: () => Promise<void> | void; titulo?: string }) {
  const [confirmando, setConfirmando] = useState(false);
  const [cargando, setCargando] = useState(false);
  if (!confirmando) {
    return <Boton titulo={titulo} variante="texto" chico onPress={() => setConfirmando(true)} />;
  }
  return (
    <View style={estilos.fila}>
      <Boton
        titulo="Confirmar"
        variante="peligro"
        chico
        cargando={cargando}
        onPress={async () => {
          setCargando(true);
          try {
            await onConfirmar();
          } finally {
            setCargando(false);
            setConfirmando(false);
          }
        }}
      />
      <Boton titulo="Cancelar" variante="texto" chico onPress={() => setConfirmando(false)} />
    </View>
  );
}

export const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: {
    width: '100%',
    maxWidth: anchoMaximo,
    alignSelf: 'center',
    paddingHorizontal: 20,
    gap: 12,
  },
  titulo: { fontFamily: fuenteTitulo, fontSize: 34, lineHeight: 38, color: color.texto },
  subtitulo: { fontFamily: fuenteTitulo, fontSize: 21, lineHeight: 26, color: color.texto },
  rotulo: { fontSize: 14, fontWeight: '600', color: color.textoSuave, marginTop: 10 },
  suave: { fontSize: 14, color: color.textoSuave },
  // Sin cajas: cada bloque se separa con una línea fina, como en un escrito.
  tarjeta: {
    backgroundColor: color.superficie,
    borderTopWidth: 1,
    borderColor: color.borde,
    paddingVertical: 14,
    paddingHorizontal: 4,
    gap: 4,
  },
  // Lo urgente sí va en caja, con fondo y borde naranja.
  tarjetaUrgente: {
    backgroundColor: color.urgenteSuave,
    borderWidth: 1.5,
    borderTopWidth: 1.5,
    borderColor: color.urgenteFuerte,
    borderRadius: radio.medio,
    paddingHorizontal: 14,
  },
  boton: {
    minHeight: toque,
    borderRadius: radio.chico,
    borderWidth: 1,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonChico: { minHeight: 44, paddingHorizontal: 12 },
  botonTexto: { fontSize: 16, fontWeight: '600' },
  etiqueta: { fontSize: 14, fontWeight: '600', color: color.texto },
  campo: {
    minHeight: toque,
    borderWidth: 1,
    borderColor: color.bordeFuerte,
    borderRadius: radio.chico,
    backgroundColor: color.superficie,
    paddingHorizontal: 12,
    paddingVertical: 12,
    // 16 evita que el iPhone haga zoom al tocar el campo en la web.
    fontSize: 16,
    color: color.texto,
  },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  opcion: {
    // Los textos largos se parten en varias líneas en vez de salirse de la pantalla.
    maxWidth: '100%',
    borderWidth: 1,
    borderColor: color.bordeFuerte,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: color.superficie,
  },
  opcionActiva: { borderColor: color.primario, backgroundColor: color.primarioSuave },
  opcionTexto: { fontSize: 15, color: color.texto, flexShrink: 1 },
  chip: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  chipTexto: { fontSize: 13, fontWeight: '600' },
  aviso: { borderWidth: 1, borderRadius: radio.chico, padding: 12 },
});
