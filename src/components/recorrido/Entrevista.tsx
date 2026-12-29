// Paso 1: lo que contó el cliente (grabado, en un audio o escrito) y, cuando la
// IA ya lo leyó, solo las preguntas que quedaron sin responder.
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Grabador, sePuedeGrabar, type Grabacion } from '@/components/Grabador';
import { Item } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Casilla, Etiqueta, TextoSuave, estilos } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { separarPreguntas } from '@/lib/caso';
import { guardarRespuestas, MAX_BYTES_AUDIO, MAX_BYTES_DOCUMENTO, mimeDeAudio, MIMES_DOCUMENTO, subirDocumento, subirEntrevista } from '@/lib/datos';
import { formatoCorto, hoyISO } from '@/lib/fechas';
import type { EstadoFaltaSaber } from '@/lib/respuestas';
import { NOMBRE_ESTADO_ENTREVISTA, type Consulta, type DocumentoConsulta, type Entrevista, type Problema } from '@/lib/tipos';

import { Caja } from './piezas';

type Forma = 'escribir' | 'grabar' | 'subir';
type Audio = { uri: string; nombre: string; mime: string };

export function CargarRelato({
  consulta,
  audios,
  documentos,
  texto,
  onTexto,
  onGuardarTexto,
  recargar,
}: {
  consulta: Consulta;
  audios: Entrevista[];
  documentos: DocumentoConsulta[];
  /** Lo que se está escribiendo; lo guarda la pantalla al salir del campo y antes de seguir. */
  texto: string;
  onTexto: (t: string) => void;
  onGuardarTexto: () => Promise<unknown>;
  recargar: () => Promise<void>;
}) {
  const { sesion } = useAuth();
  const [forma, setForma] = useState<Forma>('escribir');
  const [grabacion, setGrabacion] = useState<Grabacion | null>(null);
  const [archivo, setArchivo] = useState<Audio | null>(null);
  const [consiente, setConsiente] = useState(false);
  const [subiendo, setSubiendo] = useState<'audio' | 'documento' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const audio = forma === 'grabar' ? grabacion : forma === 'subir' ? archivo : null;

  async function subir(que: 'audio' | 'documento', f: () => Promise<void>) {
    setSubiendo(que);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      await recargar();
      setSubiendo(null);
    }
  }

  async function elegirAudio() {
    // Sin filtro de tipo: Safari deja grisados audios comunes.
    const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    const mime = mimeDeAudio(a.name, a.mimeType ?? null);
    if (!mime) return setError('El archivo no parece ser un audio. Usá m4a, mp3, aac, ogg, opus, wav, webm, flac, amr o 3gp.');
    if (a.size && a.size > MAX_BYTES_AUDIO) return setError('El audio pesa más de 50 MB. Probá exportarlo en m4a o mp3 con menor calidad.');
    setError(null);
    setArchivo({ uri: a.uri, nombre: a.name, mime });
  }

  const guardarAudio = (x: Audio) =>
    subir('audio', async () => {
      if (!sesion) throw new Error('La sesión venció. Volvé a ingresar.');
      const hoy = hoyISO();
      const r = await subirEntrevista({
        userId: sesion.user.id,
        consultaId: consulta.id,
        uri: x.uri,
        nombre: x.nombre,
        mime: x.mime,
        titulo: `Entrevista del ${formatoCorto(hoy)}`,
        fechaEntrevista: hoy,
        tipoAudio: forma === 'subir' ? 'audio_cliente' : 'entrevista',
        consentimientoFecha: hoy,
        conResumen: false,
      });
      setGrabacion(null);
      setArchivo(null);
      setForma('escribir');
      if (r.errorTranscripcion) throw new Error(r.errorTranscripcion);
    });

  async function sumarDocumentos() {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: true });
    if (r.canceled || !sesion) return;
    await subir('documento', async () => {
      for (const a of r.assets) {
        if (!MIMES_DOCUMENTO.includes(a.mimeType ?? '')) throw new Error(`«${a.name}»: subí un PDF o una foto en JPG o PNG.`);
        if ((a.size ?? 0) > MAX_BYTES_DOCUMENTO) throw new Error(`«${a.name}» pesa más de 20 MB.`);
        await subirDocumento({ userId: sesion.user.id, consultaId: consulta.id, uri: a.uri, nombre: a.name, mime: a.mimeType! });
      }
    });
  }

  const formas: { id: Forma; titulo: string; detalle: string }[] = [
    ...(sePuedeGrabar() ? [{ id: 'grabar' as const, titulo: 'Grabar la entrevista', detalle: 'Con el micrófono de la computadora.' }] : []),
    { id: 'subir', titulo: 'Subir un audio', detalle: 'De WhatsApp o una grabación que ya tengas.' },
    { id: 'escribir', titulo: 'Escribirlo o pegarlo', detalle: 'Con tus palabras o las del cliente.' },
  ];

  return (
    <Caja titulo="Lo que contó el cliente">
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {formas.map((f) => {
          const activa = f.id === forma;
          return (
            <Pressable
              key={f.id}
              accessibilityRole="radio"
              aria-checked={activa}
              onPress={() => {
                setForma(f.id);
                setError(null);
              }}
              style={({ pressed }) => ({
                flexGrow: 1,
                flexShrink: 1,
                flexBasis: 180,
                gap: 2,
                padding: 14,
                borderRadius: 8,
                borderWidth: activa ? 2 : 1,
                borderColor: activa ? color.primario : color.bordeFuerte,
                backgroundColor: activa || pressed ? color.primarioSuave : color.superficie,
              })}>
              <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.primario }}>{f.titulo}</Text>
              <Text style={{ fontSize: 14, lineHeight: 19, color: color.textoSuave }}>{f.detalle}</Text>
            </Pressable>
          );
        })}
      </View>

      {forma === 'escribir' ? (
        <Campo
          etiqueta="El relato"
          value={texto}
          onChangeText={onTexto}
          onBlur={onGuardarTexto}
          multiline
          style={{ minHeight: 190 }}
          placeholder="Qué pasó, cuándo, con quién y qué quiere lograr."
        />
      ) : null}
      {forma === 'grabar' ? <Grabador grabacion={grabacion} onCambio={setGrabacion} /> : null}
      {forma === 'subir' ? (
        <View style={estilos.fila}>
          <Boton titulo={archivo ? 'Elegir otro audio' : 'Elegir el audio'} variante="secundario" chico onPress={elegirAudio} />
          {archivo ? <TextoSuave>{archivo.nombre}</TextoSuave> : null}
        </View>
      ) : null}
      {audio ? (
        <View style={{ gap: 8, alignItems: 'flex-start' }}>
          <Casilla marcada={consiente} onCambio={setConsiente} texto="El cliente autorizó que el audio se procese con un servicio externo de transcripción." />
          <Boton titulo="Pasar el audio a texto" chico cargando={subiendo === 'audio'} deshabilitado={!consiente} onPress={() => guardarAudio(audio)} />
        </View>
      ) : null}

      {audios.map((a) => (
        <Item key={a.id}>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/clientes/[clienteId]/consultas/[consultaId]/entrevistas/[entrevistaId]',
                params: { clienteId: consulta.cliente_id, consultaId: consulta.id, entrevistaId: a.id },
              })
            }
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.primario }}>{a.titulo}</Text>
            <Etiqueta texto={NOMBRE_ESTADO_ENTREVISTA[a.estado]} tono={a.estado === 'lista' ? 'ok' : a.estado === 'error' ? 'urgente' : 'primario'} />
          </Pressable>
          {a.estado === 'error' ? <TextoSuave>{a.error_mensaje ?? 'No se pudo pasar a texto.'}</TextoSuave> : null}
        </Item>
      ))}
      {documentos.map((d) => (
        <Item key={d.id}>
          <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>Documento: {d.nombre}</Text>
          {d.estado === 'error' ? <TextoSuave>{d.error ?? 'No se pudo leer.'}</TextoSuave> : null}
        </Item>
      ))}
      {error ? <Aviso texto={error} /> : null}
      <View style={[estilos.fila, { alignItems: 'center' }]}>
        <Boton titulo="Sumar un documento" variante="texto" chico cargando={subiendo === 'documento'} onPress={sumarDocumentos} />
        <TextoSuave>PDF o fotos: una carta, un contrato, una resolución. También los lee.</TextoSuave>
      </View>
    </Caja>
  );
}

