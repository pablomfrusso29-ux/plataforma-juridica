import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { AcordeonSumario } from '@/components/AcordeonSumario';
import { abrirAparte } from '@/components/CitaVerificable';
import { ElegirCaso } from '@/components/ElegirCaso';
import { CopiarCita } from '@/components/biblioteca/CopiarCita';
import { InsigniasDeFuente } from '@/components/biblioteca/Insignias';
import { Buscador } from '@/components/Buscador';
import { OriginalNorma } from '@/components/OriginalNorma';
import { Pestanas } from '@/components/Pestanas';
import { VocesDeFuente } from '@/components/SelectorVoces';
import { color, noche, radio, toque } from '@/components/tema';
import { Aviso, Boton, Cargando, Etiqueta, Pantalla, TextoSuave } from '@/components/ui';
import { VisorDocumento } from '@/components/VisorDocumento';
import { buscarEnNorma, citaDeArticulo, nombreDeArticulo } from '@/lib/articulosDeNorma';
import { agregarAlCaso, citaFormal, obtenerFicha, sitioDe, type Articulo, type Ficha } from '@/lib/biblioteca';
import { seVeAdentro } from '@/lib/citas';
import { descargarCopia, useCopiaDelFallo, type CopiaDelFallo } from '@/lib/copiaFallo';
import { formatoCorto } from '@/lib/fechas';
import { tieneCopia } from '@/lib/ubicarArticulos';
import { useCarga } from '@/lib/useCarga';

/** Desde este ancho, en la web, el análisis y el documento van lado a lado. */
const ANCHO_DOS_COLUMNAS = 900;

/** Ancho máximo del texto cuando no hay visor al lado, para que se lea bien. */
const ANCHO_LECTURA = 1100;

/** Con pocos artículos se ven todos de un vistazo. */
const ARTICULOS_SIN_BUSCADOR = 8;

