// El escrito armado por bloques: los datos del caso van resaltados, lo que falta
// lleva al campo donde se completa y cada norma se puede abrir.
import { useEffect, useRef } from 'react';
import { ScrollView, Text, View, type ScrollViewInstance } from 'react-native';

import { color } from '@/components/tema';
import type { Parte, Renglon } from '@/lib/escritos/bloques';

/** Como en el Word y el PDF: en el teléfono no hay sangría de primera línea, van espacios anchos. */
const SANGRIA = '\u2003\u2003';
const FUENTE = { fontSize: 16, lineHeight: 26, color: color.texto };

export function HojaDelEscrito({
  sumilla,
  renglones,
  senalado,
  alto,
  onFalta,
  onNorma,
}: {
  sumilla: string;
  renglones: Renglon[];
  /** El último bloque que se agregó: se muestra y se marca. */
  senalado: { bloque: string; vez: number } | null;
  /** Con alto fijo, la hoja se desliza sola al lado del formulario. */
  alto?: number;
  onFalta: (clave: string) => void;
  onNorma: (norma: string) => void;
}) {
  const rollo = useRef<ScrollViewInstance>(null);
  const lugares = useRef(new Map<string, number>());

  useEffect(() => {
    if (!senalado) return;
    // Espera a que el bloque nuevo tenga su lugar en la hoja.
    const t = setTimeout(() => {
      const y = lugares.current.get(senalado.bloque);
      if (y !== undefined) rollo.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
    }, 60);
    return () => clearTimeout(t);
  }, [senalado]);

  const parte = (p: Parte, i: number) => {
    if (p.tipo === 'texto') return p.texto;
    if (p.tipo === 'dato')
      return (
        <Text key={i} style={{ backgroundColor: color.primarioSuave }}>
          {p.texto}
        </Text>
      );
    const falta = p.tipo === 'falta';
    return (
      <Text
        key={i}
        accessibilityRole="link"
        onPress={() => (p.tipo === 'falta' ? onFalta(p.clave) : onNorma(p.norma))}
        style={
          falta
            ? { color: color.urgente, backgroundColor: color.urgenteSuave }
            : { color: color.primario, textDecorationLine: 'underline', textDecorationStyle: 'dotted' }
        }>
        {p.texto}
      </Text>
    );
  };

  const hoja = (
    <View style={{ gap: 10 }}>
      <Text style={[FUENTE, { fontWeight: '700', textAlign: 'right', marginBottom: 6 }]}>{sumilla}</Text>
      {renglones.map((r, i) => (
        <View
          key={i}
          onLayout={r.clase === 'subtitulo' && r.bloque ? (e) => lugares.current.set(r.bloque!, e.nativeEvent.layout.y) : undefined}
          style={[
            r.clase === 'item' && { paddingLeft: 20 },
            r.clase === 'titulo' && { marginTop: 12 },
            !!r.bloque && r.bloque === senalado?.bloque && { borderLeftWidth: 3, borderLeftColor: color.primario, paddingLeft: r.clase === 'item' ? 28 : 10 },
          ]}>
          <Text
            accessibilityRole={r.clase === 'titulo' || r.clase === 'subtitulo' ? 'header' : undefined}
            style={[FUENTE, (r.clase === 'titulo' || r.clase === 'subtitulo') && { fontWeight: '700' }]}>
            {r.clase === 'parrafo' ? SANGRIA : null}
            {r.partes.map(parte)}
          </Text>
        </View>
      ))}
    </View>
  );
  if (!alto) return hoja;
  return (
    <ScrollView ref={rollo} nestedScrollEnabled style={{ height: alto }} contentContainerStyle={{ paddingRight: 12, paddingBottom: 24 }}>
      {hoja}
    </ScrollView>
  );
}
