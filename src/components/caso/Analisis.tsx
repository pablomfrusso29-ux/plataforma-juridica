// Pestaña «Análisis» del caso: el problema jurídico y las fuentes que lo sostienen.
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Enlace, Item, Seccion } from '@/components/secciones';
import { Bloque, BusquedaGuardada, EtiquetasProblema, FaltaSaber, hayBusquedaGuardada } from '@/components/TarjetaProblema';
import { color } from '@/components/tema';
import { Boton, Columnas, Etiqueta, TextoSuave } from '@/components/ui';
import { estadoDelArgumento } from '@/lib/argumentos';
import { hoyISO } from '@/lib/fechas';
import { loQueSigue, NOMBRE_CUANDO, ordenarQueHacer, pasosEnOrden } from '@/lib/que-hacer';
import { NOMBRE_TIPO_FUENTE } from '@/lib/tipos';

import type { DatosFicha } from './tipos';

export function Analisis({
  datos,
  recargar,
  onError,
}: {
  datos: DatosFicha;
  recargar: () => Promise<void>;
  onError: (e: string) => void;
}) {
  const { caso, problema } = datos;
  const clienteId = caso.cliente_id;
  const consultaId = caso.consulta_id ?? problema?.consulta_id;
  const pasos = problema ? pasosEnOrden(ordenarQueHacer(problema, hoyISO())) : [];
  const analizar = () => router.push({ pathname: '/clientes/analizar', params: { clienteId, casoId: caso.id } });

  return (
    <Columnas
      proporcion={1.4}
      izquierda={
        <>
          {problema && consultaId ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Boton
                titulo="Abrir el análisis"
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
          {problema && !problema.tablero_estado ? (
            <TextoSuave chico>
              Todavía no se armó. Abrilo para buscar normas, dictámenes y fallos por voces, sin usar IA. Después la IA
              analiza los que elijas.
            </TextoSuave>
          ) : null}
          {problema ? (
            <>
              <Seccion titulo="Situación">
                <Text selectable style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>
                  {problema.titulo}
                </Text>
                <EtiquetasProblema p={problema} />
                <Bloque titulo="Qué pasó" texto={problema.hechos} />
                <Bloque titulo="Qué quiere el cliente" texto={problema.pretension} />
                <Bloque titulo="Contraparte" texto={problema.contraparte} />
              </Seccion>
              <Seccion titulo="Estrategia">
                <Bloque titulo="Por qué este camino" texto={problema.por_que_camino} />
                {pasos.length > 0 ? (
                  <View>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: color.textoSuave, paddingBottom: 6 }}>Pasos</Text>
                    {pasos.map(({ paso, cuando }, i) => (
                      <View key={i} style={{ paddingVertical: 4, gap: 4, alignItems: 'flex-start' }}>
                        {cuando === 'ya' || paso.decision ? (
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                            {cuando === 'ya' ? <Etiqueta texto={NOMBRE_CUANDO.ya} tono="urgente" /> : null}
                            {paso.decision && !paso.elegida ? <Etiqueta texto="Decisión" tono="primario" /> : null}
                          </View>
                        ) : null}
                        <Text selectable style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>
                          {i + 1}. {loQueSigue(paso).paso}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </Seccion>
              {datos.argumentos.length > 0 && consultaId ? (
                <Seccion titulo="Argumentos">
                  {datos.argumentos.map((a, i) => {
                    const estado = estadoDelArgumento(a, datos.citas);
                    return (
                      <Item key={a.id}>
                        <Text selectable style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: color.texto }}>
                          {a.titulo.trim() || `Argumento ${i + 1} (sin título)`}
                        </Text>
                        <Etiqueta texto={estado.texto} tono={estado.listo ? 'ok' : 'urgente'} />
                      </Item>
                    );
                  })}
                  <Enlace
                    texto="Abrir la matriz de argumentos"
                    onPress={() =>
                      router.push({
                        pathname: '/clientes/[clienteId]/consultas/[consultaId]/tablero',
                        params: { clienteId, consultaId, apartado: 'argumentos' },
                      })
                    }
                  />
                </Seccion>
              ) : null}
            </>
          ) : null}
        </>
      }
      derecha={
        <>
          {problema?.plazos?.trim() ? (
            <Seccion titulo="Plazos" urgente={problema.urgencia === 'alta'}>
              <Bloque texto={problema.plazos} />
            </Seccion>
          ) : null}
          {problema?.documentos?.trim() ? (
            <Seccion titulo="Documentos">
              <Bloque texto={problema.documentos} />
            </Seccion>
          ) : null}
          {problema?.preguntas?.trim() ? (
            <Seccion titulo="Falta saber">
              <FaltaSaber p={problema} onCambio={recargar} onError={onError} />
            </Seccion>
          ) : null}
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
          {problema && hayBusquedaGuardada(problema) ? (
            <Seccion titulo="Normas y dictámenes ya buscados">
              <BusquedaGuardada p={problema} onError={onError} />
            </Seccion>
          ) : null}
        </>
      }
    />
  );
}
