import * as Clipboard from 'expo-clipboard';
import { router, Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { AcordeonSumario } from '@/components/AcordeonSumario';
import { ElegirCaso } from '@/components/ElegirCaso';
import { InsigniaTipo } from '@/components/InsigniaTipo';
import { VocesDeFuente } from '@/components/SelectorVoces';
import { color, fuenteTitulo, radio, toque } from '@/components/tema';
import { Aviso, Boton, Cargando, Etiqueta, Pantalla, TextoSuave } from '@/components/ui';
import { VisorDocumento } from '@/components/VisorDocumento';
import { agregarAlCaso, citaFormal, obtenerFicha, sitioDe, type Articulo, type Ficha } from '@/lib/biblioteca';
import { formatoCorto } from '@/lib/fechas';
import { useEsEditor } from '@/lib/editor';
import { pedirVocesALaIA } from '@/lib/revision';
import { useCarga } from '@/lib/useCarga';

/** Desde este ancho, en la web, el análisis y el documento van lado a lado. */
const ANCHO_DOS_COLUMNAS = 900;

/** Ficha de una fuente de la biblioteca: «r-<id>» para referencias, «n-<id>» para normas. */
export function FichaFuente({ id }: { id: string }) {
  const { datos: f, error, cargando, recargar } = useCarga(() => obtenerFicha(id), id);
  const { width } = useWindowDimensions();
  const dosColumnas = Platform.OS === 'web' && width >= ANCHO_DOS_COLUMNAS;

  if (cargando && !f) {
    return (
      <Pantalla arriba={false}>
        <Cargando />
      </Pantalla>
    );
  }
  if (error || !f) {
    return (
      <Pantalla arriba={false}>
        <Aviso texto={error ?? 'Esta fuente no existe o todavía no se puede mostrar.'} />
      </Pantalla>
    );
  }

  const titulo = <Stack.Screen options={{ title: f.tipo === 'norma' ? 'Norma' : 'Ficha de fuente' }} />;

  if (!dosColumnas) {
    return (
      <Pantalla arriba={false}>
        {titulo}
        <Encabezado f={f} />
        <PanelAnalisis f={f} onVocesNuevas={recargar} />
      </Pantalla>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.fondo, paddingHorizontal: 28, paddingTop: 20, paddingBottom: 20, gap: 16 }}>
      {titulo}
      <Encabezado f={f} />
      <View style={{ flex: 1, flexDirection: 'row', gap: 20, minHeight: 0 }}>
        <ScrollView style={{ flex: 4 }} contentContainerStyle={{ paddingBottom: 24 }}>
          <PanelAnalisis f={f} onVocesNuevas={recargar} />
        </ScrollView>
        <View style={{ flex: 6 }}>
          <VisorDocumento key={f.url ?? 'sin-url'} url={f.url} />
        </View>
      </View>
    </View>
  );
}

function Encabezado({ f }: { f: Ficha }) {
  const [aviso, setAviso] = useState<{ texto: string; tono: 'primario' | 'urgente' } | null>(null);
  const [eligiendo, setEligiendo] = useState(false);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3000);
    return () => clearTimeout(t);
  }, [aviso]);

  const identificacion = [f.identificacion, f.tipo !== 'norma' && f.fecha ? formatoCorto(f.fecha) : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <View style={{ paddingTop: 6 }}>
          <InsigniaTipo tipo={f.tipo} />
        </View>
        <Text selectable style={{ flex: 1, fontFamily: fuenteTitulo, fontSize: 26, lineHeight: 31, color: color.texto }}>
          {f.titulo}
        </Text>
      </View>
      {f.organo ? <TextoSuave>{f.organo}</TextoSuave> : null}
      {identificacion ? <TextoSuave>{identificacion}</TextoSuave> : null}
      {f.norma ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/biblioteca/norma/[id]', params: { id: f.norma!.id } })}>
          <Text style={{ fontSize: 14, color: color.primario }}>Referida a: {f.norma.titulo}</Text>
        </Pressable>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
        <Boton
          titulo="Ver documento"
          deshabilitado={!f.url}
          onPress={() => f.url && WebBrowser.openBrowserAsync(f.url)}
        />
        <Boton
          titulo="Copiar cita"
          variante="secundario"
          onPress={async () => {
            try {
              await Clipboard.setStringAsync(citaFormal(f));
              setAviso({ texto: 'Cita copiada.', tono: 'primario' });
            } catch {
              setAviso({ texto: 'No se pudo copiar la cita.', tono: 'urgente' });
            }
          }}
        />
        <Boton
          titulo="Agregar al caso"
          variante="secundario"
          deshabilitado={!f.url}
          onPress={() => setEligiendo(!eligiendo)}
        />
      </View>
      {!f.url ? <TextoSuave chico>Esta fuente no tiene enlace público: no se puede abrir ni agregar a un caso.</TextoSuave> : null}
      {aviso ? <Aviso texto={aviso.texto} tono={aviso.tono} /> : null}
      {eligiendo ? (
        <View style={{ gap: 10, backgroundColor: color.neutroSuave, borderRadius: radio.medio, padding: 12 }}>
          <ElegirCaso
            yaVinculados={[]}
            onVincular={async (casoId, nota) => {
              const nueva = await agregarAlCaso(f, casoId, nota);
              setEligiendo(false);
              setAviso(
                nueva
                  ? { texto: 'Agregada al caso. También quedó en «Mis fuentes».', tono: 'primario' }
                  : { texto: 'Esa fuente ya estaba en el caso.', tono: 'primario' },
              );
            }}
            onCancelar={() => setEligiendo(false)}
          />
        </View>
      ) : null}
    </View>
  );
}

