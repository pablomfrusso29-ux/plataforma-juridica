// Las piezas del camino corto: la pregunta grande, los renglones para tocar y el
// campo de plata. Una tarea por pantalla y un solo botón destacado, abajo.
import { SourceSerif4_400Regular } from '@expo-google-fonts/source-serif-4/400Regular';
import { SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4/600SemiBold';
import { useFonts } from 'expo-font';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextStyle } from 'react-native';

import { Icono, type NombreIcono } from '@/components/Icono';
import { color } from '@/components/tema';
import { useEscritorio } from '@/components/ui';
import { conPuntos } from '@/lib/camino-corto';

/** El botón grande de abajo, y lo que muestra cada pantalla. */
export type Destacado = { titulo: string; icono?: NombreIcono; cargando?: boolean; deshabilitado?: boolean; onPress: () => void };
export type Vista = { cuerpo: ReactNode; principal: Destacado | null; otro?: { titulo: string; onPress: () => void } | null; nota?: string | null };

const SUPLENTE = Platform.select({ web: 'Georgia, serif', ios: 'Georgia', default: 'serif' });

/** La letra de los títulos y de la hoja. Mientras baja, o si falla, va la del sistema. */
export function useLetra(): { titulo: TextStyle; hoja: TextStyle } {
  const [lista] = useFonts({ SourceSerif4_600SemiBold, SourceSerif4_400Regular });
  return lista
    ? { titulo: { fontFamily: 'SourceSerif4_600SemiBold' }, hoja: { fontFamily: 'SourceSerif4_400Regular' } }
    : { titulo: { fontFamily: SUPLENTE, fontWeight: '600' }, hoja: { fontFamily: SUPLENTE } };
}

export function Pregunta({ children, ayuda }: { children: string; ayuda?: string | null }) {
  const ancha = useEscritorio();
  const { titulo } = useLetra();
  // Un título largo, como una pregunta del caso, va más chico para que entre.
  const tam = (ancha ? 42 : 31) - (children.length > 60 ? (ancha ? 12 : 7) : 0);
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" aria-level={1} style={[titulo, { fontSize: tam, lineHeight: Math.round(tam * 1.14), color: color.texto }]}>
        {children}
      </Text>
      {ayuda ? <Text style={estilos.ayuda}>{ayuda}</Text> : null}
    </View>
  );
}

export const Bloque = ({ titulo, children }: { titulo?: string; children: ReactNode }) => (
  <View style={estilos.bloque}>
    {titulo ? <Text style={estilos.subtitulo}>{titulo}</Text> : null}
    {children}
  </View>
);
export const Subtitulo = ({ children }: { children: ReactNode }) => <Text style={estilos.subtitulo}>{children}</Text>;

/** Un renglón para tocar: ícono, qué es y qué pasa al tocarlo. */
export function Renglon({ icono, titulo, detalle, accion, elegido, hecho, ocupado, onPress }: { icono?: NombreIcono; titulo: string; detalle?: string | null; accion?: string; elegido?: boolean; hecho?: boolean; ocupado?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: elegido, busy: ocupado }}
      disabled={ocupado}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        estilos.renglon,
        (hovered || elegido) && { borderColor: color.primario },
        (elegido || pressed) && { backgroundColor: color.primarioSuave },
      ]}>
      {icono ? (
        <View style={[estilos.icono, hecho && { backgroundColor: color.okSuave }]}>
          <Icono nombre={hecho ? 'hecho' : icono} tam={20} tinta={hecho ? color.ok : color.primario} />
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{titulo}</Text>
        {detalle ? <Text style={{ fontSize: 14, lineHeight: 20, color: color.textoSuave }}>{detalle}</Text> : null}
      </View>
      {ocupado ? <ActivityIndicator color={color.primario} /> : accion ? <Text style={{ fontSize: 15, fontWeight: '600', color: color.primario }}>{accion}</Text> : null}
    </Pressable>
  );
}

/** Lo que se abre recién si hace falta. */
export function Plegado({ titulo, children, desdeElInicio = false }: { titulo: string; children: ReactNode; /** Arranca abierto. */ desdeElInicio?: boolean }) {
  const [abierto, setAbierto] = useState(desdeElInicio);
  return (
    <View style={{ gap: 10 }}>
      <Pressable accessibilityRole="button" aria-expanded={abierto} onPress={() => setAbierto(!abierto)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}>
        <Icono nombre={abierto ? 'abierto' : 'cerrado'} tam={18} tinta={color.primario} />
        <Text style={{ fontSize: 16, fontWeight: '600', color: color.primario }}>{titulo}</Text>
      </Pressable>
      {abierto ? children : null}
    </View>
  );
}

