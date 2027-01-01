// Un plazo de fondo (por ejemplo, la caducidad de la compensación económica):
// a qué reclamo corresponde, cuándo vence con cada fecha posible y su norma.
import { Linking, Text, View } from 'react-native';

import { BotonSuave } from '@/components/secciones';
import { color, radio } from '@/components/tema';
import { formatoLargo } from '@/lib/fechas';
import { textoDeFondo, type PlazoDeFondo as Plazo } from '@/lib/plazo-de-fondo';


export function PlazoDeFondo({ plazo, hoy }: { plazo: Plazo; hoy: string }) {
  const t = textoDeFondo(plazo, hoy);
  // Si le corre a la otra parte, es un dato para la defensa y no una alarma.
  const urge = !!t.alerta && plazo.corre_para === 'cliente';
  const tinta = urge ? color.urgente : color.texto;
  return (
    <View style={{ gap: 4, padding: 12, borderRadius: radio.chico, borderWidth: 1, borderColor: urge ? color.urgenteFuerte : color.bordeFuerte, backgroundColor: urge ? color.urgenteSuave : color.superficie }}>
      <Text selectable style={{ fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.texto }}>
        {t.titulo}
      </Text>
      {t.alerta ? (
        <Text selectable style={{ fontSize: 17, lineHeight: 24, fontWeight: '700', color: tinta }}>
          {t.alerta.fecha === hoy ? 'Vence hoy, ' : t.alerta.vencida ? 'Venció el ' : 'Vence el '}
          {formatoLargo(t.alerta.fecha).toLowerCase()} de {t.alerta.fecha.slice(0, 4)}
        </Text>
      ) : null}
      {t.alerta ? (
        <Text selectable style={{ fontSize: 14, lineHeight: 20, fontWeight: '700', color: color.textoSuave }}>
          Cómo se calculó
        </Text>
      ) : null}
      {[t.detalle, ...t.versiones].map((x) => (
        <Text key={x} selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
          {x}
        </Text>
      ))}
      {[t.norma, ...t.avisos].map((x) => (
        <Text key={x} selectable style={{ fontSize: 14, lineHeight: 20, color: color.textoSuave }}>
          {x}
        </Text>
      ))}
      <BotonSuave texto="Leer la norma" onPress={() => Linking.openURL(plazo.regla.fuente.url)} />
    </View>
  );
}
