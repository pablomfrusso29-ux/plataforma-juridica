// Pestaña «Análisis» del caso: el problema jurídico y las fuentes que lo sostienen.
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Enlace, Item, Seccion } from '@/components/secciones';
import { TarjetaProblema } from '@/components/TarjetaProblema';
import { color } from '@/components/tema';
import { Boton, Columnas, Etiqueta, TextoSuave } from '@/components/ui';
import { NOMBRE_TIPO_FUENTE } from '@/lib/tipos';

import type { DatosFicha } from './tipos';

export function Analisis({
  datos,
  ahora,
  recargar,
  onError,
}: {
  datos: DatosFicha;
  ahora: number;
  recargar: () => Promise<void>;
  onError: (e: string) => void;
}) {
  const { caso, problema } = datos;
  const clienteId = caso.cliente_id;
  const consultaId = caso.consulta_id ?? problema?.consulta_id;
  const analizar = () => router.push({ pathname: '/clientes/analizar', params: { clienteId, casoId: caso.id } });

  return (
    <Columnas
      proporcion={1.4}
      izquierda={
        <>
          {problema && consultaId ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Boton
                titulo="Abrir el tablero de análisis"
                chico
                onPress={() =>
                  router.push({
                    pathname: '/clientes/[clienteId]/consultas/[consultaId]/tablero',
                    params: { clienteId, consultaId },
                  })
                }
              />
              <Boton
                titulo="Ver la consulta"
                variante="secundario"
                chico
                onPress={() =>
                  router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId } })
                }
              />
              <Boton titulo="Analizar de nuevo" variante="secundario" chico onPress={analizar} />
            </View>
          ) : (
            <Seccion titulo="Sin análisis todavía">
              <TextoSuave>
                Contá el caso por escrito, por voz o con una entrevista, y sumá documentos. El análisis propone el problema
                jurídico, el camino y las fuentes para que los revises.
              </TextoSuave>
              <Boton titulo="Analizar un caso" chico onPress={analizar} />
            </Seccion>
          )}
          {problema ? <TarjetaProblema p={problema} ahora={ahora} onCambio={recargar} onError={onError} /> : null}
        </>
      }
      derecha={
        <Seccion titulo="Normas y fallos">
          {datos.fuentes.length === 0 ? (
            <TextoSuave>
              Desde la Biblioteca podés vincular a este caso las normas, fallos y dictámenes que vas a usar.
            </TextoSuave>
          ) : null}
          {datos.fuentes.map((cf) =>
            cf.fuentes ? (
              <Item key={cf.id}>
                <Pressable
                  accessibilityRole="link"
                  onPress={() => router.navigate({ pathname: '/biblioteca/mias/[fuenteId]', params: { fuenteId: cf.fuentes!.id } })}
                  style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    <Etiqueta texto={NOMBRE_TIPO_FUENTE[cf.fuentes.tipo]} />
                    {cf.fuentes.verificada ? <Etiqueta texto="Cotejada" tono="ok" /> : <Etiqueta texto="Sin cotejar" />}
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: color.texto }}>{cf.fuentes.titulo}</Text>
                  {cf.nota ? <TextoSuave chico>{cf.nota}</TextoSuave> : null}
                </Pressable>
              </Item>
            ) : null,
          )}
          <Enlace texto="Ir a la biblioteca" onPress={() => router.navigate('/biblioteca')} />
        </Seccion>
      }
    />
  );
}
