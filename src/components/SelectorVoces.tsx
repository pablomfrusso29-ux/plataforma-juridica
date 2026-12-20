import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { buscarVoces, normalizar, vozDelTesauro } from '@/lib/tesauro';

import { color } from './tema';
import { Campo, TextoSuave, estilos } from './ui';

/**
 * Elige voces del tesauro. Se puede sumar una voz que no está en el tesauro:
 * queda marcada para proponerla después como voz nueva.
 */
export function SelectorVoces({ voces, onCambio }: { voces: string[]; onCambio: (v: string[]) => void }) {
  const [texto, setTexto] = useState('');
  const sugeridas = buscarVoces(texto).filter((v) => !voces.some((x) => normalizar(x) === normalizar(v.voz)));
  const libre = texto.trim();
  const libreYaEsta = !libre || voces.some((x) => normalizar(x) === normalizar(libre)) || !!vozDelTesauro(libre);

  function sumar(v: string) {
    onCambio([...voces, v]);
    setTexto('');
  }

  return (
    <View style={{ gap: 8 }}>
      <Campo
        etiqueta="Voces del tesauro"
        value={texto}
        onChangeText={setTexto}
        placeholder="Escribí para buscar: silencio, despido, licitación…"
        autoCorrect={false}
      />
      {voces.length > 0 ? (
        <View style={estilos.fila}>
          {voces.map((v) => (
            <ChipVoz key={v} voz={v} onQuitar={() => onCambio(voces.filter((x) => x !== v))} />
          ))}
        </View>
      ) : null}
      {sugeridas.length > 0 ? (
        <View style={{ gap: 2 }}>
          {sugeridas.map((v) => (
            <Pressable
              key={v.codigo}
              accessibilityRole="button"
              onPress={() => sumar(v.voz)}
              style={({ pressed }) => [
                { paddingVertical: 10, paddingHorizontal: 8, borderRadius: 8 },
                pressed && { backgroundColor: color.neutroSuave },
              ]}>
              <Text style={{ fontSize: 15, color: color.texto }}>+ {v.voz}</Text>
              <TextoSuave chico>{v.materia}</TextoSuave>
            </Pressable>
          ))}
        </View>
      ) : null}
      {!libreYaEsta ? (
        <Pressable accessibilityRole="button" onPress={() => sumar(libre)} style={{ paddingVertical: 8 }}>
          <Text style={{ fontSize: 14, color: color.primario, fontWeight: '600' }}>
            + Sumar «{libre}» (no está en el tesauro)
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ChipVoz({ voz, onQuitar, onPress }: { voz: string; onQuitar?: () => void; onPress?: () => void }) {
  const fuera = !vozDelTesauro(voz);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={onQuitar ? `Quitar ${voz}` : voz}
      onPress={onQuitar ?? onPress}
      disabled={!onQuitar && !onPress}
      style={[estilos.opcion, { minHeight: 36, paddingVertical: 6 }, fuera && { borderStyle: 'dashed' }]}>
      <Text style={[estilos.opcionTexto, { fontSize: 14 }]}>
        {voz}
        {fuera ? ' · fuera del tesauro' : ''}
        {onQuitar ? '  ✕' : ''}
      </Text>
    </Pressable>
  );
}
