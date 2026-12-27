// La barra del recorrido: los cinco pasos, dónde está el abogado y qué falta.
// En el celular quedan los números; el nombre va en el título de cada paso.
import { Pressable, Text, View } from 'react-native';

import { color, radio } from '@/components/tema';
import { useEscritorio } from '@/components/ui';
import { estadoDelPaso, PASOS_RECORRIDO, sePuedeAbrir, type PasoRecorrido, type SituacionRecorrido } from '@/lib/recorrido';

export function BarraPasos({ paso, situacion, onIr }: { paso: PasoRecorrido; situacion: SituacionRecorrido; onIr: (n: PasoRecorrido) => void }) {
  const ancha = useEscritorio();
  return (
    <View accessibilityRole="tablist" accessibilityLabel="Pasos de la consulta" style={{ flexDirection: 'row', gap: ancha ? 10 : 6 }}>
      {PASOS_RECORRIDO.map(({ n, titulo }) => {
        const actual = n === paso;
        const abierto = sePuedeAbrir(n, situacion);
        const { texto, hecho } = estadoDelPaso(n, situacion);
        const tinta = actual ? '#FFFFFF' : abierto ? color.primario : color.textoSuave;
        return (
          <Pressable
            key={n}
            accessibilityRole="tab"
            accessibilityState={{ selected: actual, disabled: !abierto }}
            aria-selected={actual}
            accessibilityLabel={`Paso ${n}, ${titulo}. ${texto}`}
            disabled={!abierto}
            onPress={() => onIr(n)}
            style={({ pressed }) => ({
              flex: 1,
              minWidth: 0,
              minHeight: ancha ? 60 : 44,
              justifyContent: 'center',
              alignItems: ancha ? 'flex-start' : 'center',
              paddingHorizontal: ancha ? 14 : 0,
              paddingVertical: ancha ? 8 : 0,
              borderRadius: radio.medio,
              borderWidth: 1,
              borderColor: actual ? color.primario : abierto ? color.primarioBorde : color.borde,
              backgroundColor: actual ? color.primario : abierto ? color.primarioSuave : color.superficie,
              opacity: pressed ? 0.8 : 1,
            })}>
            {ancha ? (
              <>
                <Text numberOfLines={1} style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: tinta }}>
                  {n}. {titulo}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: 14, lineHeight: 19, fontWeight: '600', color: tinta }}>
                  {texto}
                </Text>
              </>
            ) : (
              <Text style={{ fontSize: 17, fontWeight: '700', color: tinta }}>{hecho && !actual ? '✓' : n}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** El título grande de cada paso: qué hay que resolver ahí. */
export function TituloDelPaso({ paso }: { paso: PasoRecorrido }) {
  const ancha = useEscritorio();
  const { titulo, pregunta, ayuda } = PASOS_RECORRIDO[paso - 1];
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '700', color: color.primario }}>
        Paso {paso} de 5: {titulo.toLowerCase()}
      </Text>
      <Text accessibilityRole="header" style={{ fontSize: ancha ? 30 : 25, lineHeight: ancha ? 37 : 31, fontWeight: '700', color: color.texto }}>
        {pregunta}
      </Text>
      <Text style={{ maxWidth: 720, fontSize: 16, lineHeight: 23, color: color.textoSuave }}>{ayuda}</Text>
    </View>
  );
}
