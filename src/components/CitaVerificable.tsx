// Citas verificables: a un lado la cita y al otro el documento oficial, con el
// pasaje marcado. En escritorio el panel va al lado del tablero; en celular se
// abre sobre la cita, a pantalla completa.
import * as Clipboard from 'expo-clipboard';
import { router, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, Text, View } from 'react-native';

import { dondeLeer, modoVisor, nombreCorto, paginaDe, partirPorPasaje, urlParaVisor } from '@/lib/citas';
import { citaParaCopiar, rutaFicha } from '@/lib/tablero';
import { supabase } from '@/lib/supabase';
import { NOMBRE_POSICION, type FuenteProblema } from '@/lib/tipos';

import { color, radio } from './tema';
import { Boton, TextoSuave } from './ui';
import { VisorDocumento } from './VisorDocumento';

/** Amarillo de resaltador, como en el papel. */
export const MARCA = '#FFE14D';
export const MARCA_SUAVE = '#FFF6C2';

/** Abre el documento aparte: en la web, pestaña nueva; en el celular, sobre la app. */
export function abrirAparte(url: string) {
  if (Platform.OS === 'web') return Linking.openURL(url);
  return WebBrowser.openBrowserAsync(url);
}

/** El pasaje citado, marcado en amarillo. */
export function PasajeMarcado({ pasaje, chico }: { pasaje: string; chico?: boolean }) {
  return (
    <Text selectable style={{ fontSize: chico ? 14 : 16, lineHeight: chico ? 21 : 25, color: color.texto, fontFamily: Platform.select({ web: 'Georgia, serif', default: undefined }) }}>
      «<Text style={{ backgroundColor: MARCA }}>{pasaje}</Text>»
    </Text>
  );
}

function TextoConMarca({ texto, pasaje }: { texto: string; pasaje: string | null }) {
  const tramos = partirPorPasaje(texto, pasaje);
  return (
    <View style={{ backgroundColor: '#FFFFFF', padding: 24, borderRadius: radio.chico, borderWidth: 1, borderColor: color.borde }}>
      <Text selectable style={{ fontSize: 17, lineHeight: 28, color: '#111111', fontFamily: Platform.select({ web: 'Georgia, serif', default: undefined }) }}>
        {tramos.map((t, i) =>
          t.marcado ? (
            <Text key={i} style={{ backgroundColor: MARCA }}>
              {t.texto}
            </Text>
          ) : (
            t.texto
          ),
        )}
      </Text>
    </View>
  );
}

function Tarjetita({ titulo, texto, children }: { titulo: string; texto: string; children?: React.ReactNode }) {
  return (
    <View style={{ backgroundColor: color.superficie, borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, padding: 20, gap: 10, alignItems: 'flex-start' }}>
      <Text style={{ fontSize: 17, fontWeight: '600', color: color.texto }}>{titulo}</Text>
      <TextoSuave>{texto}</TextoSuave>
      {children}
    </View>
  );
}

/**
 * La copia propia del PDF de un fallo, para leerlo al lado en la página citada.
 * Solo en la web y solo para quien tiene permiso (tabla fallos_lectores); si
 * no, queda en null y se ofrece el enlace oficial, como siempre.
 */
