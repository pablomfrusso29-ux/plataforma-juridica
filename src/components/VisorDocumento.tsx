import { createElement, useEffect, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';

import { color, radio } from './tema';
import { Boton, TextoSuave } from './ui';

/** Tiempo de espera antes de suponer que el sitio no deja verse embebido. */
const ESPERA_MS = 4000;

/**
 * Muestra el documento embebido en un <iframe>. Solo en la web: en el
 * celular el documento se abre aparte con «Ver documento».
 * Muchos sitios oficiales no se dejan embeber; si no carga en 4 segundos se
 * reemplaza por una tarjeta para abrirlo en una pestaña nueva. Lo mismo si el
 * sitio está caído.
 * Si cambia el documento, usarlo con key={url} para empezar de cero.
 */
export function VisorDocumento({
  url,
  textoAbrir = 'Abrir en pestaña nueva',
}: {
  url: string | null;
  /** Texto del botón para abrir el documento aparte. */
  textoAbrir?: string;
}) {
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'bloqueado' | 'caido'>('cargando');

  useEffect(() => {
    if (!url) return;
    // Un documento de la propia app siempre se deja ver: si tarda, es la conexión.
    const propio = Platform.OS === 'web' && url.startsWith(`${window.location.origin}/`);
    const t = propio ? undefined : setTimeout(() => setEstado((e) => (e === 'cargando' ? 'bloqueado' : e)), ESPERA_MS);
    // Si el sitio está caído, el navegador muestra su página de error dentro del
    // recuadro y avisa que cargó igual: por eso se prueba la conexión aparte.
    const corte = new AbortController();
    if (Platform.OS === 'web') {
      fetch(url, { mode: 'no-cors', signal: corte.signal })
        .then(() => corte.abort())
        .catch(() => {
          if (!corte.signal.aborted) setEstado('caido');
        });
    }
    return () => {
      clearTimeout(t);
      corte.abort();
    };
  }, [url]);

  if (Platform.OS !== 'web') return null;

  if (!url) {
    return (
      <Tarjetita titulo="Sin documento en línea" texto="Esta fuente no tiene un enlace público para mostrar." />
    );
  }

  const abrir = () => Linking.openURL(url);

  if (estado === 'caido') {
    return (
      <Tarjetita titulo="El sitio no responde" texto="No se pudo abrir el documento en el sitio que lo publica. Puede ser un problema momentáneo.">
        <Boton titulo="Probar en una pestaña nueva" onPress={abrir} />
      </Tarjetita>
    );
  }

  if (estado === 'bloqueado') {
    return (
      <Tarjetita titulo="Este sitio no permite verlo acá" texto="El sitio oficial no deja mostrar el documento dentro de la app.">
        <Boton titulo={textoAbrir} onPress={abrir} />
      </Tarjetita>
    );
  }

  return (
    <View style={{ flex: 1, gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
        <Boton titulo={textoAbrir} variante="texto" chico onPress={abrir} />
      </View>
      <View
        style={{
          flex: 1,
          borderWidth: 1,
          borderColor: color.borde,
          borderRadius: radio.medio,
          overflow: 'hidden',
          backgroundColor: color.neutroSuave,
        }}>
        {createElement('iframe', {
          src: url,
          title: 'Documento de la fuente',
          onLoad: () => setEstado('listo'),
          style: { border: 0, width: '100%', height: '100%', backgroundColor: '#FFFFFF' },
        })}
      </View>
    </View>
  );
}

function Tarjetita({ titulo, texto, children }: { titulo: string; texto: string; children?: React.ReactNode }) {
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: color.borde,
        borderRadius: radio.medio,
        padding: 20,
        gap: 10,
        alignItems: 'flex-start',
        backgroundColor: color.superficie,
      }}>
      <Text style={{ fontSize: 17, fontWeight: '600', color: color.texto }}>{titulo}</Text>
      <TextoSuave>{texto}</TextoSuave>
      {children}
    </View>
  );
}
