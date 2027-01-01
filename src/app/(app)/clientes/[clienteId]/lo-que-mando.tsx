// «Lo que te mandó»: los audios, las fotos, los PDF, los Word y el mensaje del
// cliente. La app los lee y en la pantalla siguiente propone qué pide.
import * as DocumentPicker from 'expo-document-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { Icono } from '@/components/Icono';
import { Item, Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Casilla, estilos, Pantalla, TextoSuave } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { tomarCompartidos } from '@/lib/compartido';
import { cargarLoQueMando, clasificarArchivo, TIPOS_DE_PAPEL, type ArchivoDelCliente } from '@/lib/contratos';
import { GASTOS } from '@/lib/saldoIA';
import { confirmarGasto } from '@/lib/useSaldoIA';

type Elegido = { uri: string; name: string; mimeType?: string | null; size?: number | null };

const separar = (lista: Elegido[]) => {
  const vistos = lista.map(clasificarArchivo);
  return { buenos: vistos.filter((x) => typeof x !== 'string'), malos: vistos.filter((x) => typeof x === 'string') };
};

export default function LoQueMando() {
  const { clienteId, para, consultaId } = useLocalSearchParams<{ clienteId: string; para?: string; consultaId?: string }>();
  const { sesion } = useAuth();
  const contrato = para === 'contrato';
  // Si llegó con «Compartir» desde WhatsApp, ya viene cargado.
  const [inicial] = useState(() => separar(tomarCompartidos()));
  const [archivos, setArchivos] = useState<ArchivoDelCliente[]>(inicial.buenos);
  const [error, setError] = useState<string | null>(inicial.malos.join(' ') || null);
  const [mensaje, setMensaje] = useState('');
  const [consiente, setConsiente] = useState(false);
  const [subiendo, setSubiendo] = useState<string | null>(null);
  const consulta = useRef<string | null>(consultaId ?? null);
  const hayAudio = archivos.some((a) => a.clase === 'audio');

  async function elegir(clase: 'audio' | 'papel') {
    // Los audios van sin filtro: Safari deja grisados los de WhatsApp. Las fotos
    // van con su formato: así el iPhone las pasa a JPG.
    const r = await DocumentPicker.getDocumentAsync({ type: clase === 'audio' ? '*/*' : TIPOS_DE_PAPEL, copyToCacheDirectory: true, multiple: true });
    if (r.canceled) return;
    const { buenos, malos } = separar(r.assets);
    setArchivos((antes) => [...antes, ...buenos]);
    setError(malos.join(' ') || null);
  }

  async function leer() {
    if (!sesion || !(await confirmarGasto(GASTOS.loQueMando))) return;
    setError(null);
    setSubiendo('Subiendo…');
    try {
      let quedan = archivos.length;
      const id = await cargarLoQueMando({
        userId: sesion.user.id,
        clienteId,
        consultaId: consulta.current,
        archivos,
        mensaje,
        avance: (q, subido) => {
          consulta.current = q;
          if (!subido) return;
          quedan--;
          setArchivos((antes) => antes.filter((a) => a !== subido));
          setSubiendo(quedan ? `Subiendo, ${quedan === 1 ? 'falta 1' : `faltan ${quedan}`}…` : 'Empezando a leer…');
        },
      });
      router.replace({ pathname: '/clientes/[clienteId]/contratos/[consultaId]', params: { clienteId, consultaId: id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSubiendo(null);
    }
  }

  const titulo = contrato ? 'Revisar un contrato' : 'Lo que te mandó';
  const hay = archivos.length > 0 || (!contrato && !!mensaje.trim());
  return (
    <Pantalla arriba={false} titulo={titulo} detalle={<TextoSuave>{contrato ? 'Cargá el contrato en PDF, en Word o en fotos, una por hoja y en orden.' : 'Cargá todo junto: la app lo lee y te dice qué pide.'}</TextoSuave>}>
      <Stack.Screen options={{ title: titulo }} />
      <Seccion titulo={contrato ? 'El contrato' : 'Archivos'}>
        {archivos.map((a, i) => (
          <Item key={`${a.uri}-${i}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icono nombre={a.clase === 'audio' ? 'microfono' : 'documento'} tam={20} tinta={color.primario} />
              <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: color.texto }}>{a.nombre}</Text>
              <Boton titulo="Sacar" accesible={`Sacar ${a.nombre}`} variante="texto" chico deshabilitado={!!subiendo} onPress={() => setArchivos(archivos.filter((x) => x !== a))} />
            </View>
          </Item>
        ))}
        <View style={estilos.fila}>
          <Boton titulo={contrato ? 'Elegir PDF, Word o fotos' : 'PDF, Word o fotos'} icono="documento" variante="secundario" chico deshabilitado={!!subiendo} onPress={() => elegir('papel')} />
          <Boton titulo={contrato ? 'Sumar un audio' : 'Audio'} icono="microfono" variante="secundario" chico deshabilitado={!!subiendo} onPress={() => elegir('audio')} />
        </View>
        {hayAudio ? <Casilla marcada={consiente} onCambio={setConsiente} texto="El cliente autorizó que su audio se procese con un servicio externo de transcripción." /> : null}
      </Seccion>
      <Seccion titulo={contrato ? '¿Dijo qué le preocupa?' : '¿También te escribió?'}>
        <Campo etiqueta={contrato ? 'Escribilo o pegá su mensaje (si querés)' : 'Pegá su mensaje (si querés)'} value={mensaje} onChangeText={setMensaje} multiline style={{ minHeight: 100 }} />
      </Seccion>
      {error ? <Aviso texto={error} /> : null}
      <Boton titulo={subiendo ?? (contrato ? 'Leer el contrato' : 'Leer lo que mandó')} cargando={!!subiendo} deshabilitado={!hay || (hayAudio && !consiente)} onPress={leer} />
      {subiendo ? <TextoSuave>{subiendo}</TextoSuave> : null}
    </Pantalla>
  );
}
