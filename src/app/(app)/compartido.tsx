import { router } from 'expo-router';
import { clearSharedPayloads, useIncomingShare, type ResolvedSharePayload } from 'expo-sharing';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Pantalla, Tarjeta, TextoSuave } from '@/components/ui';
import { mimeDeCedula } from '@/lib/cedula/lectura';
import { guardarCompartido, type ArchivoCompartido } from '@/lib/compartido';
import { clasificarArchivo } from '@/lib/contratos';
import { listarCasosAbiertos } from '@/lib/datos';
import { normalizar } from '@/lib/tesauro';
import { useCarga } from '@/lib/useCarga';

/** WhatsApp a veces manda un audio sin nombre: el tipo general alcanza. */
function deCompartido(p: ResolvedSharePayload): ArchivoCompartido {
  const audio = p.contentType === 'audio';
  return { uri: p.contentUri!, name: p.originalName ?? (audio ? 'audio-compartido.m4a' : 'archivo'), mimeType: p.contentMimeType ?? null, size: p.contentSize ?? null };
}

/** Pantalla a la que llega lo que se comparte desde WhatsApp u otra app: se elige a dónde va. */
export default function Compartido() {
  const { resolvedSharedPayloads, isResolving, error } = useIncomingShare();
  const [aUnCaso, setAUnCaso] = useState(false);

  const archivos = resolvedSharedPayloads.filter((p) => p.contentUri).map(deCompartido);
  const vistos = archivos.map((a) => ({ a, clase: clasificarArchivo(a) }));
  const sirven = vistos.flatMap(({ a, clase }) => (typeof clase === 'string' ? [] : [{ a, clase: clase.clase }]));
  const audios = sirven.filter((x) => x.clase === 'audio').map((x) => x.a);
  const cedula = sirven.find((x) => x.clase === 'papel' && mimeDeCedula(x.a.name, x.a.mimeType))?.a;

  function descartar() {
    clearSharedPayloads();
    router.replace('/');
  }

  if (isResolving) {
    return (
      <Pantalla titulo="Archivo compartido">
        <Cargando />
      </Pantalla>
    );
  }

  return (
    <Pantalla titulo={archivos.length > 1 ? `${archivos.length} archivos compartidos` : 'Archivo compartido'}>
      {error ? <Aviso texto={`No se pudo leer lo compartido: ${error.message}`} /> : null}
      {archivos.length === 0 ? (
        <Tarjeta>
          <TextoSuave>No llegó ningún archivo. Probá compartir de nuevo desde WhatsApp.</TextoSuave>
          <Boton titulo="Ir a Hoy" variante="secundario" chico onPress={descartar} />
        </Tarjeta>
      ) : (
        <Tarjeta style={{ gap: 8 }}>
          {vistos.map(({ a, clase }, i) => (
            <View key={`${a.uri}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icono nombre={typeof clase === 'string' ? 'alerta' : clase.clase === 'audio' ? 'microfono' : 'documento'} tam={20} tinta={typeof clase === 'string' ? color.urgente : color.primario} />
              <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>{typeof clase === 'string' ? clase : a.name}</Text>
            </View>
          ))}
        </Tarjeta>
      )}

      {sirven.length ? (
        <Seccion titulo="¿Qué es?">
          <Destino
            titulo="Me lo mandó un cliente"
            detalle="Un contrato para revisar o un caso nuevo. Lo leemos y te decimos qué pide."
            onPress={() => {
              guardarCompartido(...sirven.map((x) => x.a));
              router.replace({ pathname: '/clientes/analizar', params: { mando: '1' } });
            }}
          />
          {cedula ? (
            <Destino
              titulo="Es una cédula"
              detalle={`${sirven.length > 1 ? `Leemos «${cedula.name}»` : 'La leemos'} y calculamos el plazo. Revisás todo antes de agendarlo.`}
              onPress={() => {
                guardarCompartido(cedula);
                router.replace({ pathname: '/plazos', params: { cedula: '1' } });
              }}
            />
          ) : null}
          {audios.length === 1 ? <Destino titulo="Es de un caso que ya tengo" detalle="El audio se pasa a texto y queda en el caso." onPress={() => setAUnCaso(!aUnCaso)} /> : null}
        </Seccion>
      ) : null}
      {aUnCaso && audios[0] ? <ElegirCaso audio={audios[0]} /> : null}
      {archivos.length ? (
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Descartar" variante="suave" chico onPress={descartar} />
        </View>
      ) : null}
    </Pantalla>
  );
}

function Destino({ titulo, detalle, onPress }: { titulo: string; detalle: string; onPress: () => void }) {
  return (
    <Item>
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 }, pressed && { opacity: 0.6 }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 16, lineHeight: 22, fontWeight: '700', color: color.primario }}>{titulo}</Text>
          <TextoSuave>{detalle}</TextoSuave>
        </View>
        <Icono nombre="cerrado" tam={18} tinta={color.textoAyuda} />
      </Pressable>
    </Item>
  );
}

function ElegirCaso({ audio }: { audio: ArchivoCompartido }) {
  const { datos: casos, error } = useCarga(listarCasosAbiertos);
  const [busqueda, setBusqueda] = useState('');
  const q = normalizar(busqueda);
  const lista = (casos ?? []).filter((c) => !q || normalizar(`${c.titulo} ${c.clientes?.nombre ?? ''}`).includes(q)).slice(0, 10);
  return (
    <>
      <Campo etiqueta="Buscar caso o cliente" value={busqueda} onChangeText={setBusqueda} />
      {error ? <Aviso texto={error} /> : null}
      {!casos && !error ? <Cargando /> : null}
      {casos && lista.length === 0 ? <TextoSuave>No hay casos abiertos que coincidan.</TextoSuave> : null}
      {lista.map((c) => (
        <Tarjeta
          key={c.id}
          onPress={() => {
            guardarCompartido(audio);
            router.replace({ pathname: '/clientes/[clienteId]/casos/[casoId]/audio', params: { clienteId: c.cliente_id, casoId: c.id, tipo: 'audio_cliente' } });
          }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>{c.titulo}</Text>
          {c.clientes ? <TextoSuave chico>{c.clientes.nombre}</TextoSuave> : null}
        </Tarjeta>
      ))}
    </>
  );
}
