import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { CopiarCita } from '@/components/biblioteca/CopiarCita';
import { InsigniaTipo } from '@/components/InsigniaTipo';
import { VocesDeFuente } from '@/components/SelectorVoces';
import { color, noche, radio, toque } from '@/components/tema';
import { Aviso, Boton, Cargando, Etiqueta, Pantalla, TextoSuave, estilos } from '@/components/ui';
import { VisorDocumento } from '@/components/VisorDocumento';
import { TITULO_CCYC } from '@/lib/busquedaBiblioteca';
import {
  enlaceComentario,
  esNumeroValido,
  obtenerArticulo,
  paginaDelLibro,
  PRIMER_ARTICULO,
  ULTIMO_ARTICULO,
  URL_INFOLEG,
  type VistaArticulo,
} from '@/lib/ccyc';
import { useCarga } from '@/lib/useCarga';

const ANCHO_DOS_COLUMNAS = 900;

export default function ArticuloCcyc() {
  const params = useLocalSearchParams<{ articulo: string }>();
  const numero = Number(params.articulo);
  const valido = esNumeroValido(numero);
  const { datos, error, cargando } = useCarga(
    () => (valido ? obtenerArticulo(numero) : Promise.resolve(null)),
    String(numero),
  );
  const { width } = useWindowDimensions();
  const dosColumnas = Platform.OS === 'web' && width >= ANCHO_DOS_COLUMNAS;

  const barra = <BarraNavegacion numero={valido ? numero : null} />;
  const encabezado = <Stack.Screen options={{ title: valido ? `CCyC, art. ${numero}` : 'Código Civil y Comercial' }} />;

  if (!valido || error || (!cargando && !datos)) {
    return (
      <Pantalla arriba={false}>
        {encabezado}
        {barra}
        <Aviso texto={error ?? `El Código tiene los artículos ${PRIMER_ARTICULO} a ${ULTIMO_ARTICULO}.`} />
      </Pantalla>
    );
  }
  if (!datos) {
    return (
      <Pantalla arriba={false}>
        {encabezado}
        {barra}
        <Cargando />
      </Pantalla>
    );
  }

  if (!dosColumnas) {
    return (
      <Pantalla arriba={false}>
        {encabezado}
        {barra}
        <ColumnaArticulo v={datos} conBotonComentario />
      </Pantalla>
    );
  }

  const urlComentario = datos.comentario ? enlaceComentario(datos.comentario) : null;
  return (
    <View style={{ flex: 1, backgroundColor: color.fondo, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16, gap: 14 }}>
      {encabezado}
      {barra}
      <View style={{ flex: 1, flexDirection: 'row', gap: 16, minHeight: 0 }}>
        <ScrollView style={{ flex: 4 }} contentContainerStyle={{ paddingBottom: 24, gap: 12 }}>
          <ColumnaArticulo v={datos} />
        </ScrollView>
        <View style={{ flex: 6 }}>
          {urlComentario ? (
            <VisorDocumento key={urlComentario} url={urlComentario} textoAbrir="Abrir comentario en pestaña nueva" />
          ) : (
            <SinComentario />
          )}
        </View>
      </View>
    </View>
  );
}

/** «Ir al artículo» y flechas para el anterior y el siguiente. */
function BarraNavegacion({ numero }: { numero: number | null }) {
  const [texto, setTexto] = useState('');
  const ir = (n: number) => router.setParams({ articulo: String(n) });
  const irAlEscrito = () => {
    const n = Number(texto.replace(/\D/g, ''));
    if (esNumeroValido(n)) {
      ir(n);
      setTexto('');
    }
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Flecha
        texto="‹"
        etiqueta="Artículo anterior"
        deshabilitada={!numero || numero <= PRIMER_ARTICULO}
        onPress={() => numero && ir(numero - 1)}
      />
      <TextInput
        value={texto}
        onChangeText={setTexto}
        onSubmitEditing={irAlEscrito}
        placeholder="Ir al artículo"
        placeholderTextColor={color.textoAyuda}
        keyboardType="number-pad"
        returnKeyType="go"
        accessibilityLabel="Ir al artículo"
        style={[estilos.campo, { flex: 1, width: 0, minWidth: 0, maxWidth: 320 }]}
      />
      <Boton titulo="Ir" chico variante="secundario" onPress={irAlEscrito} />
      <Flecha
        texto="›"
        etiqueta="Artículo siguiente"
        deshabilitada={!numero || numero >= ULTIMO_ARTICULO}
        onPress={() => numero && ir(numero + 1)}
      />
    </View>
  );
}

