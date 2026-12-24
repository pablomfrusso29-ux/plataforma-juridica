import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';

import { Cronometro } from '@/components/Honorarios';
import { Desplegable, Enlace, FilaNota, FilaVencimiento, FormNota, FormVencimiento, Item, Seccion } from '@/components/secciones';
import { TarjetaProblema } from '@/components/TarjetaProblema';
import { color, radio } from '@/components/tema';
import { Aviso, Boton, BotonBorrar, Campo, Cargando, Columnas, Etiqueta, Pantalla, Selector, TextoSuave } from '@/components/ui';
import {
  agregarNota,
  agregarTarea,
  agregarVencimiento,
  borrarCaso,
  borrarNota,
  borrarTarea,
  borrarVencimiento,
  cambiarEtapa,
  cronometroEnMarcha,
  detalleCaso,
  fuentesDeCaso,
  marcarTarea,
  marcarVencimiento,
  obtenerCaso,
} from '@/lib/datos';
import { formatoCorto, hoyISO, leerFecha } from '@/lib/fechas';
import {
  NOMBRE_ESTADO_ENTREVISTA,
  NOMBRE_ETAPA,
  NOMBRE_RESULTADO,
  NOMBRE_TIPO_AUDIO,
  NOMBRE_TIPO_EXPEDIENTE,
  NOMBRE_TIPO_FUENTE,
  opciones,
  type EtapaCaso,
  type ResultadoCaso,
  type TipoAudioEntrevista,
} from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

const ETAPAS = Object.keys(NOMBRE_ETAPA) as EtapaCaso[];

