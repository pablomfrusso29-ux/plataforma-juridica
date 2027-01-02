// La hoja de la izquierda: el escrito que se va armando con lo que ya se sabe. Es
// un borrador a la vista, no el texto final: el que redacta la IA lo reemplaza.
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { color, noche } from '@/components/tema';
import { CIERRE, SALUDO } from '@/lib/hoja-cliente';

import { useLetra } from './piezas';

/** Un renglón de la hoja. `nuevo`: lo que se acaba de sumar. Null: todavía no se sabe. */
export type ParteDeLaHoja = { titulo?: string; trozos: { texto: string; nuevo?: boolean }[] | null; barras?: number[] };

const Barras = ({ anchos }: { anchos: number[] }) => (
  <View style={{ gap: 10, paddingVertical: 8 }}>
    {anchos.map((w, i) => (
      <View key={i} style={{ width: `${w}%`, height: 9, borderRadius: 5, backgroundColor: '#E8EDF4' }} />
    ))}
  </View>
);

/** El texto con lo que falta completar en amarillo. */
export function ConMarcas({ texto }: { texto: string }) {
  return texto.split(/(\[completar:[^\]]*\])/i).map((t, i) =>
    /^\[completar:/i.test(t) ? (
      <Text key={i} style={{ backgroundColor: color.urgenteSuave, color: color.urgente }}>
        {t.replace(/^\[completar:\s*|\]$/gi, '')}
      </Text>
    ) : (
      t
    ),
  );
}

export function HojaEnVivo({ encabezado, partes, texto, dos }: { encabezado: string | null; partes: ParteDeLaHoja[]; /** El escrito ya redactado. */ texto: string | null; /** Salen dos escritos: asoma la segunda hoja. */ dos: boolean }) {
  const letra = useLetra();
  const cuerpo = [letra.hoja, { fontSize: 15, lineHeight: 25, color: '#1E293B' }];
  return (
    <View aria-label="El escrito que se va armando" style={{ flex: 1, minHeight: 0 }}>
      {dos ? <View style={[estilos.papel, { backgroundColor: '#DBE3EE', transform: [{ translateX: 10 }, { translateY: -6 }, { rotate: '2.2deg' }] }]} /> : null}
      <View style={[estilos.papel, { boxShadow: '0 24px 60px rgba(2, 6, 23, 0.45)' }]}>
        {texto ? (
          // Entero, para leerlo de corrido. La hoja sigue 24 más abajo del borde de la pantalla.
          <ScrollView key={texto.slice(0, 80)} tabIndex={0} accessibilityLabel="El texto del escrito" contentContainerStyle={{ padding: 30, paddingBottom: 84 }}>
            <Text selectable style={cuerpo}>
              <ConMarcas texto={texto} />
            </Text>
          </ScrollView>
        ) : (
          <View style={{ gap: 12, padding: 30 }}>
            {encabezado ? <Text style={[letra.titulo, { fontSize: 15, lineHeight: 21, textAlign: 'center', color: '#1E293B' }]}>{encabezado}</Text> : <Barras anchos={[64]} />}
            {partes.map((x, i) => (
              <View key={i} style={{ gap: 2 }}>
                {x.titulo ? <Text style={[letra.titulo, { fontSize: 14, lineHeight: 20, color: '#1E293B' }]}>{x.titulo}</Text> : null}
                {x.trozos ? (
                  <Text style={cuerpo}>
                    {x.trozos.map((t, j) => (
                      <Text key={j} style={t.nuevo ? { backgroundColor: '#DBEAFE' } : undefined}>
                        {t.texto}
                      </Text>
                    ))}
                  </Text>
                ) : (
                  <Barras anchos={x.barras ?? [100, 92, 60]} />
                )}
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

/** Lo que recibe el cliente, tal como va quedando. */
export function PapelDelCliente({ partes }: { partes: { titulo: string; texto: string }[] }) {
  const letra = useLetra();
  const cuerpo = [letra.hoja, { fontSize: 15, lineHeight: 24, color: '#1E293B' }];
  return (
    <View style={{ flex: 1, minHeight: 0, gap: 10 }}>
      <Text style={{ fontSize: 14, fontWeight: '600', color: noche.texto }}>Lo que recibe tu cliente</Text>
      <View style={{ flex: 1, minHeight: 0 }}>
        <View style={[estilos.papel, { boxShadow: '0 24px 60px rgba(2, 6, 23, 0.45)' }]}>
          <ScrollView tabIndex={0} accessibilityLabel="Lo que recibe tu cliente" contentContainerStyle={{ padding: 30, paddingBottom: 84, gap: 14 }}>
            <Text style={cuerpo}>{SALUDO}</Text>
            {partes.map((x) => (
              <View key={x.titulo} style={{ gap: 3 }}>
                <Text style={[letra.titulo, { fontSize: 16, lineHeight: 23, color: '#1E293B' }]}>{x.titulo}</Text>
                <Text selectable style={cuerpo}>{x.texto}</Text>
              </View>
            ))}
            <Text style={cuerpo}>{CIERRE}</Text>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  papel: { position: 'absolute', top: 0, left: 0, right: 0, bottom: -24, borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: color.superficie, overflow: 'hidden' },
});
