// Cómo se actualizó un crédito laboral: la regla, lo que da cada criterio, qué
// dicen los tribunales de esa provincia y con qué índices está hecho.
import { Linking, View } from 'react-native';

import { Enlace } from '@/components/secciones';
import { TextoSuave } from '@/components/ui';
import { avisoDeFecha, CALCULADORA_BCRA, criterio, CRITERIOS_AL, NORMA_REGIMEN, type Actualizacion, type Regimen } from '@/lib/creditos';
import { formatoCorto } from '@/lib/fechas';
import { pesos } from '@/lib/liquidacion';

import { Negrita, Parrafo, semaforo } from './piezas';

export function Fundamento({ regimen, jurisdiccion }: { regimen: Regimen; jurisdiccion: string }) {
  const c = criterio(regimen, jurisdiccion);
  const discutido = regimen === 'art55';
  return (
    <View style={{ gap: 4 }}>
      <View style={discutido ? { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: semaforo.amarillo.borde, backgroundColor: semaforo.amarillo.fondo } : undefined}>
        <Parrafo tinta={discutido ? semaforo.amarillo.texto : undefined}>
          <Negrita>{NORMA_REGIMEN[regimen]}. </Negrita>
          {c.texto}
        </Parrafo>
      </View>
      {discutido ? <TextoSuave>Criterios controlados el {formatoCorto(CRITERIOS_AL)}. Fijate si hay algo más nuevo.</TextoSuave> : null}
      {[...c.enlaces, ...(discutido ? [CALCULADORA_BCRA] : [])].map((e) => (
        <Enlace key={e.url} texto={e.texto} onPress={() => Linking.openURL(e.url)} />
      ))}
    </View>
  );
}

export function Detalle({ a, hoy }: { a: Actualizacion; hoy: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Parrafo>{a.regla}.</Parrafo>
      {a.detalle.map((x) => (
        <TextoSuave key={x.nombre}>
          {x.nombre}: {pesos(x.monto)}
        </TextoSuave>
      ))}
      <TextoSuave>{avisoDeFecha(a.hasta, hoy)} La inflación se mide con el CER, como en la calculadora oficial.</TextoSuave>
    </View>
  );
}