export function Plata({ etiqueta, valor, onCambio, onListo, chico, solo }: { etiqueta: string; valor: string; onCambio: (t: string) => void; onListo?: () => void; chico?: boolean; /** Es lo único de la pantalla: el cursor arranca acá. */ solo?: boolean }) {
  const { titulo } = useLetra();
  const ancha = useEscritorio();
  const letra: TextStyle = { ...titulo, fontSize: chico ? 28 : ancha ? 40 : 34, color: color.primario };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: chico ? 300 : 400, borderBottomWidth: 3, borderBottomColor: color.primario }}>
      <Text style={letra}>$</Text>
      <TextInput
        accessibilityLabel={etiqueta}
        value={valor}
        onChangeText={(t) => onCambio(conPuntos(t))}
        onSubmitEditing={onListo}
        inputMode="numeric"
        autoFocus={solo && ancha}
        style={[letra, { flex: 1, minWidth: 0, paddingVertical: 8 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
      />
    </View>
  );
}

export function Girando({ texto }: { texto: string }) {
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <ActivityIndicator size="large" color={color.primario} />
      <Text style={[estilos.ayuda, { flex: 1 }]}>{texto}</Text>
    </View>
  );
}

/** Un trámite por pasos: lo hecho con tilde y, en azul, lo que toca ahora. */
export function ComoSigue({ pasos, hechos }: { pasos: { titulo: string; detalle: string }[]; hechos: number }) {
  return (
    <View accessibilityLabel="Cómo sigue">
      {pasos.map((x, i) => {
        const [ya, aca] = [i < hechos, i === hechos];
        return (
          <View key={x.titulo} accessible accessibilityLabel={`${ya ? 'Hecho' : aca ? 'Ahora' : `Paso ${i + 1}`}: ${x.titulo}. ${x.detalle}`} style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ alignItems: 'center' }}>
              <View style={[{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: ya ? color.ok : aca ? color.primario : '#E2E8F0' }, aca && { boxShadow: '0 0 0 5px #DBEAFE' }]}>
                {ya ? <Icono nombre="hecho" tam={17} tinta="#FFFFFF" /> : <Text style={{ fontSize: 14, fontWeight: '700', color: aca ? '#FFFFFF' : '#475569' }}>{i + 1}</Text>}
              </View>
              {i < pasos.length - 1 ? <View style={{ flex: 1, width: 2, backgroundColor: '#DBE3EE' }} /> : null}
            </View>
            <View style={{ flex: 1, paddingTop: 1, paddingBottom: i < pasos.length - 1 ? 20 : 0 }}>
              <Text style={{ fontSize: 17, lineHeight: 25, fontWeight: aca ? '700' : '600', color: aca ? color.primario : color.textoSuave }}>{x.titulo}</Text>
              <Text style={{ fontSize: 15, lineHeight: 22, color: color.textoSuave }}>{x.detalle}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Lo que hace la IA mientras el abogado contesta. */
export function DeFondo({ listo }: { listo: boolean }) {
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 9, alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: listo ? color.okFondo : color.urgenteSuave }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: listo ? color.okFuerte : color.urgenteFuerte }} />
      <Text style={{ flexShrink: 1, fontSize: 14, lineHeight: 20, fontWeight: '600', color: listo ? color.ok : color.urgente }}>{listo ? 'Ya encontré las normas y los fallos.' : 'Mientras contestás, busco normas y fallos.'}</Text>
    </View>
  );
}

export const estilos = StyleSheet.create({
  ayuda: { fontSize: 17, lineHeight: 26, color: color.textoSuave },
  texto: { fontSize: 16, lineHeight: 25, color: color.texto },
  nota: { fontSize: 14, lineHeight: 20, color: color.textoSuave },
  subtitulo: { fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto },
  bloque: { gap: 10, padding: 20, borderRadius: 16, backgroundColor: color.fondo },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 12, paddingLeft: 14, paddingRight: 18, borderRadius: 14, borderWidth: 1.5, borderColor: '#DBE3EE', backgroundColor: color.superficie },
  icono: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E0EAFF' },
  campo: { borderWidth: 1.5, borderColor: '#DBE3EE', borderRadius: 14, paddingHorizontal: 18, paddingVertical: 14, fontSize: 17, lineHeight: 27, color: color.texto, backgroundColor: color.superficie, textAlignVertical: 'top', ...(Platform.OS === 'web' && ({ outlineColor: color.primario } as object)) },
});
