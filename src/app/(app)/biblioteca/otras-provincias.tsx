import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Campo, Cargando, Fila, Lista, Pantalla, Selector, TextoSuave } from '@/components/ui';
import { listarLeyesDeProvincias } from '@/lib/biblioteca';
import { filtrarLeyes, PROVINCIAS, type Provincia } from '@/lib/leyesProvincias';
import { NOMBRE_JURISDICCION } from '@/lib/portales/portales';
import { useCarga } from '@/lib/useCarga';

/** Leyes principales de Mendoza, Buenos Aires, CABA y Córdoba, con su texto. */
export default function OtrasProvincias() {
  const { datos, error, cargando } = useCarga(listarLeyesDeProvincias);
  const [busqueda, setBusqueda] = useState('');
  const [provincia, setProvincia] = useState<Provincia | null>(null);
  const lista = useMemo(() => filtrarLeyes(datos ?? [], busqueda, provincia), [datos, busqueda, provincia]);

  return (
    <Pantalla
      arriba={false}
      doble
      titulo="Leyes de otras provincias"
      detalle={
        <TextoSuave>
          Las principales de cada jurisdicción, no todas. El texto es el que publica SAIJ en argentina.gob.ar: cotejalo con el
          Boletín Oficial antes de citar.
        </TextoSuave>
      }>
      <Selector<Provincia>
        opciones={PROVINCIAS.map((p) => ({ valor: p, etiqueta: NOMBRE_JURISDICCION[p] }))}
        valor={provincia}
        onCambio={setProvincia}
        permitirVacio
      />
      <Campo
        etiqueta="Buscar"
        value={busqueda}
        onChangeText={setBusqueda}
        placeholder="Número o tema. Ej.: 9001, honorarios"
        autoCorrect={false}
      />
      {error ? <Aviso texto={`No se pudieron cargar las leyes: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {datos ? <TextoSuave chico>{lista.length} de {datos.length} normas</TextoSuave> : null}
      {lista.length > 0 ? (
        <Lista>
          {lista.map((n) => (
            <Fila key={n.id} onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: `n-${n.id}` } })}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{n.titulo}</Text>
              {n.sancion ? <TextoSuave chico>Sanción {n.sancion}</TextoSuave> : null}
            </Fila>
          ))}
        </Lista>
      ) : null}
    </Pantalla>
  );
}
