// La marca de la app con la sesión iniciada: en la computadora va arriba de la
// barra del costado; en el celular, en la barra de arriba.
import { Image } from 'expo-image';
import { Text, View } from 'react-native';

export const NOMBRE = 'A Término';

/** La A cruzada por la tilde, para las barras oscuras. El nombre va siempre escrito al lado o debajo. */
export function Isotipo() {
  return <Image source={require('../../assets/images/isotipo.png')} style={{ width: 36, height: 36 }} accessible={false} />;
}

/** El logo completo, para fondos claros. Vale como título de la pantalla. */
export function Logo() {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={NOMBRE}>
      <Image source={require('../../assets/images/logo.png')} style={{ width: 217, height: 36 }} accessible={false} />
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
