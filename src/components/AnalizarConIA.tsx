// «Analizar con IA»: aparte de la búsqueda por voces y opcional. La IA lee solo
// lo que se marcó a favor o en contra. Es el único lugar del apartado Fuentes
// que consume IA.
import { Text, View } from 'react-native';

import { cuantasElegidas } from '@/lib/porVoces';
import type { FuenteProblema, ModeloAnalisis } from '@/lib/tipos';

import { color, radio } from './tema';
import { Boton, TextoSuave } from './ui';

export function AnalizarConIA({
  fuentes,
  armando,
  margen,
  onAnalizar,
  onBuscarTodo,
}: {
  fuentes: FuenteProblema[];
  /** La IA está trabajando en este problema. */
  armando: boolean;
  margen: number;
  onAnalizar: (modelo: ModeloAnalisis) => void;
  onBuscarTodo: () => void;
}) {
  const n = cuantasElegidas(fuentes);
  return (
    <View style={{ margin: margen, padding: 14, gap: 8, alignItems: 'flex-start', backgroundColor: color.primarioSuave, borderRadius: radio.medio }}>
      <Text accessibilityRole="header" style={{ fontSize: 17, lineHeight: 23, fontWeight: '700', color: color.texto }}>
        Asistencia con IA (opcional)
      </Text>
      <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>
        {n === 0
          ? 'Marcá a favor o en contra las fuentes que quieras que lea la IA.'
          : `La IA va a leer solo ${n === 1 ? 'la fuente que elegiste' : `las ${n} fuentes que elegiste`}. Con eso propone la estrategia, los riesgos y el plazo.`}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Boton titulo="Analizar con IA" variante="secundario" deshabilitado={n === 0 || armando} onPress={() => onAnalizar('haiku')} />
        <Boton titulo="Analizar con Sonnet" variante="texto" deshabilitado={n === 0 || armando} onPress={() => onAnalizar('sonnet')} />
      </View>
      <TextoSuave chico>Usa el cupo de IA de tu cuenta. Sonnet es un modelo más potente y más caro: sirve para los casos difíciles.</TextoSuave>
      <Boton titulo="Prefiero que la IA busque todo" variante="texto" chico deshabilitado={armando} onPress={onBuscarTodo} />
    </View>
  );
}