function useCopiaDelFallo(f: FuenteProblema): { cargando: boolean; url: string | null } {
  const id = Platform.OS === 'web' && f.fuente_tipo === 'fallo' ? f.fuente_id : null;
  const [copia, setCopia] = useState<{ id: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let vigente = true;
    let url: string | null = null;
    supabase.storage
      .from('fallos')
      .download(`${id}.pdf`)
      .then(({ data }) => {
        if (!vigente) return;
        url = data ? URL.createObjectURL(data) : null;
        setCopia({ id, url });
      })
      .catch(() => {
        if (vigente) setCopia({ id, url: null });
      });
    return () => {
      vigente = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  const lista = copia && copia.id === id ? copia : null;
  return { cargando: !!id && !lista, url: lista?.url ?? null };
}

/**
 * El documento de una fuente con su pasaje marcado. `onCerrar` muestra el
 * botón para volver a las citas.
 */
export function PanelDocumento({
  f,
  onCerrar,
  textoCerrar = 'Cerrar',
  acciones,
}: {
  f: FuenteProblema;
  onCerrar?: () => void;
  textoCerrar?: string;
  /** Más botones para esta fuente (agregar al caso, descartar…). */
  acciones?: React.ReactNode;
}) {
  const [aviso, setAviso] = useState<string | null>(null);
  const web = Platform.OS === 'web';
  const modo = modoVisor(f, web);
  const pagina = f.pagina ?? paginaDe(f.url);
  const copia = useCopiaDelFallo(f);
  const ficha = rutaFicha(f);
  const donde = dondeLeer(f);
  const urlOriginal = modo.tipo === 'embebido' || modo.tipo === 'externo' ? modo.url : f.url;

  const abrir = (url: string) => {
    abrirAparte(url)?.catch?.(() => setAviso('No se pudo abrir el enlace.'));
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.neutroSuave }} contentContainerStyle={{ flexGrow: 1 }}>
      {/* Barra: quién, dónde y cómo abrir el original */}
      <View style={{ backgroundColor: color.superficie, borderBottomWidth: 1, borderColor: color.borde, padding: 14, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ flex: 1, gap: 2 }}>
            {donde ? <TextoSuave chico>{donde}</TextoSuave> : null}
            <Text selectable style={{ fontSize: 16, lineHeight: 21, fontWeight: '700', color: color.texto }}>
              {nombreCorto(f.titulo).resto ? nombreCorto(f.titulo).corto : f.cita || f.titulo}
            </Text>
          </View>
          {onCerrar ? <Boton titulo={textoCerrar} variante="secundario" chico onPress={onCerrar} /> : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {urlOriginal ? (
            <Boton
              titulo={pagina && (modo.tipo === 'embebido' || modo.tipo === 'externo') && modo.sitio.conPagina ? `Abrir el original en la p. ${pagina}` : 'Abrir el original'}
              variante="secundario"
              chico
              onPress={() => abrir(urlOriginal)}
            />
          ) : null}
          {ficha ? (
            <Boton
              titulo="Ver ficha"
              variante="texto"
              chico
              onPress={() => {
                onCerrar?.();
                router.push(ficha as Href);
              }}
            />
          ) : null}
          <Boton
            titulo="Copiar cita"
            variante="texto"
            chico
            onPress={async () => {
              await Clipboard.setStringAsync(citaParaCopiar(f));
              setAviso('Cita copiada');
            }}
          />
          {acciones}
        </View>
        {aviso ? <TextoSuave chico>{aviso}</TextoSuave> : null}
      </View>

      {/* Pasaje citado y por qué aplica */}
      <View style={{ backgroundColor: MARCA_SUAVE, borderBottomWidth: 1, borderColor: '#EADB8A', padding: 14, gap: 6 }}>
        <Text style={{ fontSize: 13, fontWeight: '700', letterSpacing: 0.6, color: color.texto, textTransform: 'uppercase' }}>
          {NOMBRE_POSICION[f.posicion]} · Por qué aplica
        </Text>
        <Text selectable style={{ fontSize: 15, lineHeight: 22, color: color.texto }}>
          {f.por_que}
        </Text>
        {f.pasaje && modo.tipo !== 'texto' ? (
          <>
            <Text style={{ fontSize: 13, fontWeight: '700', color: color.texto, marginTop: 4 }}>
              Pasaje citado{pagina ? `, p. ${pagina}` : ''}
            </Text>
            <PasajeMarcado pasaje={f.pasaje} />
          </>
        ) : null}
        {!f.pasaje ? <TextoSuave chico>Sin pasaje marcado: leé el documento para confirmar que dice lo que se cita.</TextoSuave> : null}
      </View>

      {/* El documento */}
      {copia.cargando ? (
        <View style={{ padding: 14 }}>
          <TextoSuave>Abriendo el fallo…</TextoSuave>
        </View>
      ) : copia.url ? (
        <View style={{ flex: 1, padding: 14, gap: 8, minHeight: 560 }}>
          <VisorDocumento key={copia.url} url={`${copia.url}#${pagina ? `page=${pagina}&` : ''}navpanes=0&view=FitH`} />
          <TextoSuave chico>
            Copia del fallo publicado en Juris{pagina ? `, abierta en la p. ${pagina}` : ''}. El pasaje citado está copiado arriba. Para
            cotejar con la fuente oficial, tocá «Abrir el original».
          </TextoSuave>
        </View>
      ) : modo.tipo === 'texto' ? (
        <View style={{ padding: 14, gap: 8 }}>
          <TextoConMarca texto={modo.texto} pasaje={f.pasaje} />
          <TextoSuave chico>
            {f.origen === 'ccyc' ? 'Texto oficial del artículo.' : 'Texto de la Biblioteca.'}
            {f.pasaje ? ' El resaltado amarillo es agregado.' : ''}
          </TextoSuave>
        </View>
      ) : modo.tipo === 'embebido' && web ? (
        <View style={{ flex: 1, padding: 14, gap: 8, minHeight: 560 }}>
          <VisorDocumento key={modo.url} url={urlParaVisor(modo.url)} textoAbrir="Abrir en pestaña nueva" />
          <TextoSuave chico>
            Documento oficial ({modo.sitio.nombre})
            {pagina && modo.sitio.conPagina ? `, abierto en la p. ${pagina}` : ''}. El sitio no deja marcar el pasaje adentro: arriba está copiado
            {pagina && !modo.sitio.conPagina ? ` y está en la p. ${pagina}` : ''}.
          </TextoSuave>
        </View>
      ) : modo.tipo === 'embebido' || modo.tipo === 'externo' ? (
        <View style={{ padding: 14 }}>
          <Tarjetita
            titulo={modo.tipo === 'externo' ? `${modo.sitio.nombre} no deja mostrarlo acá` : `Documento de ${modo.sitio.nombre}`}
            texto={
              modo.tipo === 'externo'
                ? `Se abre ${web ? 'en otra pestaña' : 'aparte'}${pagina && modo.sitio.conPagina ? `, en la página ${pagina}` : ''}. Buscá ahí el pasaje marcado arriba.`
                : 'Se abre sobre la app. Buscá ahí el pasaje marcado arriba.'
            }>
            <Boton titulo={pagina && modo.sitio.conPagina ? `Abrir en la página ${pagina}` : 'Abrir el documento'} onPress={() => abrir(modo.url)} />
          </Tarjetita>
        </View>
      ) : (
        <View style={{ padding: 14 }}>
          <Tarjetita
            titulo="Sin documento en línea"
            texto={ficha ? 'Esta fuente está en la Biblioteca pero no tiene un enlace público.' : 'Esta fuente no tiene un enlace para verificarla.'}
          />
        </View>
      )}
    </ScrollView>
  );
}
