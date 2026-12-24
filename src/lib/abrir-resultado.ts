// Abre un resultado de la biblioteca: su ficha en la app o, para los fallos del
// índice propio de Tierra del Fuego, el enlace oficial del Poder Judicial.

import { router } from 'expo-router';
import { Linking } from 'react-native';

import { destinoDeResultado, type Resultado } from './biblioteca';

export function abrirResultado(r: Pick<Resultado, 'tipo' | 'fuente_id' | 'norma_id' | 'url'>) {
  if (r.tipo === 'fallo_tdf' && r.url) {
    void Linking.openURL(r.url);
    return;
  }
  router.push(destinoDeResultado(r));
}
