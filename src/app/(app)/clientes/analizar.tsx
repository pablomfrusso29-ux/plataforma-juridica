// «Analizar un caso»: entrada única. Se carga el relato (escrito, dictado con
// el micrófono del teclado o tomado de una entrevista ya transcripta), se
// adjuntan documentos opcionales y se pide el análisis. Crea la consulta o
// reutiliza una existente, y abre el Tablero de análisis.
import * as DocumentPicker from 'expo-document-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Seccion } from '@/components/secciones';
import { color } from '@/components/tema';
import { Aviso, Boton, Campo, Cargando, Etiqueta, Pantalla, Selector, TextoSuave, estilos } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import {
  MAX_BYTES_DOCUMENTO,
  MIMES_DOCUMENTO,
  actualizarConsulta,
  analizarConsulta,
  consultasParaAnalizar,
  crearConsultaParaAnalizar,
  entrevistasDeCliente,
  listarClientes,
  obtenerCaso,
  subirDocumento,
} from '@/lib/datos';
import { formatoCorto } from '@/lib/fechas';
import { normalizar } from '@/lib/tesauro';
import { NOMBRE_TIPO_AUDIO } from '@/lib/tipos';
import { useCarga } from '@/lib/useCarga';

type Forma = 'escribir' | 'dictar' | 'entrevista';


