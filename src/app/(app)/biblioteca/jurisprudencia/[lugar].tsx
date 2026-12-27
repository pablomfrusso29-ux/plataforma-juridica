import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Cargando, Fila, Lista, Pantalla, TextoSuave } from '@/components/ui';
import { listarFallosCitados } from '@/lib/biblioteca';
import { LUGARES as LUGARES_DE_LA_PRUEBA, veoLaPrueba, type Lugar as LugarDeLaPrueba } from '@/lib/fallosPrueba';
import { formatoCorto } from '@/lib/fechas';
import { NOMBRE_CORTO, type Lugar } from '@/lib/gruposNormas';
import { useCarga } from '@/lib/useCarga';

/** Los fallos de la justicia federal o de una provincia. */
export default function FallosDeUnLugar() {
  const { lugar } = useLocalSearchParams<{ lugar: Lugar | 'otras' }>();
  const { datos, error, cargando } = useCarga(listarFallosCitados);
  const { datos: enPrueba } = useCarga(veoLaPrueba);
  const nombre = lugar === 'otras' ? 'otras provincias' : lugar === 'nacion' ? 'la justicia federal y nacional' : NOMBRE_CORTO[lugar];
  const lista = (datos ?? []).filter((f) => f.lugar === (lugar === 'otras' ? null : lugar));
  const dePrueba = enPrueba ? LUGARES_DE_LA_PRUEBA.find((l: LugarDeLaPrueba) => l === nombre) : undefined;

  return (
    <Pantalla arriba={false} doble titulo={`Fallos de ${nombre}`}>
      {lugar === 'tdf' || dePrueba ? (
        <Lista>
          {lugar === 'tdf' ? (
            <Fila onPress={() => router.push('/biblioteca/fallos')}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Buscar en el índice del Poder Judicial</Text>
              <TextoSuave chico>Fallos publicados, con sumario propio y enlace oficial.</TextoSuave>
            </Fila>
          ) : null}
          {dePrueba ? (
            <Fila onPress={() => router.push({ pathname: '/biblioteca/fallos-prueba', params: { lugar: dePrueba } })}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Fallos de despido (prueba)</Text>
              <TextoSuave chico>Con su texto completo. Por ahora los ves solo vos.</TextoSuave>
            </Fila>
          ) : null}
        </Lista>
      ) : null}
      {error ? <Aviso texto={`No se pudieron cargar los fallos: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {lista.length > 0 ? (
        <Lista titulo="Citados en las normas">
          {lista.map((f) => (
            <Fila key={f.id} onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: f.id } })}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{f.titulo}</Text>
              {f.fecha ? <TextoSuave chico>{formatoCorto(f.fecha)}</TextoSuave> : null}
            </Fila>
          ))}
        </Lista>
      ) : null}
    </Pantalla>
  );
}
