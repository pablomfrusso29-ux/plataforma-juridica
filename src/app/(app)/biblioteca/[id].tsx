import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { AcordeonSumario } from '@/components/AcordeonSumario';
import { abrirAparte } from '@/components/CitaVerificable';
import { ElegirCaso } from '@/components/ElegirCaso';
import { InsigniaTipo } from '@/components/InsigniaTipo';
import { VocesDeFuente } from '@/components/SelectorVoces';
import { color, noche, radio, toque } from '@/components/tema';
import { Aviso, Boton, Cargando, Etiqueta, Pantalla, TextoSuave } from '@/components/ui';
import { VisorDocumento } from '@/components/VisorDocumento';
import { agregarAlCaso, citaFormal, obtenerFicha, sitioDe, type Articulo, type Ficha } from '@/lib/biblioteca';
import { seVeAdentro } from '@/lib/citas';
import { formatoCorto } from '@/lib/fechas';
import { useCarga } from '@/lib/useCarga';

/** Desde este ancho, en la web, el análisis y el documento van lado a lado. */
const ANCHO_DOS_COLUMNAS = 900;

/** Ancho máximo del texto cuando no hay visor al lado, para que se lea bien. */
const ANCHO_LECTURA = 1100;

export default function FichaDeFuente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { datos: f, error, cargando } = useCarga(() => obtenerFicha(id), id);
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
        <PanelAnalisis f={f} />
      </Pantalla>
    );
  }

  // Sin documento también va el visor: avisa que la fuente no tiene enlace.
  const conVisor = !f.url || seVeAdentro(f.url);

  return (
    <View style={{ flex: 1, backgroundColor: color.fondo }}>
      {titulo}
      <View
        style={{
          paddingHorizontal: 24,
          paddingBottom: 14,
          backgroundColor: color.superficie,
          borderBottomWidth: 1,
          borderBottomColor: color.borde,
        }}>
        <Encabezado f={f} />
      </View>
      <View style={{ flex: 1, flexDirection: 'row', gap: 16, minHeight: 0, padding: 16, paddingHorizontal: 24 }}>
        <ScrollView
          style={{ flex: 4 }}
          contentContainerStyle={{ paddingBottom: 24, width: '100%', maxWidth: conVisor ? undefined : ANCHO_LECTURA }}>
          <PanelAnalisis f={f} />
        </ScrollView>
        {conVisor ? (
          <View style={{ flex: 6 }}>
            <VisorDocumento key={f.url ?? 'sin-url'} url={f.url} />
          </View>
        ) : null}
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
        <Text selectable style={{ flex: 1, fontSize: 24, lineHeight: 30, fontWeight: '700', color: color.texto }}>
          {f.titulo}
        </Text>
      </View>
      {f.organo ? <TextoSuave>{f.organo}</TextoSuave> : null}
      {identificacion ? <TextoSuave>{identificacion}</TextoSuave> : null}
      {f.norma ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: `n-${f.norma!.id}` } })}>
          <Text style={{ fontSize: 14, color: color.primario }}>Referida a: {f.norma.titulo}</Text>
        </Pressable>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
        <Boton
          titulo="Ver documento"
          deshabilitado={!f.url}
          onPress={() => f.url && abrirAparte(f.url)}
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

function PanelAnalisis({ f }: { f: Ficha }) {
  const irAVoz = (voz: string) => router.navigate({ pathname: '/biblioteca', params: { voz } });
  const sitio = sitioDe(f.url);
  const esNorma = f.tipo === 'norma' && f.id.startsWith('n-');

  return (
    <View style={{ borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, overflow: 'hidden' }}>
      <View style={{ backgroundColor: noche.fondo, paddingHorizontal: 16, paddingVertical: 12 }}>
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
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 10, marginTop: 4 }}>
          <TextoSuave chico>
            {sitio ? `Fuente: ${sitio}` : 'Fuente: sin enlace público'}
            {f.consultadaEl ? ` · consultada el ${formatoCorto(f.consultadaEl)}` : ''}
          </TextoSuave>
          {f.nota ? <TextoSuave chico>{f.nota}</TextoSuave> : null}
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
