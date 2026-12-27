import { router } from 'expo-router';
import { Text } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Cargando, Fila, Lista, Pantalla, TextoSuave } from '@/components/ui';
import { AMBITO_TRIBUNALES_NACIONALES, listarCodigosNacionales } from '@/lib/biblioteca';
import { useCarga } from '@/lib/useCarga';

/** Los códigos nacionales vigentes, con su texto por artículo. */
export default function CodigosNacionales() {
  const { datos, error, cargando } = useCarga(listarCodigosNacionales);

  return (
    <Pantalla
      arriba={false}
      doble
      titulo="Códigos nacionales"
      detalle={
        <TextoSuave>
          El texto actualizado es el que publica InfoLEG en argentina.gob.ar: cotejalo con el Boletín Oficial antes de citar.
        </TextoSuave>
      }>
      {error ? <Aviso texto={`No se pudieron cargar los códigos: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {datos ? (
        <Lista>
          <Fila onPress={() => router.push({ pathname: '/biblioteca/ccyc/[articulo]', params: { articulo: '1' } })}>
            <Titulo texto="Código Civil y Comercial de la Nación — Ley 26.994" />
            <TextoSuave chico>Con el comentario de Infojus, artículo por artículo.</TextoSuave>
          </Fila>
          {datos.map((n) => (
            <Fila key={n.id} onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: `n-${n.id}` } })}>
              <Titulo texto={n.titulo} />
              {n.ambito === AMBITO_TRIBUNALES_NACIONALES ? (
                <TextoSuave chico>Rige solo en la justicia nacional y federal.</TextoSuave>
              ) : null}
            </Fila>
          ))}
        </Lista>
      ) : null}
    </Pantalla>
  );
}

function Titulo({ texto }: { texto: string }) {
  return <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{texto}</Text>;
}