function Flecha({
  texto,
  etiqueta,
  deshabilitada,
  onPress,
}: {
  texto: string;
  etiqueta: string;
  deshabilitada: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: deshabilitada }}
      disabled={deshabilitada}
      onPress={onPress}
      style={({ pressed }) => [
        {
          width: toque,
          height: toque,
          borderRadius: radio.chico,
          borderWidth: 1,
          borderColor: color.bordeFuerte,
          alignItems: 'center',
          justifyContent: 'center',
        },
        (pressed || deshabilitada) && { opacity: 0.4 },
      ]}>
      <Text style={{ fontSize: 26, lineHeight: 28, color: color.primario }}>{texto}</Text>
    </Pressable>
  );
}

function ColumnaArticulo({ v, conBotonComentario }: { v: VistaArticulo; conBotonComentario?: boolean }) {
  const a = v.articulo;
  const ubicacion = a ? [a.libro, a.titulo, a.capitulo, a.seccion].filter(Boolean) : [];
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 6 }}>
        <Text style={{ fontSize: 24, lineHeight: 30, fontWeight: '700', color: color.texto }}>
          Artículo {v.numero}
          {a?.epigrafe ? `. ${a.epigrafe}` : null}
        </Text>
        {ubicacion.map((u) => (
          <TextoSuave key={u}>{u}</TextoSuave>
        ))}
      </View>

      {conBotonComentario ? (
        v.comentario ? (
          <View style={{ flexDirection: 'row' }}>
            <Boton titulo="Ver comentario" onPress={() => WebBrowser.openBrowserAsync(enlaceComentario(v.comentario!))} />
          </View>
        ) : (
          <SinComentario />
        )
      ) : null}

      <View
        style={{
          borderWidth: 1,
          borderColor: color.borde,
          borderRadius: radio.medio,
          overflow: 'hidden',
          backgroundColor: color.superficie,
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: noche.fondo, paddingHorizontal: 16, paddingVertical: 8, minHeight: 48 }}>
          <Text style={{ flex: 1, color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>Texto vigente</Text>
          <CopiarCita key={v.numero} cita={`Art. ${v.numero}, ${TITULO_CCYC}`} de={`Art. ${v.numero}`} />
        </View>
        <View style={{ padding: 16, gap: 10 }}>
          {a ? (
            <Text selectable style={{ fontSize: 16, lineHeight: 24, color: color.texto }}>
              {a.texto}
            </Text>
          ) : (
            <>
              <TextoSuave>Todavía no está cargado el texto de este artículo.</TextoSuave>
              <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(URL_INFOLEG)}>
                <Text style={{ fontSize: 15, color: color.primario, textDecorationLine: 'underline' }}>
                  Leerlo en InfoLEG (Ley 26.994)
                </Text>
              </Pressable>
            </>
          )}
          <TextoSuave chico>Texto: Ley 26.994, texto oficial en InfoLEG.</TextoSuave>
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>Voces</Text>
        <VocesDeFuente voces={v.voces} />
      </View>

      <View style={{ gap: 4 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: color.texto }}>En la biblioteca</Text>
        {v.referencias.length === 0 ? <TextoSuave>No hay referencias que citen este artículo.</TextoSuave> : null}
        {v.referencias.map((r) => (
          <Pressable
            key={r.id}
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/biblioteca/[id]', params: { id: r.id } })}
            style={({ pressed }) => [
              { flexDirection: 'row', gap: 8, paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.borde },
              pressed && { opacity: 0.6 },
            ]}>
            <InsigniaTipo tipo={r.tipo} chica />
            <Text style={{ flex: 1, fontSize: 14, color: color.texto }}>{r.titulo}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ borderTopWidth: 1, borderTopColor: color.borde, paddingTop: 10 }}>
        <TextoSuave chico>
          {v.comentario
            ? `Comentario: Código Civil y Comercial de la Nación Comentado, Infojus, ed. 2022, tomo ${v.comentario.tomo}, p. ${paginaDelLibro(v.comentario)}.`
            : 'Sin comentario en esta edición.'}
        </TextoSuave>
      </View>
    </View>
  );
}

function SinComentario() {
  return (
    <View style={{ borderWidth: 1, borderColor: color.borde, borderRadius: radio.medio, padding: 16, backgroundColor: color.superficie, gap: 6 }}>
      <Etiqueta texto="Sin comentario en esta edición" />
      <TextoSuave>El Código Civil y Comercial Comentado de Infojus (ed. 2022) llega hasta el artículo 2276.</TextoSuave>
    </View>
  );
}