export default function AnalizarCaso() {
  const params = useLocalSearchParams<{ clienteId?: string; casoId?: string }>();
  const { sesion } = useAuth();
  const [clienteId, setClienteId] = useState<string | null>(params.clienteId ?? null);
  const casoId = params.casoId ?? null;

  const { datos, error, cargando } = useCarga(async () => {
    const [clientes, caso, consultas, entrevistas] = await Promise.all([
      clienteId ? Promise.resolve(null) : listarClientes(),
      casoId ? obtenerCaso(casoId) : Promise.resolve(null),
      clienteId ? consultasParaAnalizar(clienteId, casoId) : Promise.resolve([]),
      clienteId ? entrevistasDeCliente(clienteId) : Promise.resolve([]),
    ]);
    return { clientes, caso, consultas, entrevistas };
  }, `${clienteId}-${casoId}`);

  const [forma, setForma] = useState<Forma>('escribir');
  const [titulo, setTitulo] = useState('');
  const [relato, setRelato] = useState('');
  const [consultaId, setConsultaId] = useState<string>('nueva');
  const [documentos, setDocumentos] = useState<DocumentPicker.DocumentPickerAsset[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [enviando, setEnviando] = useState<'ia' | 'sin' | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [usadas, setUsadas] = useState<string[]>([]);

  if (cargando && !datos) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !datos) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'No se pudo cargar.'} />
      </Pantalla>
    );
  }

  // Desde Hoy: primero elegir el cliente.
  if (!clienteId) {
    const q = normalizar(busqueda);
    const lista = (datos.clientes ?? []).filter((c) => !q || normalizar(c.nombre).includes(q)).slice(0, 12);
    return (
      <Pantalla arriba={false} titulo="Analizar un caso" detalle={aclaracion()}>
        <Stack.Screen options={{ title: 'Análisis' }} />
        <Seccion titulo="¿De qué cliente es?">
          <Campo etiqueta="Buscar cliente" value={busqueda} onChangeText={setBusqueda} placeholder="Nombre o razón social" />
          {lista.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              onPress={() => setClienteId(c.id)}
              style={({ pressed }) => [{ paddingVertical: 12 }, pressed && { opacity: 0.6 }]}>
              <Text style={{ fontSize: 16, color: color.texto }}>{c.nombre}</Text>
            </Pressable>
          ))}
          {lista.length === 0 ? <TextoSuave>No hay clientes que coincidan.</TextoSuave> : null}
          <Boton titulo="Nuevo cliente" variante="secundario" chico onPress={() => router.push('/clientes/nuevo')} />
        </Seccion>
      </Pantalla>
    );
  }

  const existente = datos.consultas.find((c) => c.id === consultaId) ?? null;
  const hayMaterial = !!relato.trim() || documentos.length > 0 || (!!existente && !!existente.relato?.trim());

  async function elegirDocumentos() {
    setErrorAccion(null);
    const r = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
      multiple: true,
    });
    if (r.canceled) return;
    const validos = r.assets.filter((a) => {
      const mime = a.mimeType ?? '';
      if (!MIMES_DOCUMENTO.includes(mime)) {
        setErrorAccion(`«${a.name}»: subí un PDF o una foto en JPG o PNG.`);
        return false;
      }
      if ((a.size ?? 0) > MAX_BYTES_DOCUMENTO) {
        setErrorAccion(`«${a.name}» pesa más de 20 MB.`);
        return false;
      }
      return true;
    });
    setDocumentos((d) => [...d, ...validos]);
  }

  /** Guarda la consulta y abre el tablero; con IA, además pide el análisis. */
  async function seguir(conIA: boolean) {
    if (!sesion || !clienteId) return;
    setEnviando(conIA ? 'ia' : 'sin');
    setErrorAccion(null);
    try {
      let id: string;
      if (existente) {
        id = existente.id;
        if (relato.trim()) {
          const nuevo = [existente.relato?.trim(), relato.trim()].filter(Boolean).join('\n\n');
          await actualizarConsulta(id, { relato: nuevo });
        }
      } else {
        const primeras = relato.trim().split(/\s+/).slice(0, 6).join(' ');
        const c = await crearConsultaParaAnalizar({
          cliente_id: clienteId,
          caso_id: casoId,
          titulo: titulo.trim() || datos?.caso?.titulo || (primeras ? `${primeras}…` : 'Análisis del caso'),
          relato: relato.trim() || null,
        });
        id = c.id;
      }
      for (const d of documentos) {
        await subirDocumento({
          userId: sesion.user.id,
          consultaId: id,
          uri: d.uri,
          nombre: d.name,
          mime: d.mimeType ?? 'application/pdf',
        });
      }
      if (conIA) await analizarConsulta(id);
      router.replace({ pathname: '/clientes/[clienteId]/consultas/[consultaId]/tablero', params: { clienteId, consultaId: id } });
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : String(e));
    } finally {
      setEnviando(null);
    }
  }

  return (
    <Pantalla arriba={false} titulo="Analizar un caso" detalle={aclaracion(datos.caso?.titulo)}>
      <Stack.Screen options={{ title: 'Análisis' }} />

      {datos.consultas.length > 0 ? (
        <Selector
          etiqueta="¿Sobre qué consulta?"
          opciones={[
            { valor: 'nueva', etiqueta: 'Nueva' },
            ...datos.consultas.slice(0, 4).map((c) => ({ valor: c.id, etiqueta: `${c.titulo} (${formatoCorto(c.fecha)})` })),
          ]}
          valor={consultaId}
          onCambio={(v) => setConsultaId(v ?? 'nueva')}
        />
      ) : null}
      {!existente ? (
        <Campo
          etiqueta="Título (opcional)"
          value={titulo}
          onChangeText={setTitulo}
          placeholder={datos.caso?.titulo ?? 'Ej.: Filtraciones desde la terraza'}
        />
      ) : (
        <TextoSuave chico>Lo que escribas se suma al relato de esa consulta y se vuelve a analizar.</TextoSuave>
      )}

      <Seccion titulo="1. El relato">
        <Selector
          opciones={[
            { valor: 'escribir', etiqueta: 'Escribir' },
            { valor: 'dictar', etiqueta: 'Dictar' },
            { valor: 'entrevista', etiqueta: 'De una entrevista' },
          ]}
          valor={forma}
          onCambio={(v) => setForma(v ?? 'escribir')}
        />
        {forma === 'dictar' ? (
          <Aviso
            tono="primario"
            texto="Tocá el campo de abajo y después el micrófono del teclado para dictar. Al terminar, revisá lo que entendió."
          />
        ) : null}
        {forma === 'entrevista' ? (
          <View style={{ gap: 6 }}>
            {datos.entrevistas.length === 0 ? (
              <TextoSuave>Este cliente no tiene entrevistas transcriptas todavía.</TextoSuave>
            ) : (
              datos.entrevistas.map((e) => {
                const usada = usadas.includes(e.id);
                const texto = (e.transcripcion ?? e.resumen ?? '').trim();
                return (
                  <View key={e.id} style={[estilos.fila, { alignItems: 'center', justifyContent: 'space-between' }]}>
                    <View style={{ flex: 1, minWidth: 180 }}>
                      <Text style={{ fontSize: 15, color: color.texto }}>{e.titulo}</Text>
                      <TextoSuave chico>
                        {formatoCorto(e.fecha_entrevista)} · {NOMBRE_TIPO_AUDIO[e.tipo_audio]}
                      </TextoSuave>
                    </View>
                    {usada ? (
                      <Etiqueta texto="Agregada" tono="ok" />
                    ) : (
                      <Boton
                        titulo="Usar"
                        variante="secundario"
                        chico
                        deshabilitado={!texto}
                        onPress={() => {
                          setRelato((r) =>
                            [r.trim(), `De la entrevista «${e.titulo}» (${formatoCorto(e.fecha_entrevista)}):\n${texto}`]
                              .filter(Boolean)
                              .join('\n\n'),
                          );
                          setUsadas((u) => [...u, e.id]);
                        }}
                      />
                    )}
                  </View>
                );
              })
            )}
          </View>
        ) : null}
        <Campo
          etiqueta="Lo que cuenta el cliente"
          value={relato}
          onChangeText={setRelato}
          multiline
          style={{ minHeight: 160, textAlignVertical: 'top' }}
          placeholder="Qué pasó, cuándo, con quién (por su rol: el propietario, la aseguradora…) y qué quiere lograr."
        />
      </Seccion>

      <Seccion titulo="2. Documentos (opcional)">
        <TextoSuave chico>PDF o fotos (póliza, contrato, carta, notificación). El texto se lee en el servidor.</TextoSuave>
        {documentos.map((d, i) => (
          <View key={`${d.uri}-${i}`} style={[estilos.fila, { alignItems: 'center' }]}>
            <Text style={{ flex: 1, fontSize: 14, color: color.texto }}>📄 {d.name}</Text>
            <Boton titulo="Quitar" variante="texto" chico onPress={() => setDocumentos((x) => x.filter((_, j) => j !== i))} />
          </View>
        ))}
        <View style={{ flexDirection: 'row' }}>
          <Boton titulo="Adjuntar PDF o foto" variante="secundario" chico onPress={elegirDocumentos} />
        </View>
      </Seccion>

      {errorAccion ? <Aviso texto={errorAccion} /> : null}
      <View style={[estilos.fila, { gap: 8 }]}>
        <Boton titulo="Analizar con IA" onPress={() => seguir(true)} cargando={enviando === 'ia'} deshabilitado={!hayMaterial || !!enviando} />
        <Boton
          titulo="Seguir sin IA"
          variante="secundario"
          onPress={() => seguir(false)}
          cargando={enviando === 'sin'}
          deshabilitado={!hayMaterial || !!enviando}
        />
      </View>
      <TextoSuave chico>
        La IA lee el relato y separa los problemas jurídicos. Sin IA, el problema lo definís vos y las fuentes se buscan por
        voces.
      </TextoSuave>
    </Pantalla>
  );
}

function aclaracion(sobre?: string | null) {
  return (
    <TextoSuave>
      {sobre
        ? `Sobre el caso «${sobre}». Lo que aceptes se vincula a ese caso.`
        : 'Contá el caso y seguí en el tablero: el problema, sus voces y las normas, dictámenes y fallos relacionados.'}
    </TextoSuave>
  );
}
