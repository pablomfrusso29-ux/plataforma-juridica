import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Campo, Cargando, Fila, Lista, Pantalla, TextoSuave } from '@/components/ui';
import { listarNormas } from '@/lib/biblioteca';
import { coincideCon, entender, TITULO_CCYC } from '@/lib/busquedaBiblioteca';
import { AMBITO_TRIBUNALES_NACIONALES, NOMBRE_GRUPO, NOMBRE_LUGAR, normasDe, type Grupo, type Lugar } from '@/lib/gruposNormas';
import { useCarga } from '@/lib/useCarga';

/** Con pocas normas, buscar estorba más de lo que ayuda. */
const MINIMO_PARA_BUSCAR = 12;

/** Las normas de un grupo y una jurisdicción: p. ej. los códigos de Mendoza. */
export default function NormasDelGrupo() {
  const { grupo, lugar } = useLocalSearchParams<{ grupo: Grupo; lugar: Lugar }>();
  const { datos, error, cargando } = useCarga(listarNormas);
  const [busqueda, setBusqueda] = useState('');
  const normas = useMemo(() => normasDe(datos ?? [], grupo, lugar), [datos, grupo, lugar]);
  const lista = useMemo(() => normas.filter((n) => coincideCon(entender(busqueda).palabras, [n.titulo])), [normas, busqueda]);
  const conCivilYComercial =
    grupo === 'codigos' && lugar === 'nacion' && coincideCon(entender(busqueda).palabras, [TITULO_CCYC]);
  const titulo =
    lugar === 'internacional'
      ? 'Convenciones internacionales'
      : lugar === 'nacion'
        ? `${NOMBRE_GRUPO[grupo]} nacionales`
        : `${NOMBRE_GRUPO[grupo]} · ${NOMBRE_LUGAR[lugar]}`;

  return (
    <Pantalla
      arriba={false}
      doble
      titulo={titulo}
      detalle={
        <TextoSuave>
          {grupo === 'leyes' ? 'Las principales, no todas. ' : ''}Cotejá el texto con el Boletín Oficial antes de citar.
        </TextoSuave>
      }>
      <Stack.Screen options={{ title: NOMBRE_GRUPO[grupo] }} />
      {normas.length >= MINIMO_PARA_BUSCAR ? (
        <Campo
          etiqueta="Buscar"
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Número o tema"
          autoCorrect={false}
        />
      ) : null}
      {error ? <Aviso texto={`No se pudieron cargar las normas: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {busqueda ? <TextoSuave chico>{lista.length} de {normas.length} normas</TextoSuave> : null}
      {datos && (lista.length > 0 || conCivilYComercial) ? (
        <Lista>
          {conCivilYComercial ? (
            <Fila onPress={() => router.push({ pathname: '/biblioteca/ccyc/[articulo]', params: { articulo: '1' } })}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{TITULO_CCYC}</Text>
              <TextoSuave chico>Con el comentario de Infojus (ed. 2022), artículo por artículo.</TextoSuave>
            </Fila>
          ) : null}
          {lista.map((n) => (
            <Fila key={n.id} onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: `n-${n.id}` } })}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{n.titulo}</Text>
              {n.ambito === AMBITO_TRIBUNALES_NACIONALES ? (
                <TextoSuave chico>Rige solo en la justicia nacional y federal.</TextoSuave>
              ) : n.sancion ? (
                <TextoSuave chico>Sanción {n.sancion}</TextoSuave>
              ) : null}
            </Fila>
          ))}
        </Lista>
      ) : null}
    </Pantalla>
  );
}
