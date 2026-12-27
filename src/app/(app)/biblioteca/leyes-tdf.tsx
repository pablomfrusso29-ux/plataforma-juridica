import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text } from 'react-native';

import { abrirAparte } from '@/components/CitaVerificable';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Fila, Lista, Pantalla, Selector, TextoSuave } from '@/components/ui';
import { listarCatalogo } from '@/lib/catalogo';
import { estadoDe, filtrarCatalogo, NOMBRE_ESTADO, nombreDe, type EstadoNorma } from '@/lib/catalogoFiltros';
import { formatoCorto } from '@/lib/fechas';
import { grupoDe } from '@/lib/gruposNormas';
import { useCarga } from '@/lib/useCarga';

const ESTADOS = Object.keys(NOMBRE_ESTADO) as EstadoNorma[];
const POR_PAGINA = 40;

/** Índice de todas las leyes de Tierra del Fuego, con su estado. */
export default function LeyesTdf() {
  const { datos, error, cargando } = useCarga(listarCatalogo);
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState<EstadoNorma | null>(null);
  const [mostrar, setMostrar] = useState(POR_PAGINA);
  // Los códigos y la Constitución que tienen texto van en su propio grupo.
  const leyes = useMemo(() => (datos ?? []).filter((n) => !n.norma_id || grupoDe(n) === 'leyes'), [datos]);
  const lista = useMemo(() => filtrarCatalogo(leyes, busqueda, estado), [leyes, busqueda, estado]);
  const enOtroGrupo = useMemo(
    () => (busqueda.trim() ? filtrarCatalogo((datos ?? []).filter((n) => !leyes.includes(n)), busqueda, estado) : []),
    [datos, leyes, busqueda, estado],
  );

  return (
    <Pantalla
      arriba={false}
      doble
      titulo="Leyes de Tierra del Fuego"
      detalle={
        <TextoSuave>
          Índice de SAIJ (datos abiertos del Ministerio de Justicia). Las leyes territoriales son las anteriores a 1992 y repiten
          números de las provinciales.
        </TextoSuave>
      }>
      <Campo
        etiqueta="Buscar"
        value={busqueda}
        onChangeText={(t) => {
          setBusqueda(t);
          setMostrar(POR_PAGINA);
        }}
        placeholder="Número o tema. Ej.: 141, contrataciones"
        autoCorrect={false}
      />
      <Selector<EstadoNorma>
        opciones={ESTADOS.map((e) => ({ valor: e, etiqueta: NOMBRE_ESTADO[e] }))}
        valor={estado}
        onCambio={(e) => {
          setEstado(e);
          setMostrar(POR_PAGINA);
        }}
        permitirVacio
      />
      {error ? <Aviso texto={`No se pudo cargar el índice: ${error}`} /> : null}
      {cargando && !datos ? <Cargando /> : null}
      {datos ? <TextoSuave chico>{lista.length} de {leyes.length} leyes</TextoSuave> : null}
      {enOtroGrupo.length > 0 ? (
        <Lista titulo="En Códigos y Constituciones">
          {enOtroGrupo.map((n) => (
            <Fila key={n.saij_id} onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: `n-${n.norma_id}` } })}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{nombreDe(n)}</Text>
              <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{n.titulo}</Text>
            </Fila>
          ))}
        </Lista>
      ) : null}
      {lista.length > 0 ? (
        <Lista>
          {lista.slice(0, mostrar).map((n) => (
            <Fila
              key={n.saij_id}
              onPress={() =>
                n.norma_id
                  ? router.push({ pathname: '/biblioteca/[id]', params: { id: `n-${n.norma_id}` } })
                  : abrirAparte(n.url)
              }>
              <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{nombreDe(n)}</Text>
              <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{n.titulo}</Text>
              <Text style={{ fontSize: 13, color: estadoDe(n) === 'derogada' ? color.urgente : color.textoSuave }}>
                {[n.estado, n.sancion && `sanción ${formatoCorto(n.sancion)}`, !n.norma_id && 'abre la página oficial']
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </Fila>
          ))}
        </Lista>
      ) : null}
      {lista.length > mostrar ? (
        <Boton titulo={`Mostrar más (${lista.length - mostrar})`} variante="secundario" onPress={() => setMostrar(mostrar + POR_PAGINA)} />
      ) : null}
    </Pantalla>
  );
}
