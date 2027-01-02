import type { ErrorBoundaryProps } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { color } from '@/components/tema';
import { Boton, TextoSuave } from '@/components/ui';
import { anotarError } from '@/lib/fallas';

const MARCA = 'recargada-por-version';
/** Si volvió a fallar tan pronto, no es por una versión vieja: se muestra el aviso. */
const ESPERA = 30_000;

/**
 * Al publicar otra versión, los archivos de la anterior dejan de existir: una
 * pestaña que quedó abierta no puede traer las pantallas que todavía no usó.
 */
const esDeOtraVersion = (e: Error) =>
  Platform.OS === 'web' && (e.name === 'AsyncRequireError' || /Requiring unknown module|Loading module .* failed/.test(e.message));

/** true si conviene recargar sola: una vez, para no quedar dando vueltas. */
function puedeRecargar(e: Error): boolean {
  if (!esDeOtraVersion(e)) return false;
  try {
    return Date.now() - Number(sessionStorage.getItem(MARCA) ?? 0) > ESPERA;
  } catch {
    return false;
  }
}

/** Lo que se ve si una pantalla falla, en lugar de quedar en blanco. */
export function PantallaDeError({ error, retry }: ErrorBoundaryProps) {
  const [recarga] = useState(() => puedeRecargar(error));

  useEffect(() => {
    if (!recarga) {
      anotarError('pantalla', error);
      return;
    }
    sessionStorage.setItem(MARCA, String(Date.now()));
    window.location.reload();
  }, [recarga, error]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: color.fondo }}>
      {recarga ? (
        <TextoSuave>Hay una versión nueva de la app. Cargando…</TextoSuave>
      ) : (
        <>
          <Text style={{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: color.texto }}>No se pudo abrir esta pantalla</Text>
          <TextoSuave>Lo que ya guardaste está a salvo. Volvé a cargarla.</TextoSuave>
          <Boton titulo="Volver a cargar" onPress={() => (Platform.OS === 'web' ? window.location.reload() : void retry())} />
        </>
      )}
    </View>
  );
}
