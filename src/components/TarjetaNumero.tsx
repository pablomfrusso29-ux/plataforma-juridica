// Un número destacado, con su rótulo. Si se toca, lleva a la lista de lo que cuenta.
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { Icono, type NombreIcono } from './Icono';
import { color, radio, rotuloChico, sombra } from './tema';

export function TarjetaNumero({
  rotulo,
  valor,
  detalle,
  icono,
  base,
  fondo = color.primarioSuave,
  tinta = color.primarioVivo,
  tono,
  tonoValor = color.texto,
  onPress,
}: {
  rotulo: string;
  valor: string;
  detalle?: string;
  icono: NombreIcono;
  /** Ancho mínimo dentro de la fila. */
  base: number | `${number}%`;
  /** Colores del ícono. */
  fondo?: string;
  tinta?: string;
  /** Color del detalle. */
  tono?: string;
  tonoValor?: string;
  onPress?: () => void;
}) {
  const celular = useWindowDimensions().width < 600;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityHint={onPress ? 'Muestra la lista' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: base,
        minWidth: 0,
        flexDirection: 'row',
        alignItems: celular ? 'flex-start' : 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingHorizontal: celular ? 12 : 16,
        paddingVertical: celular ? 10 : 14,
        borderRadius: radio.medio,
        borderWidth: 1,
        borderColor: hovered && onPress ? color.primarioBorde : color.borde,
        backgroundColor: pressed ? color.primarioSuave : color.superficie,
        ...sombra,
      })}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={rotuloChico}>{rotulo}</Text>
        <Text style={{ fontSize: 20, lineHeight: 27, fontWeight: '700', color: tonoValor }}>{valor}</Text>
        {detalle ? <Text style={{ fontSize: 13, lineHeight: 18, fontWeight: tono ? '600' : '400', color: tono ?? color.textoSuave }}>{detalle}</Text> : null}
      </View>
      {celular ? null : (
        <View style={{ width: 40, height: 40, borderRadius: radio.chico, alignItems: 'center', justifyContent: 'center', backgroundColor: fondo }}>
          <Icono nombre={icono} tam={20} tinta={tinta} />
        </View>
      )}
    </Pressable>
  );
}