export default function FichaCaso() {
  const { clienteId, casoId } = useLocalSearchParams<{ clienteId: string; casoId: string }>();
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [caso, detalle, cronometro, fuentes] = await Promise.all([
      obtenerCaso(casoId),
      detalleCaso(casoId),
      cronometroEnMarcha(),
      fuentesDeCaso(casoId),
    ]);
    return { caso, ...detalle, cronometro, fuentes };
  }, casoId);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [cerrando, setCerrando] = useState(false);
  const [ahora, setAhora] = useState(0);
  const buscando = datos?.problema?.fuentes_estado === 'buscando';
  useEffect(() => {
    if (!buscando) return;
    const t = setInterval(() => {
      setAhora(Date.now());
      recargar();
    }, 5000);
    return () => clearInterval(t);
  }, [buscando, recargar]);

  async function accion(f: () => Promise<unknown>) {
    setErrorAccion(null);
    try {
      await f();
      await recargar();
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    }
  }

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !datos?.caso) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'El caso no existe o no tenés acceso.'} />
      </Pantalla>
    );
  }

  const caso = datos.caso;
  const hoy = hoyISO();
  const proximo = datos.vencimientos.find((v) => !v.cumplido);
  const numeroExp = new Map(datos.expedientes.map((e) => [e.id, e.numero ? `Exp. ${e.numero}` : 'Expediente']));

  function subirAudio(tipo: TipoAudioEntrevista) {
    router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/audio', params: { clienteId, casoId, tipo } });
  }

  return (
    <Pantalla
      arriba={false}
      doble
      titulo={caso.titulo}
      sobre={
        caso.clientes ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.navigate({ pathname: '/clientes/[clienteId]', params: { clienteId: caso.cliente_id } })}>
            <Text style={{ fontSize: 14, color: color.primario, fontWeight: '600' }}>{caso.clientes.nombre}</Text>
          </Pressable>
        ) : null
      }
      detalle={
        <View style={{ gap: 6 }}>
          <TextoSuave>
            {[caso.materia, caso.contraparte && `Frente a ${caso.contraparte}`, `Desde ${formatoCorto(caso.fecha_inicio)}`]
              .filter(Boolean)
              .join(' · ')}
          </TextoSuave>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {proximo && proximo.fecha <= hoy ? (
              <Etiqueta texto={proximo.fecha < hoy ? 'Plazo vencido' : 'Plazo vence hoy'} tono="urgente" />
            ) : null}
            {caso.resultado ? <Etiqueta texto={NOMBRE_RESULTADO[caso.resultado]} tono="ok" /> : null}
          </View>
          {caso.descripcion ? <Text style={{ fontSize: 14, lineHeight: 20, color: color.texto }}>{caso.descripcion}</Text> : null}
          {caso.resultado_detalle ? <TextoSuave>{caso.resultado_detalle}</TextoSuave> : null}
        </View>
      }
      acciones={
        <>
          <Boton
            titulo="Editar datos"
            variante="secundario"
            chico
            onPress={() => router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/editar', params: { clienteId, casoId } })}
          />
          <Boton
            titulo="Analizar un caso"
            chico
            onPress={() => router.push({ pathname: '/clientes/analizar', params: { clienteId, casoId } })}
          />
        </>
      }>
      <Stack.Screen options={{ title: 'Caso' }} />

      {errorAccion ? <Aviso texto={errorAccion} /> : null}

      <Columnas
        proporcion={1.2}
        izquierda={
          <>
            {/* Etapa */}
            <Seccion titulo="Etapa">
              <Etapas
                actual={caso.etapa}
                onElegir={(e) => {
                  if (e === caso.etapa) return;
                  if (e === 'cerrado') setCerrando(true);
                  else {
                    setCerrando(false);
                    accion(() => cambiarEtapa(casoId, e));
                  }
                }}
              />
              {caso.etapa === 'cerrado' && caso.fecha_cierre ? (
                <TextoSuave chico>Cerrado el {formatoCorto(caso.fecha_cierre)}. Tocá otra etapa para reabrirlo.</TextoSuave>
              ) : null}
              {cerrando ? (
                <FormCierre
                  onCancelar={() => setCerrando(false)}
                  onCerrar={async (c) => {
                    await accion(() => cambiarEtapa(casoId, 'cerrado', c));
                    setCerrando(false);
                  }}
                />
              ) : null}
            </Seccion>

            <Seccion titulo="Tiempo">
              <Cronometro
                clienteId={clienteId}
                casoId={casoId}
                enMarcha={datos.cronometro?.cliente_id === clienteId ? datos.cronometro : null}
                onCambio={recargar}
              />
              <Enlace
                texto="Ver honorarios y tiempo del cliente"
                onPress={() => router.push({ pathname: '/clientes/[clienteId]/honorarios', params: { clienteId } })}
              />
            </Seccion>

            {/* Tareas */}
            <Seccion titulo="Próximos pasos">
              {datos.tareas.length === 0 ? <TextoSuave>Sin tareas pendientes.</TextoSuave> : null}
              {datos.tareas.map((t) => (
                <Item key={t.id}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Switch value={t.hecha} onValueChange={(h) => accion(() => marcarTarea(t.id, h))} accessibilityLabel="Hecha" />
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 14,
                        color: t.hecha ? color.textoSuave : color.texto,
                        textDecorationLine: t.hecha ? 'line-through' : 'none',
                      }}>
                      {t.titulo}
                    </Text>
                    <BotonBorrar onConfirmar={() => accion(() => borrarTarea(t.id))} />
                  </View>
                </Item>
              ))}
              <FormTarea onAgregar={(titulo) => accion(() => agregarTarea(casoId, titulo))} />
            </Seccion>

            {/* Vencimientos */}
            <Seccion titulo="Vencimientos" urgente={!!proximo && proximo.fecha <= hoy}>
              {datos.vencimientos.length === 0 ? (
                <TextoSuave>Sin vencimientos. También sirven para la negociación: carta documento, audiencia de mediación…</TextoSuave>
              ) : null}
              {datos.vencimientos.map((v) => (
                <FilaVencimiento
                  key={v.id}
                  v={v}
                  detalle={v.expediente_id ? numeroExp.get(v.expediente_id) : null}
                  onMarcar={(c) => accion(() => marcarVencimiento(v.id, c))}
                  onBorrar={() => accion(() => borrarVencimiento(v.id))}
                />
              ))}
              <FormVencimiento onAgregar={(titulo, fecha) => accion(() => agregarVencimiento({ caso_id: casoId, titulo, fecha }))} />
              <Boton
                titulo="Calcular un plazo"
                variante="secundario"
                chico
                onPress={() => router.push({ pathname: '/plazos', params: { caso: casoId } })}
              />
            </Seccion>

            {/* Audios y entrevistas */}
            <Seccion titulo="Audios y entrevistas">
              {datos.entrevistas.length === 0 ? (
                <TextoSuave>
                  Subí el audio de WhatsApp en el que el cliente cuenta su problema, o la grabación de la entrevista. Se transcribe
                  y se resume solo.
                </TextoSuave>
              ) : null}
              {datos.entrevistas.map((en) => (
                <Item key={en.id}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/clientes/[clienteId]/casos/[casoId]/entrevistas/[entrevistaId]',
                        params: { clienteId, casoId, entrevistaId: en.id },
                      })
                    }
                    style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: color.texto }}>
                        {en.tipo_audio === 'audio_cliente' ? '💬' : '🎙'} {en.titulo}
                      </Text>
                      <Etiqueta
                        texto={NOMBRE_ESTADO_ENTREVISTA[en.estado]}
                        tono={en.estado === 'lista' ? 'ok' : en.estado === 'error' ? 'urgente' : 'primario'}
                      />
                    </View>
                    <TextoSuave chico>
                      {formatoCorto(en.fecha_entrevista)} · {NOMBRE_TIPO_AUDIO[en.tipo_audio]}
                    </TextoSuave>
                    {en.apuntes || en.resumen || en.transcripcion ? (
                      <Text numberOfLines={2} style={{ fontSize: 13, color: color.textoSuave }}>
                        {en.apuntes || en.resumen || en.transcripcion}
                      </Text>
                    ) : null}
                  </Pressable>
                </Item>
              ))}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Boton titulo="Subir audio del cliente" chico onPress={() => subirAudio('audio_cliente')} />
                <Boton titulo="Subir entrevista" variante="secundario" chico onPress={() => subirAudio('entrevista')} />
              </View>
            </Seccion>

          </>
        }
        derecha={
          <>
            {/* Fuentes de la biblioteca vinculadas al caso */}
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

            {/* Análisis de la consulta de la que nació el caso */}
            {datos.problema ? (
              <>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: color.texto }}>Análisis de la consulta</Text>
                  {caso.consulta_id ? (
                    <Boton
                      titulo="Ver la consulta"
                      variante="texto"
                      chico
                      onPress={() =>
                        router.push({
                          pathname: '/clientes/[clienteId]/consultas/[consultaId]',
                          params: { clienteId, consultaId: caso.consulta_id! },
                        })
                      }
                    />
                  ) : null}
                </View>
                <TarjetaProblema p={datos.problema} ahora={ahora} onCambio={recargar} onError={setErrorAccion} />
              </>
            ) : null}

            {/* Expedientes */}
            <Seccion titulo="Expedientes">
              {datos.expedientes.length === 0 ? (
                <TextoSuave>Todavía no hay expediente. Se agrega cuando el caso va a juicio o a un trámite administrativo.</TextoSuave>
              ) : null}
              {datos.expedientes.map((e) => (
                <Item key={e.id}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]',
                        params: { clienteId, casoId, id: e.id },
                      })
                    }
                    style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
                    <Text style={{ fontSize: 14, fontWeight: '500', color: color.texto }}>📁 {e.caratula}</Text>
                    <TextoSuave chico>
                      {[NOMBRE_TIPO_EXPEDIENTE[e.tipo], e.organismo, e.numero && `Exp. ${e.numero}`, e.estado === 'archivado' && 'Archivado']
                        .filter(Boolean)
                        .join(' · ')}
                    </TextoSuave>
                  </Pressable>
                </Item>
              ))}
              <Enlace
                texto="+ Agregar expediente"
                onPress={() =>
                  router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/nuevo', params: { clienteId, casoId } })
                }
              />
            </Seccion>

            {/* Notas */}
            <Seccion titulo="Notas">
              <FormNota onAgregar={(t) => accion(() => agregarNota(casoId, t))} />
              {datos.notas.map((n) => (
                <FilaNota key={n.id} n={n} onBorrar={() => accion(() => borrarNota(n.id))} />
              ))}
            </Seccion>

            <View style={{ marginTop: 16, gap: 6 }}>
              <TextoSuave chico>Borrar el caso elimina también sus expedientes, vencimientos, notas, audios y archivos.</TextoSuave>
              <BotonBorrar
                titulo="Borrar caso"
                onConfirmar={async () => {
                  try {
                    await borrarCaso(casoId);
                    router.back();
                  } catch (e) {
                    setErrorAccion(e instanceof Error ? e.message : String(e));
                  }
                }}
              />
            </View>
          </>
        }
      />

    </Pantalla>
  );
}

