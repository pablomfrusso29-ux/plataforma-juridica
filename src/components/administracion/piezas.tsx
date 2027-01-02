// Piezas del tablero de administración.
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { color } from '@/components/tema';
import { Boton, Etiqueta, Subtitulo, Tarjeta, TextoSuave, estilos, useEscritorio } from '@/components/ui';
import { dolares, type Renglon } from '@/lib/costoIA';

/** Panel con título, aclaración y contenido. */
export function Panel({ titulo, bajada, children }: { titulo: string; bajada?: string; children: ReactNode }) {
  return (
    <Tarjeta style={{ gap: 12 }}>
      <View style={{ gap: 2 }}>
        <Subtitulo>{titulo}</Subtitulo>
        {bajada ? <TextoSuave>{bajada}</TextoSuave> : null}
      </View>
      {children}
    </Tarjeta>
  );
}

/** Algo para hacer, con su botón. */
export function Pendiente({
  etiqueta,
  tono,
  titulo,
  detalle,
  boton,
  onPress,
  primero,
}: {
  etiqueta: string;
  tono: 'urgente' | 'primario' | 'neutro';
  titulo: string;
  detalle: string;
  boton: string;
  onPress: () => void;
  primero?: boolean;
}) {
  const escritorio = useEscritorio();
  return (
    <View style={[estilos.renglon, { flexDirection: escritorio ? 'row' : 'column', alignItems: escritorio ? 'center' : 'stretch', gap: 12 }]}>
      <View style={[{ gap: 4, alignItems: 'flex-start' }, escritorio && { flex: 1 }]}>
        <Etiqueta texto={etiqueta} tono={tono} />
        <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', color: color.texto }}>{titulo}</Text>
        <TextoSuave>{detalle}</TextoSuave>
      </View>
      <View style={{ alignItems: 'flex-start' }}>
        <Boton titulo={boton} accesible={`${boton}: ${titulo}`} chico variante={primero ? 'primario' : 'secundario'} onPress={onPress} />
      </View>
    </View>
  );
}

/** Un dato con su rótulo a la izquierda. `anda`: con el ícono de bien o de atención. */
export function Dato({ nombre, valor, anda }: { nombre: string; valor: string; anda?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: color.lineaSuave }}>
      {anda === undefined ? null : <Icono nombre={anda ? 'bien' : 'alerta'} tam={18} tinta={anda ? color.okFuerte : color.urgenteFuerte} />}
      <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>{nombre}</Text>
      <Text style={{ flexShrink: 1, fontSize: 15, lineHeight: 21, fontWeight: '600', textAlign: 'right', color: anda === false ? color.urgente : color.texto }}>{valor}</Text>
    </View>
  );
}

const pedidos = (n: number) => `${n.toLocaleString('es-AR')} ${n === 1 ? 'pedido' : 'pedidos'}`;

/** Barras horizontales: el nombre y el monto van escritos, la barra compara. */
export function Barras({ filas }: { filas: Renglon[] }) {
  const mayor = Math.max(...filas.map((f) => f.dolares), 0);
  return (
    <View style={{ gap: 14 }}>
      {filas.map((f) => (
        <View key={f.nombre} style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
            <Text style={{ flexShrink: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>
              {f.nombre}
              <Text style={{ color: color.textoSuave }}> · {pedidos(f.pedidos)}</Text>
            </Text>
            <Text style={{ flexShrink: 0, fontSize: 15, lineHeight: 21, fontWeight: '700', color: color.texto }}>{dolares(f.dolares)}</Text>
          </View>
          <View aria-hidden style={{ height: 8 }}>
            {mayor > 0 && f.dolares > 0 ? (
              <View style={{ height: 8, minWidth: 2, width: `${(f.dolares / mayor) * 100}%`, backgroundColor: color.primarioVivo, borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}