export default function FichaDeFuente() {
  const { id, articulo } = useLocalSearchParams<{ id: string; articulo?: string }>();
  const { datos: f, error, cargando } = useCarga(() => obtenerFicha(id), id);
  const copia = useCopiaDelFallo(f?.copia ?? null);
  const { width, height } = useWindowDimensions();
  const dosColumnas = Platform.OS === 'web' && width >= ANCHO_DOS_COLUMNAS;
  const [vista, setVista] = useState<'articulado' | 'original'>('articulado');
  /** El último artículo que se abrió: el original se corre hasta ahí. */
  const [abierto, setAbierto] = useState<{ id: string; vez: number } | null>(articulo ? { id: articulo, vez: 1 } : null);
  const alAbrir = (articuloId: string) => setAbierto((a) => ({ id: articuloId, vez: (a?.vez ?? 0) + 1 }));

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

  const conCopia = Platform.OS === 'web' && f.id.startsWith('n-') && tieneCopia(f.url);
  const original = conCopia ? (
    <OriginalNorma key={f.id} normaId={f.id.slice(2)} url={f.url!} articulos={f.articulos} abierto={abierto} />
  ) : null;

  if (!dosColumnas) {
    return (
      <Pantalla arriba={false}>
        {titulo}
        <Encabezado f={f} copia={copia} />
        {original ? (
          <Pestanas
            items={[
              { id: 'articulado', titulo: 'Articulado' },
              { id: 'original', titulo: 'Original' },
            ]}
            valor={vista}
            onCambio={setVista}
          />
        ) : null}
        {original && vista === 'original' ? (
          <View style={{ height: Math.max(360, height - 180) }}>{original}</View>
        ) : (
          <PanelAnalisis
            f={f}
            buscado={articulo}
            abierto={abierto?.id}
            onAbrir={alAbrir}
            onVerOriginal={
              original
                ? (articuloId) => {
                    alAbrir(articuloId);
                    setVista('original');
                  }
                : undefined
            }
          />
        )}
      </Pantalla>
    );
  }

  // Sin documento también va el visor: avisa que la fuente no tiene enlace.
  const conVisor = conCopia || copia.cargando || !!copia.url || !f.url || seVeAdentro(f.url);

  return (
    <View style={{ flex: 1, backgroundColor: color.fondo }}>
      {titulo}
      <View
        style={{
          paddingHorizontal: 24,
          paddingVertical: 14,
          backgroundColor: color.superficie,
          borderBottomWidth: 1,
          borderBottomColor: color.borde,
        }}>
        <Encabezado f={f} copia={copia} />
      </View>
      <View style={{ flex: 1, flexDirection: 'row', gap: 16, minHeight: 0, padding: 16, paddingHorizontal: 24 }}>
        <ScrollView
          style={{ flex: 4 }}
          contentContainerStyle={{ paddingBottom: 24, width: '100%', maxWidth: conVisor ? undefined : ANCHO_LECTURA }}>
          <PanelAnalisis f={f} buscado={articulo} abierto={abierto?.id} onAbrir={alAbrir} />
        </ScrollView>
        {conVisor ? (
          <View style={{ flex: 6 }}>
            {original ??
              (copia.cargando ? (
                <TextoSuave>Abriendo la sentencia…</TextoSuave>
              ) : copia.url ? (
                <VisorDocumento key={copia.url} url={`${copia.url}#navpanes=0&view=FitH`} />
              ) : (
                <VisorDocumento key={f.url ?? 'sin-url'} url={f.url} />
              ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Encabezado({ f, copia }: { f: Ficha; copia: CopiaDelFallo }) {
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
      <InsigniasDeFuente f={f} />
      <Text selectable style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: color.texto }}>
        {f.titulo}
      </Text>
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
        {f.copia && (copia.cargando || copia.url) ? (
          <>
            <Boton titulo="Abrir la sentencia" cargando={copia.cargando} onPress={() => copia.url && abrirAparte(copia.url)} />
            {Platform.OS === 'web' ? (
              <Boton
                titulo="Descargar"
                accesible="Descargar la sentencia"
                variante="secundario"
                deshabilitado={!copia.url}
                onPress={() => copia.url && descargarCopia(copia.url, f.titulo)}
              />
            ) : null}
            {f.url ? <Boton titulo="Ver en el sitio oficial" variante="secundario" onPress={() => f.url && abrirAparte(f.url)} /> : null}
          </>
        ) : (
          <Boton titulo="Ver documento" deshabilitado={!f.url} onPress={() => f.url && abrirAparte(f.url)} />
        )}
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
      {!f.url ? <TextoSuave chico>{copia.url
            ? 'Esta fuente no tiene enlace público: no se puede agregar a un caso.'
            : 'Esta fuente no tiene enlace público: no se puede abrir ni agregar a un caso.'}</TextoSuave> : null}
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

function PanelAnalisis({
  f,
  buscado,
  abierto,
  onAbrir,
  onVerOriginal,
}: {
  f: Ficha;
  /** Artículo que se buscó: va primero, para no recorrer toda la norma. */
  buscado?: string;
  /** Artículo que se abrió último: sigue abierto al volver de «Original». */
  abierto?: string;
  onAbrir: (articuloId: string) => void;
  /** En el celular, lleva al original en ese artículo. */
  onVerOriginal?: (articuloId: string) => void;
}) {
  const irAVoz = (voz: string) => router.navigate({ pathname: '/biblioteca', params: { voz } });
  const sitio = sitioDe(f.url);
  const esNorma = f.tipo === 'norma' && f.id.startsWith('n-');
  const [busqueda, setBusqueda] = useState('');
  // El que se vino a ver va primero, salvo que se busque otro.
  const articulos = busqueda.trim()
    ? buscarEnNorma(f.articulos, busqueda)
    : [...f.articulos.filter((a) => a.id === buscado), ...f.articulos.filter((a) => a.id !== buscado)];

  return (
    <View style={{ borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, overflow: 'hidden' }}>
      <View style={{ backgroundColor: noche.fondo, paddingHorizontal: 16, paddingVertical: 12 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>{esNorma ? 'Articulado' : 'Análisis'}</Text>
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 14, gap: 10, backgroundColor: color.superficie }}>
        {esNorma ? (
          f.articulos.length > 0 ? (
            <>
              {f.articulos.length > ARTICULOS_SIN_BUSCADOR ? (
                <View style={{ flexDirection: 'row', paddingTop: 10 }}>
                  <Buscador etiqueta="Buscar un artículo en esta norma" valor={busqueda} onCambio={setBusqueda} ejemplo="Buscar en esta norma: número o palabra" />
                </View>
              ) : null}
              {busqueda.trim() ? (
                <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: color.textoSuave }}>
                  {articulos.length === 0 ? 'Ningún artículo coincide.' : `${articulos.length} de ${f.articulos.length} artículos`}
                </Text>
              ) : null}
              {articulos.map((a) => (
                <ArticuloPlegable key={a.id} a={a} norma={f.titulo} abiertoAlInicio={a.id === abierto} onAbrir={onAbrir} onVerOriginal={onVerOriginal} />
              ))}
            </>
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

function ArticuloPlegable({
  a,
  norma,
  abiertoAlInicio,
  onAbrir,
  onVerOriginal,
}: {
  a: Articulo;
  /** Título de la norma, para la cita. */
  norma: string;
  abiertoAlInicio: boolean;
  onAbrir: (articuloId: string) => void;
  onVerOriginal?: (articuloId: string) => void;
}) {
  const [abierto, setAbierto] = useState(abiertoAlInicio);
  const nombre = nombreDeArticulo(a);
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: color.borde }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: abierto }}
        onPress={() => {
          setAbierto(!abierto);
          if (!abierto) onAbrir(a.id);
        }}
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
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <CopiarCita cita={citaDeArticulo(a, norma)} de={nombre} />
            {onVerOriginal ? <Boton titulo="Ver en el original" variante="suave" chico onPress={() => onVerOriginal(a.id)} /> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}