/** Etapas en fila: las anteriores a la actual se ven como recorridas. */
function Etapas({ actual, onElegir }: { actual: EtapaCaso; onElegir: (e: EtapaCaso) => void }) {
  const iActual = ETAPAS.indexOf(actual);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {ETAPAS.map((e, i) => {
        const activa = e === actual;
        const pasada = i < iActual && actual !== 'cerrado';
        return (
          <Pressable
            key={e}
            accessibilityRole="radio"
            accessibilityState={{ selected: activa }}
            onPress={() => onElegir(e)}
            style={{
              borderRadius: radio.chico,
              borderWidth: 1,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderColor: activa ? color.primario : color.bordeFuerte,
              backgroundColor: activa ? color.primario : pasada ? color.primarioSuave : color.superficie,
            }}>
            <Text
              style={{
                fontSize: 13,
                fontWeight: activa ? '700' : '500',
                color: activa ? '#FFFFFF' : pasada ? color.primario : color.texto,
              }}>
              {pasada ? '✓ ' : ''}
              {NOMBRE_ETAPA[e]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function FormCierre({
  onCerrar,
  onCancelar,
}: {
  onCerrar: (c: { resultado: ResultadoCaso; detalle: string | null; fecha: string }) => Promise<void>;
  onCancelar: () => void;
}) {
  const [resultado, setResultado] = useState<ResultadoCaso | null>(null);
  const [detalle, setDetalle] = useState('');
  const [fecha, setFecha] = useState(formatoCorto(hoyISO()));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <View style={{ gap: 10, backgroundColor: color.neutroSuave, borderRadius: radio.chico, padding: 12 }}>
      <Selector etiqueta="¿Cómo terminó?" opciones={opciones(NOMBRE_RESULTADO)} valor={resultado} onCambio={setResultado} />
      <Campo
        etiqueta="Detalle (opcional)"
        value={detalle}
        onChangeText={setDetalle}
        multiline
        placeholder="Ej.: acuerdo por el 80 % del reclamo, en tres cuotas"
      />
      <Campo
        etiqueta="Fecha de cierre"
        value={fecha}
        onChangeText={setFecha}
        placeholder="dd/mm/aaaa"
        keyboardType="numbers-and-punctuation"
      />
      {error ? <Aviso texto={error} /> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Boton
          titulo="Cerrar caso"
          chico
          cargando={guardando}
          onPress={async () => {
            if (!resultado) return setError('Elegí cómo terminó el caso.');
            const iso = leerFecha(fecha);
            if (!iso) return setError('La fecha no es válida. Usá dd/mm/aaaa.');
            setGuardando(true);
            await onCerrar({ resultado, detalle: detalle.trim() || null, fecha: iso });
            setGuardando(false);
          }}
        />
        <Boton titulo="Cancelar" variante="texto" chico onPress={onCancelar} />
      </View>
      <TextoSuave chico>Al cerrar el caso, sus expedientes pasan a archivados.</TextoSuave>
    </View>
  );
}

function FormTarea({ onAgregar }: { onAgregar: (titulo: string) => Promise<void> }) {
  const [titulo, setTitulo] = useState('');
  const [guardando, setGuardando] = useState(false);
  return (
    <Desplegable titulo="Agregar tarea">
      {(cerrar) => (
        <>
          <Campo etiqueta="Qué hay que hacer" value={titulo} onChangeText={setTitulo} placeholder="Ej.: Pedir los recibos de sueldo" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Agregar"
              chico
              cargando={guardando}
              deshabilitado={!titulo.trim()}
              onPress={async () => {
                setGuardando(true);
                await onAgregar(titulo.trim());
                setGuardando(false);
                setTitulo('');
                cerrar();
              }}
            />
            <Boton titulo="Cancelar" variante="texto" chico onPress={cerrar} />
          </View>
        </>
      )}
    </Desplegable>
  );
}