/** Las preguntas que el relato no respondió. Se guardan al salir de cada campo. */
export function LoQueFaltaPreguntar({
  problemas,
  estadoDe,
  onContarTodo,
  recargar,
  onError,
}: {
  problemas: Problema[];
  estadoDe: (p: Problema) => EstadoFaltaSaber | null;
  onContarTodo: (p: Problema) => void;
  recargar: () => Promise<void>;
  onError: (e: string) => void;
}) {
  return problemas.map((p) => {
    const estado = estadoDe(p);
    if (!estado || estado.total + estado.sueltas.length === 0) return null;
    const hechas = estado.respondidas.length;
    return (
      <Caja
        key={p.id}
        titulo={problemas.length > 1 ? `Para preguntar: ${p.titulo}` : 'Lo que falta preguntar'}
        detalle={`${hechas} de ${estado.total} respondidas. Lo que ya estaba en el relato no se vuelve a preguntar.`}>
        {/* Siempre en el mismo orden: al contestar una, las demás no se mueven. */}
        {separarPreguntas(p.preguntas).map((q) => {
          const r = estado.respondidas.find((x) => x.pregunta === q);
          return <Pregunta key={q} p={p} pregunta={q} inicial={r?.respuesta?.respuesta ?? ''} sinDato={!!r && !r.respuesta?.respuesta} recargar={recargar} onError={onError} />;
        })}
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Contestar todas con un audio o un texto" variante="secundario" chico onPress={() => onContarTodo(p)} />
        </View>
      </Caja>
    );
  });
}

function Pregunta({
  p,
  pregunta,
  inicial,
  sinDato,
  recargar,
  onError,
}: {
  p: Problema;
  pregunta: string;
  inicial: string;
  /** El cliente no lo sabe: queda dicho, y se puede contestar después. */
  sinDato: boolean;
  recargar: () => Promise<void>;
  onError: (e: string) => void;
}) {
  const [texto, setTexto] = useState(inicial);
  const [guardando, setGuardando] = useState(false);

  async function guardar(respuesta: string, noSabe = false) {
    setGuardando(true);
    try {
      await guardarRespuestas(p.id, [{ pregunta, respuesta, origen: noSabe ? null : 'cliente', ...(noSabe ? { sin_dato: true } : {}) }]);
      await recargar();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: 4 }}>
      <Campo
        etiqueta={pregunta}
        value={texto}
        onChangeText={setTexto}
        onBlur={() => {
          const t = texto.trim();
          if (t && t !== inicial.trim()) guardar(t);
        }}
        multiline
        maxLength={5000}
        style={{ minHeight: 48 }}
      />
      {guardando ? (
        <TextoSuave>Guardando…</TextoSuave>
      ) : inicial || sinDato ? (
        <TextoSuave>{sinDato ? 'No lo sabe' : 'Guardada'}</TextoSuave>
      ) : !texto.trim() ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="No lo sabe" accesible={`No lo sabe: ${pregunta}`} variante="texto" chico onPress={() => guardar('', true)} />
        </View>
      ) : null}
    </View>
  );
}
