// Lo que hay que hacer si se elige una salida, en orden. En la tarjeta de cada
// opción va plegado, para poder compararlas; al elegirla se ve entero.
import { useState } from 'react';
import { Text, View } from 'react-native';

import { BotonSuave } from './secciones';
import { color } from './tema';

export function PasosDeOpcion({ pasos, titulo }: { pasos: string[]; /** Con título, arranca plegado. */ titulo?: string }) {
  const [abierto, setAbierto] = useState(false);
  if (pasos.length === 0) return null;
  const visible = !titulo || abierto;
  return (
    <View style={{ gap: 4 }}>
      {titulo ? (
        <BotonSuave
          texto={abierto ? 'Ocultar los pasos' : `Ver los ${pasos.length} pasos`}
          accesible={`${abierto ? 'Ocultar' : 'Ver'} los pasos: ${titulo}`}
          onPress={() => setAbierto(!abierto)}
        />
      ) : null}
      {visible
        ? pasos.map((t, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
              <Text style={{ fontSize: 15, lineHeight: 22, fontWeight: '700', color: color.textoSuave, minWidth: 18 }}>{i + 1}.</Text>
              <Text selectable style={{ flex: 1, fontSize: 15, lineHeight: 22, color: color.texto }}>
                {t}
              </Text>
            </View>
          ))
        : null}
    </View>
  );
}
