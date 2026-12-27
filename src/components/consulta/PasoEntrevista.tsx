// Paso 1: lo que contó el cliente, con sus audios, el relato escrito y los
// documentos que ya trajo.
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Columnas, Etiqueta, TextoSuave, estilos } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { MAX_BYTES_DOCUMENTO, MIMES_DOCUMENTO, subirDocumento } from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import {
  NOMBRE_ESTADO_ENTREVISTA,
  NOMBRE_TIPO_AUDIO,
  type Consulta,
  type DocumentoConsulta,
  type Entrevista,
  type TipoAudioEntrevista,
} from '@/lib/tipos';

export function PasoEntrevista({
  consulta,
  audios,
  documentos,
  onGuardarRelato,
  recargar,
}: {
  consulta: Consulta;
  audios: Entrevista[];
  documentos: DocumentoConsulta[];
  onGuardarRelato: (relato: string | null) => Promise<void>;
  recargar: () => Promise<void>;
}) {
  const params = { clienteId: consulta.cliente_id, consultaId: consulta.id };
  const subirAudio = (tipo: TipoAudioEntrevista) =>
    router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]/audio', params: { ...params, tipo } });

  return (
    <Columnas
      proporcion={2}
      izquierda={
        <Seccion titulo="El relato">
          <Relato consulta={consulta} onGuardar={onGuardarRelato} />
        </Seccion>
      }
      derecha={
        <>
          <Seccion titulo="Audios">
            {audios.length === 0 ? <TextoSuave>Subí la entrevista o los audios de WhatsApp: se pasan a texto solos.</TextoSuave> : null}
            {audios.map((a) => (
              <Item key={a.id}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/clientes/[clienteId]/consultas/[consultaId]/entrevistas/[entrevistaId]',
                      params: { ...params, entrevistaId: a.id },
                    })
                  }
                  style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.6 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '600', color: color.primario }}>{a.titulo}</Text>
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
            <View style={estilos.fila}>
              <Boton titulo="Subir entrevista" variante="secundario" chico onPress={() => subirAudio('entrevista')} />
              <Boton titulo="Subir audio del cliente" variante="secundario" chico onPress={() => subirAudio('audio_cliente')} />
            </View>
          </Seccion>
          <Documentos consultaId={consulta.id} documentos={documentos} recargar={recargar} />
        </>
      }
    />
  );
}

function Documentos({ consultaId, documentos, recargar }: { consultaId: string; documentos: DocumentoConsulta[]; recargar: () => Promise<void> }) {
  const { sesion } = useAuth();
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sumar() {
    setError(null);
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: true });
    if (r.canceled || !sesion) return;
    setSubiendo(true);
    try {
      for (const a of r.assets) {
        if (!MIMES_DOCUMENTO.includes(a.mimeType ?? '')) throw new Error(`«${a.name}»: subí un PDF o una foto en JPG o PNG.`);
        if ((a.size ?? 0) > MAX_BYTES_DOCUMENTO) throw new Error(`«${a.name}» pesa más de 20 MB.`);
        await subirDocumento({ userId: sesion.user.id, consultaId, uri: a.uri, nombre: a.name, mime: a.mimeType! });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      await recargar();
      setSubiendo(false);
    }
  }

  return (
    <Seccion titulo="Lo que ya trajo">
      {documentos.length === 0 ? <TextoSuave>PDF o fotos: una cédula, un contrato, una resolución. Se leen al buscar el problema.</TextoSuave> : null}
      {documentos.map((d) => (
        <Item key={d.id}>
          <Text style={{ fontSize: 15, lineHeight: 21, color: color.texto }}>{d.nombre}</Text>
          {d.estado === 'error' ? <TextoSuave chico>{d.error ?? 'No se pudo leer.'}</TextoSuave> : null}
        </Item>
      ))}
      {error ? <Aviso texto={error} /> : null}
      <View style={estilos.fila}>
        <Boton titulo="Sumar un documento" variante="secundario" chico cargando={subiendo} onPress={sumar} />
      </View>
    </Seccion>
  );
}

function Relato({ consulta, onGuardar }: { consulta: Consulta; onGuardar: (relato: string | null) => Promise<void> }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  if (!editando) {
    return (
      <View style={{ gap: 10 }}>
        <TextoDelRelato relato={consulta.relato} />
        <View style={estilos.fila}>
          <Boton
            titulo={consulta.relato ? 'Corregir el texto' : 'Escribir lo que contó'}
            variante="secundario"
            chico
            onPress={() => {
              setTexto(consulta.relato ?? '');
              setEditando(true);
            }}
          />
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <Campo etiqueta="Lo que cuenta el cliente" value={texto} onChangeText={setTexto} multiline style={{ minHeight: 280 }} />
      <View style={estilos.fila}>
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

export function TextoDelRelato({ relato }: { relato: string | null }) {
  if (!relato?.trim()) return <TextoSuave>Todavía no hay nada escrito.</TextoSuave>;
  return (
    <Text selectable style={{ maxWidth: 760, fontSize: 16, lineHeight: 26, color: color.texto }}>
      {relato}
    </Text>
  );
}
