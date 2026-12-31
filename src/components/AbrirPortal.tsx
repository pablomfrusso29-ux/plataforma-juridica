import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { portalDe, type Jurisdiccion } from '@/lib/portales/portales';

import { Aviso, Boton, TextoSuave } from './ui';

/**
 * Abre el expediente en el portal judicial de su jurisdicción, en el navegador
 * del abogado y con su usuario. Sin enlace guardado, abre el buscador y deja el
 * número copiado.
 */
export function AbrirPortal({ jurisdiccion, enlace, numero, compacto }: { jurisdiccion: Jurisdiccion; enlace: string | null; numero: string | null; /** En el encabezado: explica recién después de tocarlo. */ compacto?: boolean }) {
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const portal = portalDe(jurisdiccion);
  if (!portal) return null;
  const { nombre, buscador, acceso } = portal;

  function abrir() {
    setError(null);
    if (!enlace && numero) {
      // Sin esperar: en la web, el navegador solo deja copiar y abrir la
      // pestaña mientras dura el toque.
      Clipboard.setStringAsync(numero)
        .then(() => setMensaje(`Número ${numero} copiado: pegalo en el buscador.`))
        .catch(() => setMensaje(`Buscá el expediente ${numero} en ${nombre}.`));
    }
    Linking.openURL(enlace ?? buscador).catch(() => setError(`No se pudo abrir ${nombre}.`));
  }

  return (
    <View style={{ gap: 6, alignItems: 'flex-start' }}>
      <Boton titulo={`${enlace ? 'Abrir' : 'Buscar'} en ${nombre}`} icono="afuera" variante="secundario" chico onPress={abrir} />
      {compacto && !mensaje ? null : <TextoSuave chico>
        {mensaje ??
          (enlace
            ? 'Se abre en otra pestaña el enlace que guardaste.'
            : `${acceso}${numero ? ' El número queda copiado.' : ''}`)}
      </TextoSuave>}
      {error ? <Aviso texto={error} /> : null}
    </View>
  );
}
