import { router } from 'expo-router';
import { clearSharedPayloads, useIncomingShare, type ResolvedSharePayload } from 'expo-sharing';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Pantalla, Tarjeta, TextoSuave, Titulo } from '@/components/ui';
import { guardarCompartido } from '@/lib/compartido';
import { listarCasosAbiertos, mimeDeAudio } from '@/lib/datos';
import { normalizar } from '@/lib/tesauro';
import { useCarga } from '@/lib/useCarga';

function esAudio(p: ResolvedSharePayload) {
  return p.contentType === 'audio' || !!mimeDeAudio(p.originalName ?? '', p.contentMimeType ?? null);
}

/** Pantalla a la que llega lo que se comparte desde WhatsApp u otra app. */
export default function Compartido() {
  const { resolvedSharedPayloads, isResolving, error } = useIncomingShare();
  const { datos: casos } = useCarga(listarCasosAbiertos);
  const [busqueda, setBusqueda] = useState('');

  const archivos = resolvedSharedPayloads.filter((p) => p.contentUri);
  const audio = archivos.find(esAudio);
  const q = normalizar(busqueda);
  const lista = (casos ?? []).filter((c) => !q || normalizar(`${c.titulo} ${c.clientes?.nombre ?? ''}`).includes(q)).slice(0, 10);

  function descartar() {
    clearSharedPayloads();
    router.replace('/');
  }

  if (isResolving) {
    return (
      <Pantalla>
        <Titulo>Archivo compartido</Titulo>
        <Cargando />
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <Titulo>Archivo compartido</Titulo>
      {error ? <Aviso texto={`No se pudo leer lo compartido: ${error.message}`} /> : null}
      {archivos.length === 0 ? (
        <Tarjeta>
          <TextoSuave>No llegó ningún archivo. Probá compartir de nuevo desde WhatsApp.</TextoSuave>
          <Boton titulo="Ir a Hoy" variante="secundario" chico onPress={descartar} />
        </Tarjeta>
      ) : null}

      {archivos.length > 0 && !audio ? (
        <Tarjeta>
          <TextoSuave>
            Por ahora se pueden recibir audios (para transcribirlos en un caso). Los PDF y las fotos de cédulas se van a
            poder subir para calcular el plazo.
          </TextoSuave>
          <Boton titulo="Volver" variante="secundario" chico onPress={descartar} />
        </Tarjeta>
      ) : null}

      {audio ? (
        <>
          <Tarjeta>
            <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{audio.originalName ?? 'Audio'}</Text>
            <TextoSuave chico>Elegí el caso al que va. Después confirmás el consentimiento y se transcribe.</TextoSuave>
          </Tarjeta>
          <Campo etiqueta="Buscar caso o cliente" value={busqueda} onChangeText={setBusqueda} />
          {!casos ? <Cargando /> : null}
          {casos && lista.length === 0 ? <TextoSuave>No hay casos abiertos que coincidan.</TextoSuave> : null}
          {lista.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              onPress={() => {
                guardarCompartido({
                  uri: audio.contentUri!,
                  name: audio.originalName ?? 'audio-compartido.m4a',
                  mimeType: audio.contentMimeType,
                  size: audio.contentSize,
                });
                router.replace({
                  pathname: '/clientes/[clienteId]/casos/[casoId]/audio',
                  params: { clienteId: c.cliente_id, casoId: c.id, tipo: 'audio_cliente' },
                });
              }}>
              <Tarjeta>
                <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{c.titulo}</Text>
                {c.clientes ? <TextoSuave chico>{c.clientes.nombre}</TextoSuave> : null}
              </Tarjeta>
            </Pressable>
          ))}
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo="Descartar" variante="texto" chico onPress={descartar} />
          </View>
        </>
      ) : null}
    </Pantalla>
  );
}
