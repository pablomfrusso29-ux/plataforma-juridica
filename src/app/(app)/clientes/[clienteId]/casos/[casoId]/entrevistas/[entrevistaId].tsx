import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { color } from '@/components/tema';
import {
  Aviso,
  Boton,
  BotonBorrar,
  Campo,
  Cargando,
  Columnas,
  Etiqueta,
  Pantalla,
  Subtitulo,
  Tarjeta,
  TextoSuave,
} from '@/components/ui';
import {
  borrarEntrevista,
  enlaceAudio,
  guardarEntrevista,
  obtenerEntrevista,
  resumirEntrevista,
  transcribirEntrevista,
} from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import { NOMBRE_ESTADO_ENTREVISTA, NOMBRE_TIPO_AUDIO, type Entrevista } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';
import { GASTOS } from '@/lib/saldoIA';
import { confirmarGasto } from '@/lib/useSaldoIA';

/** Si sigue "transcribiendo" pasado este tiempo, se ofrece reintentar (igual que en el servidor). */
const MINUTOS_REINTENTO = 10;

function duracion(seg: number | null) {
  if (!seg) return '';
  const m = Math.round(seg / 60);
  return m < 1 ? 'menos de 1 min' : `${m} min`;
}

export default function FichaEntrevista() {
  const { clienteId, entrevistaId, aviso } = useLocalSearchParams<{
    clienteId: string;
    entrevistaId: string;
    aviso?: string;
  }>();
  const { datos: e, error, cargando, recargar } = useCarga(() => obtenerEntrevista(entrevistaId), entrevistaId);
  const [errorAccion, setErrorAccion] = useState<string | null>(aviso ?? null);
  const [reintentando, setReintentando] = useState(false);
  // Hora de la última consulta, para saber si la transcripción quedó trabada.
  const [ahora, setAhora] = useState(0);

  // Mientras transcribe o resume, consultar cada 5 segundos.
  const ocupado = e?.estado === 'transcribiendo' || e?.resumen_estado === 'generando';
  useEffect(() => {
    if (!ocupado) return;
    const t = setInterval(() => {
      setAhora(Date.now());
      recargar();
    }, 5000);
    return () => clearInterval(t);
  }, [ocupado, recargar]);

  if (cargando && !e) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error} />
      </Pantalla>
    );
  }
  if (!e) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto="El audio no existe o no tenés acceso." />
      </Pantalla>
    );
  }

  const trabada =
    e.estado === 'transcribiendo' &&
    !!e.transcripcion_iniciada_at &&
    ahora - new Date(e.transcripcion_iniciada_at).getTime() > MINUTOS_REINTENTO * 60_000;
  const puedeTranscribir = e.estado === 'pendiente' || e.estado === 'error' || trabada;

  async function reintentar() {
    if (!(await confirmarGasto(GASTOS.audioConResumen))) return;
    setErrorAccion(null);
    setReintentando(true);
    try {
      await transcribirEntrevista(entrevistaId);
    } catch (err) {
      setErrorAccion(err instanceof Error ? err.message : String(err));
    } finally {
      setReintentando(false);
      await recargar();
    }
  }

  return (
    <Pantalla
      arriba={false}
      doble
      titulo={e.titulo}
      sobre={[
        formatoCorto(e.fecha_entrevista),
        NOMBRE_TIPO_AUDIO[e.tipo_audio],
        e.duracion_segundos && duracion(e.duracion_segundos),
      ]
        .filter(Boolean)
        .join(' · ')}
      detalle={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Etiqueta
            texto={NOMBRE_ESTADO_ENTREVISTA[e.estado]}
            tono={e.estado === 'lista' ? 'ok' : e.estado === 'error' ? 'urgente' : 'primario'}
          />
          <Etiqueta texto={`Consentimiento del cliente: ${formatoCorto(e.consentimiento_fecha)}`} />
        </View>
      }
      acciones={
        <>
          <Boton
            titulo="Escuchar audio"
            variante="secundario"
            chico
            onPress={async () => {
              try {
                await Linking.openURL(await enlaceAudio(e.storage_path));
              } catch (err) {
                setErrorAccion(err instanceof Error ? err.message : String(err));
              }
            }}
          />
          {puedeTranscribir ? (
            <Boton
              titulo={e.estado === 'pendiente' ? 'Transcribir' : 'Reintentar transcripción'}
              chico
              cargando={reintentando}
              onPress={reintentar}
            />
          ) : null}
        </>
      }>
      <Stack.Screen options={{ title: e.tipo_audio === 'audio_cliente' ? 'Audio del cliente' : 'Entrevista' }} />

      {errorAccion ? <Aviso texto={errorAccion} /> : null}
      {e.estado === 'error' && e.error_mensaje ? <Aviso texto={e.error_mensaje} /> : null}
      {e.estado === 'transcribiendo' && !trabada ? (
        <Aviso tono="primario" texto="Transcribiendo el audio. Esta pantalla se actualiza sola." />
      ) : null}
      {trabada ? <Aviso texto="La transcripción tardó demasiado y parece haberse cortado. Podés reintentarla." /> : null}

      <Columnas
        proporcion={1.2}
        izquierda={
          <>
            {e.estado === 'lista' || e.transcripcion ? (
              <Transcripcion entrevista={e} onError={setErrorAccion} onGuardado={recargar} />
            ) : null}
          </>
        }
        derecha={
          <>
            {e.estado === 'lista' ? (
              <Resumen entrevista={e} ahora={ahora} onError={setErrorAccion} onGuardado={recargar} />
            ) : null}

            <Apuntes entrevista={e} onError={setErrorAccion} onGuardado={recargar} />

            <View style={{ marginTop: 16, gap: 6 }}>
              <TextoSuave chico>Borrar la entrevista elimina también el audio y la transcripción.</TextoSuave>
              <BotonBorrar
                titulo="Borrar entrevista"
                onConfirmar={async () => {
                  try {
                    await borrarEntrevista(e);
                    if (router.canGoBack()) router.back();
                    else router.replace({ pathname: '/clientes/[clienteId]', params: { clienteId } });
                  } catch (err) {
                    setErrorAccion(err instanceof Error ? err.message : String(err));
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

type PropsSeccion = { entrevista: Entrevista; onError: (e: string) => void; onGuardado: () => Promise<void> };

function Apuntes({ entrevista, onError, onGuardado }: PropsSeccion) {
  const [texto, setTexto] = useState(entrevista.apuntes ?? '');
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const cambio = texto.trim() !== (entrevista.apuntes ?? '').trim();
  return (
    <Tarjeta style={{ gap: 10 }}>
      <Subtitulo>Apuntes</Subtitulo>
      <Campo
        etiqueta="Lo importante de la entrevista"
        value={texto}
        onChangeText={(t) => {
          setTexto(t);
          setGuardado(false);
        }}
        multiline
        placeholder="Hechos, documentos que tiene que traer el cliente, próximos pasos…"
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Boton
          titulo="Guardar apuntes"
          chico
          cargando={guardando}
          deshabilitado={!cambio}
          onPress={async () => {
            setGuardando(true);
            try {
              await guardarEntrevista(entrevista.id, { apuntes: texto.trim() || null });
              await onGuardado();
              setGuardado(true);
            } catch (err) {
              onError(err instanceof Error ? err.message : String(err));
            } finally {
              setGuardando(false);
            }
          }}
        />
        {guardado && !cambio ? <TextoSuave chico>Guardado</TextoSuave> : null}
      </View>
    </Tarjeta>
  );
}

function Resumen({ entrevista: e, ahora, onError, onGuardado }: PropsSeccion & { ahora: number }) {
  const [pidiendo, setPidiendo] = useState(false);
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(e.resumen ?? '');
  const [guardando, setGuardando] = useState(false);
  const trabado =
    e.resumen_estado === 'generando' &&
    !!e.resumen_iniciado_at &&
    ahora - new Date(e.resumen_iniciado_at).getTime() > MINUTOS_REINTENTO * 60_000;
  const generando = e.resumen_estado === 'generando' && !trabado;

  async function pedir() {
    if (!(await confirmarGasto(GASTOS.resumen))) return;
    setPidiendo(true);
    try {
      await resumirEntrevista(e.id);
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setPidiendo(false);
      await onGuardado();
    }
  }

  return (
    <Tarjeta style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Subtitulo>Resumen</Subtitulo>
        {e.resumen && !editando && !generando ? (
          <Boton titulo="Corregir" variante="suave" chico onPress={() => setEditando(true)} />
        ) : null}
      </View>

      {generando ? <Aviso tono="primario" texto="Armando el resumen con IA. Esta pantalla se actualiza sola." /> : null}
      {e.resumen_estado === 'error' && e.resumen_error ? <Aviso texto={e.resumen_error} /> : null}
      {trabado ? <Aviso texto="El resumen tardó demasiado y parece haberse cortado. Podés pedirlo de nuevo." /> : null}

      {editando ? (
        <>
          <Campo etiqueta="Texto" value={texto} onChangeText={setTexto} multiline />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Guardar"
              chico
              cargando={guardando}
              onPress={async () => {
                setGuardando(true);
                try {
                  await guardarEntrevista(e.id, { resumen: texto });
                  await onGuardado();
                  setEditando(false);
                } catch (err) {
                  onError(err instanceof Error ? err.message : String(err));
                } finally {
                  setGuardando(false);
                }
              }}
            />
            <Boton
              titulo="Cancelar"
              variante="suave"
              chico
              onPress={() => {
                setTexto(e.resumen ?? '');
                setEditando(false);
              }}
            />
          </View>
        </>
      ) : e.resumen ? (
        <Text selectable style={{ fontSize: 14, lineHeight: 21, color: color.texto }}>
          {e.resumen}
        </Text>
      ) : !generando ? (
        <TextoSuave>Todavía no hay resumen de esta entrevista.</TextoSuave>
      ) : null}

      {!generando && !editando ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton
            titulo={e.resumen ? 'Volver a generar' : 'Generar resumen'}
            variante={e.resumen ? 'secundario' : 'primario'}
            chico
            cargando={pidiendo}
            onPress={pedir}
          />
        </View>
      ) : null}
      <TextoSuave chico>
        Resumen hecho con IA a partir de la transcripción: puede omitir o confundir datos. Revisalo antes de usarlo.
      </TextoSuave>
    </Tarjeta>
  );
}

function Transcripcion({ entrevista, onError, onGuardado }: PropsSeccion) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(entrevista.transcripcion ?? '');
  const [guardando, setGuardando] = useState(false);

  return (
    <Tarjeta style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Subtitulo>Transcripción</Subtitulo>
        {!editando ? <Boton titulo="Corregir" variante="suave" chico onPress={() => setEditando(true)} /> : null}
      </View>
      {editando ? (
        <>
          <Campo etiqueta="Texto" value={texto} onChangeText={setTexto} multiline />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Boton
              titulo="Guardar"
              chico
              cargando={guardando}
              onPress={async () => {
                setGuardando(true);
                try {
                  await guardarEntrevista(entrevista.id, { transcripcion: texto });
                  await onGuardado();
                  setEditando(false);
                } catch (err) {
                  onError(err instanceof Error ? err.message : String(err));
                } finally {
                  setGuardando(false);
                }
              }}
            />
            <Boton
              titulo="Cancelar"
              variante="suave"
              chico
              onPress={() => {
                setTexto(entrevista.transcripcion ?? '');
                setEditando(false);
              }}
            />
          </View>
        </>
      ) : (
        <Text selectable style={{ fontSize: 14, lineHeight: 21, color: color.texto }}>
          {entrevista.transcripcion}
        </Text>
      )}
      <TextoSuave chico>
        Transcripción automática: puede tener errores en nombres, números y términos jurídicos. Revisala antes de usarla. Los
        hablantes se numeran en el orden en que aparecen.
      </TextoSuave>
    </Tarjeta>
  );
}
