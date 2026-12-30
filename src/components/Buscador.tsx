import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Icono } from './Icono';
import { color, toque } from './tema';

export function Buscador({ etiqueta, valor, onCambio, ejemplo }: { etiqueta: string; valor: string; onCambio: (t: string) => void; ejemplo: string }) {
  const [foco, setFoco] = useState(false);
  return (
    <View
      style={{
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: 180,
        minHeight: toque,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingLeft: 14,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: foco ? color.primarioVivo : color.bordeFuerte,
        outlineWidth: foco ? 1 : 0,
        outlineStyle: 'solid',
        outlineColor: color.primarioVivo,
        backgroundColor: color.superficie,
      }}>
      <Icono nombre="buscar" tam={18} tinta={color.textoAyuda} />
      <TextInput
        accessibilityLabel={etiqueta}
        value={valor}
        onChangeText={onCambio}
        placeholder={ejemplo}
        placeholderTextColor={color.textoAyuda}
        autoCorrect={false}
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
        // 16 evita que el iPhone haga zoom al tocar el campo en la web.
        style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', outlineStyle: 'solid', outlineWidth: 0, fontSize: 16, color: color.texto }}
      />
      {valor ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Borrar la búsqueda" onPress={() => onCambio('')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icono nombre="cerrar" tam={18} />
        </Pressable>
      ) : null}
    </View>
  );
}
