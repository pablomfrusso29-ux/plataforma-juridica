import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { BUSCADOR_KAYEN } from '@/lib/kayen/enlace';

import { Aviso, Boton, TextoSuave } from './ui';

/**
 * Abre el expediente en Kayen, en el navegador del abogado y con su usuario.
 * Sin enlace guardado, abre el buscador y deja el número copiado.
 */
export function AbrirKayen({ enlace, numero }: { enlace: string | null; numero: string | null }) {
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function abrir() {
    setError(null);
    if (!enlace && numero) {
      // Sin esperar: en la web, el navegador solo deja copiar y abrir la
      // pestaña mientras dura el toque.
      Clipboard.setStringAsync(numero)
        .then(() => setMensaje(`Número ${numero} copiado: pegalo en «Carátula o N°».`))
        .catch(() => setMensaje(`Buscá el expediente ${numero} en Kayen.`));
    }
    Linking.openURL(enlace ?? BUSCADOR_KAYEN).catch(() => setError('No se pudo abrir Kayen.'));
  }

  return (
    <View style={{ gap: 6, alignItems: 'flex-start' }}>
      <Boton titulo={enlace ? 'Abrir en Kayen' : 'Buscar en Kayen'} variante="secundario" chico onPress={abrir} />
      <TextoSuave chico>
        {mensaje ??
          (enlace
            ? 'Se abre en otra pestaña, con tu usuario de Kayen.'
            : `Se abre en otra pestaña, con tu usuario de Kayen${numero ? ', y copia el número' : ''}. Para ir directo, pegá el enlace del expediente en «Editar datos».`)}
      </TextoSuave>
      {error ? <Aviso texto={error} /> : null}
    </View>
  );
}
