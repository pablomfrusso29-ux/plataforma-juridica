import { createContext, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarraSuperior } from './BarraSuperior';
import { Icono, type NombreIcono } from './Icono';
import { anchoCentrado, anchoEscritorio, anchoMaximo, anchoMaximoDoble, color, radio, sombra, toque } from './tema';

/** Si la ventana da para la navegación al costado y dos columnas. */
export function useEscritorio() {
  return useWindowDimensions().width >= anchoEscritorio;
}

type Vista = ComponentRef<typeof View>;
const DeslizarHasta = createContext<(vista: Vista | null) => void>(() => {});

/** Lleva la pantalla hasta una de sus partes y la deja a la vista, con lo que tiene arriba. */
export const useDeslizarHasta = () => useContext(DeslizarHasta);

/**
 * Base de cada pantalla. Con `titulo`, las principales llevan la barra oscura
 * fija arriba; las internas (`arriba={false}`), el título en una franja blanca.
 * El detalle y las acciones van siempre en la franja.
 */
export function Pantalla({
  children,
  arriba = true,
  barra,
  titulo,
  sobre,
  detalle,
  acciones,
  pestanas,
  vista,
  doble,
  centrada,
}: {
  children: ReactNode;
  /** Deja lugar para la barra de estado (cuando la pantalla no tiene encabezado). */
  arriba?: boolean;
  /** `BarraSuperior`: queda fija arriba y reemplaza a la franja del título. */
  barra?: ReactNode;
  titulo?: string;
  /** Línea chica encima del título. */
  sobre?: ReactNode;
  /** Lo que va debajo del título: etiquetas o una aclaración. */
  detalle?: ReactNode;
  /** Botones y datos destacados, a la derecha del título. */
  acciones?: ReactNode;
  /** Pestañas (`Pestanas`), pegadas debajo de la franja del título. */
  pestanas?: ReactNode;
  /** Qué pestaña se ve: al cambiar, la pantalla vuelve arriba. */
  vista?: string;
  /** El contenido va en dos columnas (`Columnas`) y usa más ancho. */
  doble?: boolean;
  /** Las dos columnas van centradas y no tan anchas, para leer de corrido. */
  centrada?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const escritorio = useEscritorio();
  // Las pantallas principales llevan la barra oscura; las internas ya tienen el encabezado para volver.
  const deArriba = barra ?? (titulo && arriba ? <BarraSuperior titulo={titulo} bajada={typeof sobre === 'string' ? sobre : undefined} /> : null);
  const rollo = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    rollo.current?.scrollTo({ y: 0, animated: false });
  }, [vista]);
  const desplazado = useRef(0);
  const [deslizarHasta] = useState(() => (vista: Vista | null) => {
    if (Platform.OS === 'web') return (vista as unknown as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // A un tercio de la ventana: arriba queda el párrafo y abajo, el teclado.
    vista?.measureInWindow((_x, y) => rollo.current?.scrollTo({ y: Math.max(0, desplazado.current + y - Dimensions.get('window').height / 3), animated: true }));
  });
  const margen = { paddingHorizontal: escritorio ? 24 : 16 };
  const medida = { width: '100%', maxWidth: doble ? (deArriba || centrada ? anchoCentrado : anchoMaximoDoble) : anchoMaximo, alignSelf: deArriba || centrada || (!titulo && arriba) ? 'center' : 'flex-start' } as const;
  const cabeza =
    titulo && !deArriba ? (
      <View style={{ gap: 2 }}>
        {typeof sobre === 'string' ? <Text style={{ fontSize: 14, color: color.textoSuave }}>{sobre}</Text> : sobre}
        <Text selectable accessibilityRole="header" style={[estilos.titulo, !escritorio && estilos.tituloChico]}>
          {titulo}
        </Text>
      </View>
    ) : null;

  const contenido = (
    <ScrollView
      ref={rollo}
      style={estilos.pantalla}
      contentContainerStyle={{ paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={100}
      onScroll={(e) => {
        desplazado.current = e.nativeEvent.contentOffset.y;
      }}>
      {cabeza || detalle || acciones ? (
        <View style={[estilos.franja, margen, { paddingTop: 14 }, !!pestanas && { borderBottomWidth: 0, paddingBottom: 6 }]}>
          <View style={[estilos.dentroDeLaFranja, medida]}>
            {cabeza || detalle ? (
              <View style={{ flexShrink: 1, flexGrow: 1, flexBasis: escritorio ? 320 : '100%', gap: 8 }}>
                {cabeza}
                {detalle}
              </View>
            ) : null}
            {acciones ? <View style={estilos.acciones}>{acciones}</View> : null}
          </View>
        </View>
      ) : null}
      {pestanas}
      <View style={margen}>
        <View style={[estilos.contenido, medida, { paddingTop: deArriba || titulo || !arriba ? 16 : insets.top + 20 }]}>
          <DeslizarHasta.Provider value={deslizarHasta}>{children}</DeslizarHasta.Provider>
        </View>
      </View>
    </ScrollView>
  );
  if (!deArriba) return contenido;
  return (
    <View style={estilos.pantalla}>
      {deArriba}
      {contenido}
    </View>
  );
}

/** Dos columnas en escritorio; en el celular, una debajo de la otra. */
export function Columnas({
  izquierda,
  derecha,
  proporcion = 1,
  derechaPrimero,
  estiloDerecha,
}: {
  izquierda: ReactNode;
  derecha: ReactNode;
  proporcion?: number;
  /** En el celular, lo de la derecha va arriba (p. ej. el próximo vencimiento). */
  derechaPrimero?: boolean;
  /** En la computadora, por ejemplo para dejar fija esa columna. */
  estiloDerecha?: ViewStyle;
}) {
  const escritorio = useEscritorio();
  if (!escritorio) {
    return (
      <>
        {derechaPrimero ? derecha : izquierda}
        {derechaPrimero ? izquierda : derecha}
      </>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
      <View style={{ flex: proporcion, minWidth: 0, gap: 12 }}>{izquierda}</View>
      <View style={[{ flex: 1, minWidth: 0, gap: 12 }, estiloDerecha]}>{derecha}</View>
    </View>
  );
}

/** Panel con renglones separados por una línea (`Fila`), como la lista de fuentes del tablero. */
export function Lista({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <View style={estilos.lista}>
      {titulo ? (
        <Text accessibilityRole="header" style={[estilos.subtitulo, { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 }]}>
          {titulo}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function Fila({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  if (!onPress) return <View style={estilos.renglon}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [estilos.renglon, pressed && { backgroundColor: color.primarioSuave }]}>
      {children}
    </Pressable>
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
  return <Text style={[estilos.suave, chico && { fontSize: 13, lineHeight: 18 }]}>{children}</Text>;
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
      style={({ pressed }) => [estilo, pressed && { backgroundColor: color.primarioSuave }]}>
      {children}
    </Pressable>
  );
}

/** `suave` es para las acciones menores: cancelar, cambiar, ver más. Nunca parece texto suelto. */
type Variante = 'primario' | 'secundario' | 'exito' | 'peligro' | 'suave';

export function Boton({
  titulo,
  onPress,
  variante = 'primario',
  cargando,
  deshabilitado,
  chico,
  icono,
  accesible,
}: {
  titulo: string;
  onPress: () => void;
  variante?: Variante;
  cargando?: boolean;
  deshabilitado?: boolean;
  chico?: boolean;
  icono?: NombreIcono;
  /** Para el lector de pantalla, cuando el título solo no alcanza. */
  accesible?: string;
}) {
  const inactivo = deshabilitado || cargando;
  const fondo: Record<Variante, ViewStyle> = {
    primario: { backgroundColor: color.primario, borderColor: color.primario },
    secundario: { backgroundColor: color.superficie, borderColor: color.bordeFuerte },
    exito: { backgroundColor: color.okFondo, borderColor: color.okBorde },
    peligro: { backgroundColor: color.superficie, borderColor: color.peligro },
    suave: { backgroundColor: color.primarioSuave, borderColor: color.primarioBordeFuerte },
  };
  const colorTexto: Record<Variante, string> = {
    primario: '#FFFFFF',
    secundario: color.texto,
    exito: color.ok,
    peligro: color.peligro,
    suave: color.primario,
  };
  const boton = (
    <Pressable
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityLabel={accesible}
      accessibilityState={{ disabled: !!inactivo, busy: !!cargando }}
      style={({ pressed }) => [
        estilos.boton,
        chico && estilos.botonChico,
        variante === 'suave' && { flexShrink: 1 },
        fondo[variante],
        (pressed || inactivo) && { opacity: 0.6 },
      ]}>
      {cargando ? (
        <ActivityIndicator color={colorTexto[variante]} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' }}>
          {icono ? <Icono nombre={icono} tam={chico ? 16 : 18} tinta={variante === 'exito' ? color.okFuerte : colorTexto[variante]} /> : null}
          <Text style={[estilos.botonTexto, chico && { fontSize: 14 }, { color: colorTexto[variante] }]}>{titulo}</Text>
        </View>
      )}
    </Pressable>
  );
  // En una columna no se estira: queda del ancho de su texto.
  return variante === 'suave' ? <View style={estilos.sinEstirar}>{boton}</View> : boton;
}

export function Campo({
  etiqueta,
  ayuda,
  ...props
}: TextInputProps & { etiqueta: string; ayuda?: string; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <TextInput
        accessibilityLabel={etiqueta}
        placeholderTextColor={color.textoAyuda}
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
  enTira,
}: {
  etiqueta?: string;
  opciones: { valor: T; etiqueta: string }[];
  valor: T | null;
  onCambio: (v: T | null) => void;
  permitirVacio?: boolean;
  /** En el celular, en un solo renglón que se desliza. */
  enTira?: boolean;
}) {
  const escritorio = useEscritorio();
  const botones = opciones.map((o) => {
    const activo = o.valor === valor;
    return (
      <Pressable
        key={o.valor}
        accessibilityRole="radio"
        aria-checked={activo}
        onPress={() => onCambio(activo && permitirVacio ? null : o.valor)}
        style={[estilos.opcion, activo && estilos.opcionActiva]}>
        <Text style={[estilos.opcionTexto, activo && { color: color.primario, fontWeight: '600' }]}>{o.etiqueta}</Text>
      </Pressable>
    );
  });
  return (
    <View role="radiogroup" aria-label={etiqueta} style={{ gap: 6 }}>
      {etiqueta ? <Text style={estilos.etiqueta}>{etiqueta}</Text> : null}
      {enTira && !escritorio ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
          {botones}
        </ScrollView>
      ) : (
        <View style={estilos.fila}>{botones}</View>
      )}
    </View>
  );
}

export function Etiqueta({
  texto,
  tono = 'neutro',
  icono,
  redonda,
}: {
  texto: string;
  tono?: 'neutro' | 'primario' | 'fuerte' | 'urgente' | 'peligro' | 'ok';
  icono?: NombreIcono;
  redonda?: boolean;
}) {
  const t = {
    neutro: { bg: color.neutroSuave, fg: color.neutroTexto },
    primario: { bg: color.primarioSuave, fg: color.primario },
    fuerte: { bg: color.primario, fg: '#FFFFFF' },
    urgente: { bg: color.urgenteSuave, fg: color.urgente },
    peligro: { bg: color.peligroSuave, fg: color.peligro },
    ok: { bg: color.okSuave, fg: color.ok },
  }[tono];
  return (
    <View style={[estilos.chip, redonda && { borderRadius: radio.pildora, paddingHorizontal: 10 }, { backgroundColor: t.bg }]}>
      {icono ? <Icono nombre={icono} tam={12} tinta={t.fg} /> : null}
      <Text style={[estilos.chipTexto, { color: t.fg }]}>{texto}</Text>
    </View>
  );
}

export function Casilla({ marcada, onCambio, texto }: { marcada: boolean; onCambio: (v: boolean) => void; texto: string }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: marcada }}
      aria-checked={marcada}
      onPress={() => onCambio(!marcada)}
      style={{ flexDirection: 'row', gap: 10, minHeight: 44, alignItems: 'center' }}>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 5,
          borderWidth: 2,
          borderColor: marcada ? color.primario : color.bordeFuerte,
          backgroundColor: marcada ? color.primario : color.superficie,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {marcada ? <Icono nombre="hecho" tam={15} tinta="#FFFFFF" /> : null}
      </View>
      <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>{texto}</Text>
    </Pressable>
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
          : { backgroundColor: color.primarioSuave, borderColor: color.primarioBorde },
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
    return (
      <View style={estilos.sinEstirar}>
        <Boton titulo={titulo} variante="peligro" chico onPress={() => setConfirmando(true)} />
      </View>
    );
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
      <Boton titulo="Cancelar" variante="suave" chico onPress={() => setConfirmando(false)} />
    </View>
  );
}

export const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: {
    width: '100%',
    gap: 12,
  },
  franja: {
    paddingBottom: 14,
    backgroundColor: color.superficie,
    borderBottomWidth: 1,
    borderBottomColor: color.borde,
  },
  dentroDeLaFranja: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, columnGap: 24 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, flexShrink: 1 },
  titulo: { fontSize: 24, lineHeight: 30, fontWeight: '700', color: color.texto },
  tituloChico: { fontSize: 21, lineHeight: 27 },
  subtitulo: { fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto },
  rotulo: { fontSize: 14, fontWeight: '600', color: color.textoSuave, marginTop: 10 },
  suave: { fontSize: 14, lineHeight: 20, color: color.textoSuave },
  tarjeta: {
    backgroundColor: color.superficie,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.medio,
    padding: 16,
    gap: 4,
    ...sombra,
  },
  // Lo urgente se nota por el borde y la etiqueta; el panel sigue blanco para que se lea bien.
  tarjetaUrgente: { borderColor: color.urgenteBorde },
  lista: {
    backgroundColor: color.superficie,
    borderWidth: 1,
    borderColor: color.borde,
    borderRadius: radio.medio,
    overflow: 'hidden',
  },
  // El margen negativo esconde la línea del primer renglón contra el borde del panel.
  renglon: { borderTopWidth: 1, borderTopColor: color.linea, marginTop: -1, paddingHorizontal: 16, paddingVertical: 14, gap: 4 },
  boton: {
    minHeight: toque,
    borderRadius: radio.chico,
    borderWidth: 1,
    // En una columna ancha el botón no se estira de lado a lado.
    maxWidth: 420,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sinEstirar: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%' },
  botonChico: { minHeight: 44, paddingHorizontal: 12 },
  botonTexto: { flexShrink: 1, fontSize: 16, fontWeight: '600' },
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
    borderRadius: radio.chico,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: color.superficie,
  },
  opcionActiva: { borderColor: color.primario, backgroundColor: color.primarioSuave },
  opcionTexto: { fontSize: 15, color: color.texto, flexShrink: 1 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radio.chico, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start', maxWidth: '100%' },
  chipTexto: { flexShrink: 1, fontSize: 12, lineHeight: 17, fontWeight: '700' },
  aviso: { borderWidth: 1, borderRadius: radio.chico, padding: 12 },
});
