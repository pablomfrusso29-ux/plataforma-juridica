import { Text, View } from 'react-native';

import { Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { TextoSuave } from '@/components/ui';
import { miCupo, type CupoGrupo } from '@/lib/datos';
import { useCarga } from '@/lib/useCarga';

const NOMBRE: Record<CupoGrupo['grupo'], string> = {
  analisis: 'Análisis y búsquedas de fuentes',
  cedula: 'Cédulas leídas',
  audio: 'Minutos de audio transcriptos',
};

const numero = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

/** Uso de IA del mes y cupo del plan. */
export function SeccionCupo() {
  const { datos } = useCarga(miCupo);
  if (!datos || datos.length === 0) return null;
  const pago = datos.every((d) => d.limite === null);
  return (
    <Seccion titulo="Uso de IA este mes">
      <TextoSuave chico>{pago ? 'Plan pago: sin cupo.' : 'Plan gratuito. El cupo se renueva el primer día de cada mes.'}</TextoSuave>
      {datos.map((d) => {
        const lleno = d.limite !== null && d.queda === 0;
        return (
          <View key={d.grupo} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ fontSize: 14, color: color.texto, flex: 1 }}>{NOMBRE[d.grupo]}</Text>
            <Text style={{ fontSize: 14, fontWeight: '600', color: lleno ? color.urgente : color.texto }}>
              {numero(d.usado)}
              {d.limite !== null ? ` de ${numero(d.limite)}` : ''}
            </Text>
          </View>
        );
      })}
    </Seccion>
  );
}
