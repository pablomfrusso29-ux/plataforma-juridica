// La guía del paso: sus partes numeradas, cuál sigue y cuál es optativa. En la
// computadora va arriba de la columna del caso; en el celular, en un renglón que
// se abre. Cada parte de la pantalla se envuelve en `Seccion` para llegar a ella.
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icono } from '@/components/Icono';
import { color, radio, rotuloChico, toque } from '@/components/tema';
import { TextoSuave, useEscritorio } from '@/components/ui';
import type { Parte } from '@/lib/guia-del-paso';

type NodoDeSeccion = { measureInWindow: (f: (x: number, y: number, ancho: number, alto: number) => void) => void };
type Secciones = { registrar: (id: string, nodo: NodoDeSeccion | null) => void; /** La que se tocó en la guía. */ resaltada: string | null };

const ContextoDeSecciones = createContext<Secciones>({ registrar: () => {}, resaltada: null });
export const ProveedorDeSecciones = ContextoDeSecciones.Provider;
export type { NodoDeSeccion };

/** Una parte de la pantalla a la que lleva la guía. Puede responder a más de una. */
export function Seccion({ de, children, estilo }: { de: string | string[]; children: ReactNode; estilo?: StyleProp<ViewStyle> }) {
  const { registrar, resaltada } = useContext(ContextoDeSecciones);
  const ids = Array.isArray(de) ? de : [de];
  return (
    <View
      ref={(nodo) => ids.forEach((id) => registrar(id, nodo))}
      collapsable={false}
      style={[{ gap: 16, borderRadius: radio.medio }, estilo, !!resaltada && ids.includes(resaltada) && { boxShadow: `0 0 0 4px ${color.primarioBorde}` }]}>
      {children}
    </View>
  );
}

export function Guia({ paso, partes, actual, onIr }: { paso: string; partes: Parte[]; actual: string | null; onIr: (id: string) => void }) {
  const ancha = useEscritorio();
  const [abierta, setAbierta] = useState(false);
  const lugar = Math.max(0, partes.findIndex((x) => x.id === actual));
  if (partes.length === 0) return null;
  const marco: ViewStyle = { borderRadius: radio.medio, borderWidth: 1, borderColor: color.primarioBorde, backgroundColor: color.primarioSuave };
  const lista = partes.map((x, i) => {
    const aca = i === lugar;
    return (
      <Pressable
        key={x.id}
        accessibilityRole="button"
        accessibilityState={{ selected: aca, disabled: !!x.bloqueada }}
        accessibilityLabel={`Parte ${i + 1}, ${x.titulo}${x.opcional ? ', optativa' : ''}${x.hecha ? ', hecha' : ''}`}
        disabled={x.bloqueada}
        onPress={() => {
          setAbierta(false);
          onIr(x.id);
        }}
        style={({ pressed }) => ({
          minHeight: 44,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingHorizontal: 8,
          paddingVertical: 5,
          borderRadius: radio.chico,
          backgroundColor: aca ? color.superficie : 'transparent',
          opacity: pressed ? 0.7 : 1,
        })}>
        <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: aca ? color.primario : x.hecha ? color.ok : color.primarioBorde }}>
          {x.hecha && !aca ? <Icono nombre="hecho" tam={15} tinta="#FFFFFF" /> : <Text style={{ fontSize: 12, fontWeight: '700', color: aca ? '#FFFFFF' : color.primario }}>{i + 1}</Text>}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 15, lineHeight: 20, fontWeight: aca ? '700' : '600', color: aca ? color.primario : x.bloqueada ? color.textoSuave : color.texto }}>{x.titulo}</Text>
          {x.detalle ? <Text style={{ fontSize: 13, lineHeight: 17, color: color.textoSuave }}>{x.detalle}</Text> : null}
        </View>
        {x.opcional ? (
          <View style={{ borderRadius: radio.pildora, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: color.borde }}>
            <Text style={{ fontSize: 12, lineHeight: 16, color: color.neutroTexto }}>Optativo</Text>
          </View>
        ) : null}
      </Pressable>
    );
  });

  if (ancha) {
    return (
      <View style={[marco, { padding: 10, gap: 2 }]}>
        <Text accessibilityRole="header" style={[rotuloChico, { color: color.primario, paddingHorizontal: 8, paddingVertical: 4 }]}>
          Lo que sigue en {paso}
        </Text>
        {lista}
      </View>
    );
  }
  return (
    <View style={marco}>
      <Pressable
        accessibilityRole="button"
        aria-expanded={abierta}
        accessibilityLabel={`Parte ${lugar + 1} de ${partes.length}: ${partes[lugar].titulo}. ${abierta ? 'Ocultar la guía' : 'Ver la guía'}`}
        onPress={() => setAbierta(!abierta)}
        style={{ minHeight: toque, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10 }}>
        <Text numberOfLines={1} style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 20, color: color.texto }}>
          <Text style={{ color: color.textoSuave }}>
            Parte {lugar + 1} de {partes.length}:{' '}
          </Text>
          <Text style={{ fontWeight: '700' }}>{partes[lugar].titulo}</Text>
        </Text>
        <Text style={{ fontSize: 14, fontWeight: '700', color: color.primario }}>{abierta ? 'Ocultar' : 'Ver guía'}</Text>
        <View style={abierta ? { transform: [{ rotate: '180deg' }] } : undefined}>
          <Icono nombre="abierto" tam={18} tinta={color.primario} />
        </View>
      </Pressable>
      {abierta ? <View style={{ padding: 8, paddingTop: 0, gap: 2 }}>{lista}</View> : null}
    </View>
  );
}

/** La barra de abajo: qué toca ahora y, a la derecha, el botón para seguir. En el celular el botón va abajo, a lo ancho. */
export function PieDelPaso({ ahora, nota, margen, otro, children }: { ahora: string | null; nota?: string; margen: number; /** Un botón más, sin destacar. */ otro?: ReactNode; children?: ReactNode }) {
  const ancha = useEscritorio();
  return (
    <View
      style={{
        flexDirection: ancha ? 'row' : 'column',
        alignItems: ancha ? 'center' : 'stretch',
        gap: ancha ? 18 : 8,
        paddingHorizontal: margen,
        paddingVertical: ancha ? 12 : 10,
        backgroundColor: color.superficie,
        borderTopWidth: 1,
        borderTopColor: color.borde,
      }}>
      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, ancha && { flex: 1, minWidth: 0 }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {ahora ? (
            <Text accessibilityLiveRegion="polite" style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>
              <Text style={{ fontWeight: '700' }}>Ahora: </Text>
              {ahora}
            </Text>
          ) : null}
          {nota ? <TextoSuave chico>{nota}</TextoSuave> : null}
        </View>
        {otro}
      </View>
      {children}
    </View>
  );
}