function PanelAnalisis({ f, onVocesNuevas }: { f: Ficha; onVocesNuevas: () => void }) {
  const irAVoz = (voz: string) => router.navigate({ pathname: '/biblioteca', params: { voz } });
  const sitio = sitioDe(f.url);
  const esNorma = f.tipo === 'norma' && f.id.startsWith('n-');

  return (
    <View style={{ borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, overflow: 'hidden' }}>
      <View style={{ backgroundColor: color.tinta, paddingHorizontal: 16, paddingVertical: 12 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>{esNorma ? 'Articulado' : 'Análisis'}</Text>
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 14, gap: 10, backgroundColor: color.superficie }}>
        {esNorma ? (
          f.articulos.length > 0 ? (
            f.articulos.map((a) => <ArticuloPlegable key={a.id} a={a} />)
          ) : (
            <TextoSuave>Todavía no está cargado el texto de los artículos.</TextoSuave>
          )
        ) : f.sumarios.length > 0 ? (
          f.sumarios.map((s, i) => (
            <AcordeonSumario
              key={s.id}
              sumario={s}
              indice={i + 1}
              total={f.sumarios.length}
              abiertoAlInicio={i === 0}
              onVoz={irAVoz}
            />
          ))
        ) : (
          <View style={{ gap: 10, paddingTop: 10 }}>
            <View style={{ flexDirection: 'row' }}>
              <Etiqueta texto="Sumario en preparación" />
            </View>
            {f.texto ? (
              <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
                {f.texto}
              </Text>
            ) : (
              <TextoSuave>Todavía no hay texto cargado para esta fuente.</TextoSuave>
            )}
          </View>
        )}
        <View style={{ gap: 6, paddingTop: 6 }}>
          <TextoSuave chico>Voces</TextoSuave>
          <VocesDeFuente voces={f.voces} />
          <PedirVoces id={f.id} onListo={onVocesNuevas} />
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 10, marginTop: 4 }}>
          <TextoSuave chico>
            {sitio ? `Fuente: ${sitio}` : 'Fuente: sin enlace público'}
            {f.consultadaEl ? ` · consultada el ${formatoCorto(f.consultadaEl)}` : ''}
          </TextoSuave>
        </View>
      </View>
    </View>
  );
}

function ArticuloPlegable({ a }: { a: Articulo }) {
  const [abierto, setAbierto] = useState(false);
  const nombre = a.orden === 0 ? 'Preámbulo' : `Art. ${a.numero}`;
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: color.borde }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: abierto }}
        onPress={() => setAbierto(!abierto)}
        style={({ pressed }) => [{ minHeight: toque, flexDirection: 'row', alignItems: 'center', gap: 8 }, pressed && { opacity: 0.6 }]}>
        <Text style={{ fontSize: 13, color: color.primario, width: 14 }}>{abierto ? '▼' : '▶'}</Text>
        <Text style={{ flex: 1, fontSize: 15, color: color.texto }}>
          <Text style={{ fontWeight: '600' }}>{nombre}</Text>
          {a.epigrafe ? ` · ${a.epigrafe}` : ''}
        </Text>
        {a.derogado ? <Etiqueta texto="Derogado" /> : null}
      </Pressable>
      {abierto ? (
        <View style={{ paddingLeft: 22, paddingBottom: 12, gap: 6 }}>
          {a.ubicacion ? <TextoSuave chico>{a.ubicacion}</TextoSuave> : null}
          <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
            {a.texto_vigente ?? 'Sin texto cargado.'}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Para editores: pide a la IA voces del tesauro para esta fuente (quedan sugeridas, para revisar). */
function PedirVoces({ id, onListo }: { id: string; onListo: () => void }) {
  const editor = useEsEditor();
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  if (!editor) return null;
  const tipo = id.startsWith('n-') ? 'norma' : 'referencia';
  return (
    <View style={{ gap: 6, alignItems: 'flex-start' }}>
      <Boton
        titulo="Sugerir voces con IA"
        variante="secundario"
        chico
        cargando={cargando}
        onPress={async () => {
          setCargando(true);
          setAviso(null);
          try {
            await pedirVocesALaIA(tipo, id.slice(2));
            onListo();
          } catch (e) {
            setAviso(e instanceof Error ? e.message : String(e));
          } finally {
            setCargando(false);
          }
        }}
      />
      {aviso ? <TextoSuave chico>{aviso}</TextoSuave> : null}
    </View>
  );
}

