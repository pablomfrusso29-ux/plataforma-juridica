import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Item, Seccion } from '@/components/secciones';
import { TarjetaProblema } from '@/components/TarjetaProblema';
import { color } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Columnas, Etiqueta, Pantalla, Rotulo, TextoSuave } from '@/components/ui';
import {
  actualizarConsulta,
  analizarConsulta,
  borrarConsulta,
  cambiarEstadoProblema,
  listarEntrevistas,
  listarProblemas,
  obtenerConsulta,
} from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import { NOMBRE_ESTADO_ENTREVISTA, NOMBRE_TIPO_AUDIO, type Consulta, type TipoAudioEntrevista } from '@/lib/tipos';
import { aceptarYAgendar } from '@/lib/useAgendarPlazos';
import { useCarga } from '@/lib/useCarga';

const MINUTOS_REINTENTO = 10;

export default function FichaConsulta() {
  const { clienteId, consultaId } = useLocalSearchParams<{ clienteId: string; consultaId: string }>();
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [consulta, audios, problemas] = await Promise.all([
      obtenerConsulta(consultaId),
      listarEntrevistas({ consultaId }),
      listarProblemas(consultaId),
    ]);
    return { consulta, audios, problemas };
  }, consultaId);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const [ahora, setAhora] = useState(0);
  const [verDescartados, setVerDescartados] = useState(false);

  // Mientras algo se procesa en el servidor, consultar cada 5 segundos.
  const ocupado =
    datos?.consulta?.analisis_estado === 'generando' ||
    (datos?.audios ?? []).some((a) => a.estado === 'transcribiendo' || a.resumen_estado === 'generando');
  useEffect(() => {
    if (!ocupado) return;
    const t = setInterval(() => {
      setAhora(Date.now());
      recargar();
    }, 5000);
    return () => clearInterval(t);
  }, [ocupado, recargar]);

  async function accion(f: () => Promise<unknown>) {
    setErrorAccion(null);
    try {
      await f();
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    } finally {
      await recargar();
    }
  }

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !datos?.consulta) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'La consulta no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }

  const c = datos.consulta;
  const audiosPendientes = datos.audios.filter((a) => a.estado === 'pendiente' || a.estado === 'transcribiendo');
  const hayMaterial = !!c.relato?.trim() || datos.audios.some((a) => a.estado === 'lista');
  const trabado =
    c.analisis_estado === 'generando' &&
    !!c.analisis_iniciado_at &&
    ahora - new Date(c.analisis_iniciado_at).getTime() > MINUTOS_REINTENTO * 60_000;
  const analizando = c.analisis_estado === 'generando' && !trabado;
  const activos = datos.problemas.filter((p) => p.estado !== 'descartado');
  const descartados = datos.problemas.filter((p) => p.estado === 'descartado');

  function subirAudio(tipo: TipoAudioEntrevista) {
    router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]/audio', params: { clienteId, consultaId, tipo } });
  }

  return (
    <Pantalla
      arriba={false}
      doble
      sobre={formatoCorto(c.fecha)}
      titulo={c.titulo}
      acciones={
        datos.problemas.length > 0 ? (
          <Boton
            titulo="Abrir el análisis"
            chico
            onPress={() =>
              router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]/tablero', params: { clienteId, consultaId } })
            }
          />
        ) : null
      }>
      <Stack.Screen options={{ title: 'Consulta' }} />

      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      <Columnas
        proporcion={0.8}
        izquierda={
          <>
            {/* Paso 1: lo que cuenta el cliente */}
            <Seccion titulo="1. Lo que cuenta el cliente">
              {datos.audios.map((a) => (
                <Item key={a.id}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/clientes/[clienteId]/consultas/[consultaId]/entrevistas/[entrevistaId]',
                        params: { clienteId, consultaId, entrevistaId: a.id },
                      })
                    }
                    style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: color.texto }}>
                        {a.tipo_audio === 'audio_cliente' ? '💬' : '🎙'} {a.titulo}
                      </Text>
                      <Etiqueta
                        texto={NOMBRE_ESTADO_ENTREVISTA[a.estado]}
                        tono={a.estado === 'lista' ? 'ok' : a.estado === 'error' ? 'urgente' : 'primario'}
                      />
                    </View>
                    <TextoSuave chico>
                      {formatoCorto(a.fecha_entrevista)} · {NOMBRE_TIPO_AUDIO[a.tipo_audio]}
                    </TextoSuave>
                  </Pressable>
                </Item>
              ))}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Boton titulo="Subir audio del cliente" chico onPress={() => subirAudio('audio_cliente')} />
                <Boton titulo="Subir entrevista" variante="secundario" chico onPress={() => subirAudio('entrevista')} />
              </View>
              <Relato consulta={c} onGuardar={(relato) => accion(() => actualizarConsulta(consultaId, { relato }))} />
            </Seccion>

            <View style={{ marginTop: 16, gap: 6 }}>
              <TextoSuave chico>
                Borrar la consulta elimina sus audios y el análisis. Los casos que ya abriste desde ella quedan.
              </TextoSuave>
              <BotonBorrar
                titulo="Borrar consulta"
                onConfirmar={async () => {
                  try {
                    await borrarConsulta(consultaId);
                    router.back();
                  } catch (e) {
                    setErrorAccion(e instanceof Error ? e.message : String(e));
                  }
                }}
              />
            </View>
          </>
        }
        derecha={
          <>
            {/* Paso 2: análisis */}
            <Seccion titulo="2. Problemas jurídicos y camino sugerido">
              {analizando ? <Aviso tono="primario" texto="Analizando la consulta. Esta pantalla se actualiza sola." /> : null}
              {c.analisis_estado === 'error' && c.analisis_error ? <Aviso texto={c.analisis_error} /> : null}
              {trabado ? <Aviso texto="El análisis tardó demasiado y parece haberse cortado. Podés pedirlo de nuevo." /> : null}
              {c.analisis_resumen ? (
                <Text selectable style={{ fontSize: 15, lineHeight: 23, color: color.texto }}>
                  {c.analisis_resumen}
                </Text>
              ) : null}
              {audiosPendientes.length > 0 ? (
                <TextoSuave>Esperá a que terminen de transcribirse los audios para analizar.</TextoSuave>
              ) : !hayMaterial ? (
                <TextoSuave>Subí un audio o escribí lo que contó el cliente para poder analizar la consulta.</TextoSuave>
              ) : null}
              {!analizando ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Boton
                    titulo={c.analisis_estado ? 'Volver a analizar' : 'Analizar con IA'}
                    variante={c.analisis_estado ? 'secundario' : 'primario'}
                    chico
                    cargando={pidiendo}
                    deshabilitado={audiosPendientes.length > 0 || !hayMaterial}
                    onPress={async () => {
                      setPidiendo(true);
                      await accion(() => analizarConsulta(consultaId));
                      setPidiendo(false);
                    }}
                  />
                  {activos.length === 0 ? (
                    <Boton
                      titulo="Seguir sin IA"
                      variante="secundario"
                      chico
                      onPress={() =>
                        router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]/tablero', params: { clienteId, consultaId } })
                      }
                    />
                  ) : null}
                </View>
              ) : null}
              <TextoSuave chico>
                Análisis hecho con IA a partir de lo que contó el cliente: es una propuesta para que decidas vos. Volver a
                analizar reemplaza los problemas que todavía no decidiste ni empezaste a trabajar.
              </TextoSuave>
            </Seccion>

            {activos.length > 0 ? <Rotulo>Aceptá cada problema para abrir su caso</Rotulo> : null}
            {activos.map((p) => (
              <TarjetaProblema
                key={p.id}
                p={p}
                onCambio={recargar}
                onError={setErrorAccion}
                acciones={
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                    {p.estado === 'aceptado' && p.caso_id ? (
                      <Boton
                        titulo="Ver el caso"
                        chico
                        onPress={() =>
                          router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId: p.caso_id! } })
                        }
                      />
                    ) : (
                      <>
                        <Boton
                          titulo="Abrir caso"
                          chico
                          onPress={() =>
                            accion(async () => {
                              const casoId = await aceptarYAgendar(p);
                              router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]', params: { clienteId, casoId } });
                            })
                          }
                        />
                        <Boton
                          titulo="Descartar"
                          variante="texto"
                          chico
                          onPress={() => accion(() => cambiarEstadoProblema(p.id, 'descartado'))}
                        />
                      </>
                    )}
                  </View>
                }
              />
            ))}

            {descartados.length > 0 ? (
              <Boton
                titulo={verDescartados ? 'Ocultar descartados' : `Ver descartados (${descartados.length})`}
                variante="texto"
                chico
                onPress={() => setVerDescartados(!verDescartados)}
              />
            ) : null}
            {verDescartados
              ? descartados.map((p) => (
                  <TarjetaProblema
                    key={p.id}
                    p={p}
                        onCambio={recargar}
                    onError={setErrorAccion}
                    acciones={
                      <Boton
                        titulo="Volver a proponer"
                        variante="texto"
                        chico
                        onPress={() => accion(() => cambiarEstadoProblema(p.id, 'propuesto'))}
                      />
                    }
                  />
                ))
              : null}

          </>
        }
      />
    </Pantalla>
  );
}

function Relato({ consulta, onGuardar }: { consulta: Consulta; onGuardar: (relato: string | null) => Promise<void> }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(consulta.relato ?? '');
  const [guardando, setGuardando] = useState(false);
  if (!editando) {
    return (
      <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 10 }}>
        {consulta.relato ? (
          <Text selectable style={{ fontSize: 15, lineHeight: 23, color: color.texto }}>
            {consulta.relato}
          </Text>
        ) : null}
        <Boton
          titulo={consulta.relato ? 'Corregir lo escrito' : '+ Escribir lo que contó'}
          variante="texto"
          chico
          onPress={() => setEditando(true)}
        />
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <Campo etiqueta="Lo que cuenta el cliente" value={texto} onChangeText={setTexto} multiline />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Boton
          titulo="Guardar"
          chico
          cargando={guardando}
          onPress={async () => {
            setGuardando(true);
            await onGuardar(texto.trim() || null);
            setGuardando(false);
            setEditando(false);
          }}
        />
        <Boton titulo="Cancelar" variante="texto" chico onPress={() => setEditando(false)} />
      </View>
    </View>
  );
}
