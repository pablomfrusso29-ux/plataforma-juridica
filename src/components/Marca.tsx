// La marca de la app con la sesión iniciada: en la computadora va arriba de la
// barra del costado; en el celular, en la barra de arriba.
import { Text, View } from 'react-native';

import { Icono } from './Icono';
import { color, radio } from './tema';

export const NOMBRE = 'A Término';

/** Provisorio: cuando esté el logo definitivo, se reemplaza la balanza solo acá. */
export function Isotipo() {
  return (
    <View style={{ width: 36, height: 36, borderRadius: radio.chico, alignItems: 'center', justifyContent: 'center', backgroundColor: color.primarioVivo }}>
      <Icono nombre="judicial" tam={20} tinta="#FFFFFF" />
    </View>
  );
}

/** El logo con el nombre debajo, para la barra del costado. */
export function MarcaAlCostado() {
  return (
    <View style={{ alignItems: 'center', gap: 6, paddingBottom: 12 }}>
      <Isotipo />
      <Text numberOfLines={1} style={{ fontSize: 16, lineHeight: 20, fontWeight: '700', color: '#FFFFFF' }}>
        {NOMBRE}
      </Text>
    </View>
  );
}
