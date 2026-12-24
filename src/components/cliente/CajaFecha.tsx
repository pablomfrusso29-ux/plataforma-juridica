// El cuadrito de la izquierda: el día en que vence o cuántos días lleva esperando.
import { Text, View } from 'react-native';

import { color, radio } from '@/components/tema';
import type { Proximo } from '@/lib/clientes';
import { formatoLargo } from '@/lib/fechas';

export function CajaFecha({ p }: { p: Proximo }) {
  const tono = p.urgente
    ? { fondo: color.urgenteSuave, tinta: color.urgente }
    : p.grupo === 'espera'
      ? { fondo: color.primarioSuave, tinta: color.primario }
      : { fondo: color.neutroSuave, tinta: color.neutroTexto };
  const [arriba, abajo] = textos(p);
  return (
    // Lo mismo se dice en palabras al lado.
    <View
      accessible={false}
      aria-hidden
      style={{
        alignSelf: 'flex-start',
        width: 54,
        height: 54,
        borderRadius: radio.chico,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tono.fondo,
      }}>
      {arriba ? <Text style={{ fontSize: 20, lineHeight: 24, fontWeight: '700', color: tono.tinta }}>{arriba}</Text> : null}
      {abajo ? <Text style={{ fontSize: 13, lineHeight: 17, textAlign: 'center', color: tono.tinta }}>{abajo}</Text> : null}
    </View>
  );
}

function textos(p: Proximo): [string, string] {
  if (p.fecha) {
    // "Lunes 1 de febrero" → "1", "feb"
    const [, dia, , mes] = formatoLargo(p.fecha).split(' ');
    return [dia, mes.slice(0, 3)];
  }
  if (p.dias !== null) return [String(p.dias), p.dias === 1 ? 'día' : 'días'];
  return p.grupo === 'hacer' ? ['', 'Sin\nfecha'] : ['–', ''];
}
