// Dónde guarda Supabase la sesión del abogado en el celular.
//
// En vez de AsyncStorage (texto sin cifrar en el teléfono) se usa
// expo-secure-store: el Llavero (Keychain) en iPhone y el Keystore en
// Android. La sesión se guarda solo en este dispositivo, no viaja en las
// copias de seguridad, y se lee solo con el teléfono desbloqueado.
//
// Algunos iPhone rechazan valores de más de ~2 KB, y la sesión de Supabase
// puede pasar ese tamaño, así que se guarda partida en trozos.
//
// En la web no hay almacenamiento seguro equivalente: ahí se sigue usando
// el almacenamiento del navegador (ver supabase.ts).

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const OPCIONES: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const TAMANO_TROZO = 1800;

/** SecureStore solo acepta letras, números, ".", "-" y "_" en las claves. */
function claveSegura(clave: string) {
  return clave.replace(/[^\w.-]/g, '_');
}

async function leer(clave: string): Promise<string | null> {
  const base = claveSegura(clave);
  const cantidad = await SecureStore.getItemAsync(`${base}.n`, OPCIONES);
  if (cantidad === null) return null;
  const n = Number(cantidad);
  const trozos: string[] = [];
  for (let i = 0; i < n; i++) {
    const trozo = await SecureStore.getItemAsync(`${base}.${i}`, OPCIONES);
    // Si falta un trozo, la sesión está incompleta: mejor pedir ingresar de nuevo.
    if (trozo === null) return null;
    trozos.push(trozo);
  }
  return trozos.join('');
}

async function borrar(clave: string): Promise<void> {
  const base = claveSegura(clave);
  const cantidad = await SecureStore.getItemAsync(`${base}.n`, OPCIONES);
  if (cantidad !== null) {
    for (let i = 0; i < Number(cantidad); i++) {
      await SecureStore.deleteItemAsync(`${base}.${i}`, OPCIONES);
    }
  }
  await SecureStore.deleteItemAsync(`${base}.n`, OPCIONES);
}

async function guardar(clave: string, valor: string): Promise<void> {
  await borrar(clave);
  const base = claveSegura(clave);
  const n = Math.ceil(valor.length / TAMANO_TROZO);
  for (let i = 0; i < n; i++) {
    await SecureStore.setItemAsync(`${base}.${i}`, valor.slice(i * TAMANO_TROZO, (i + 1) * TAMANO_TROZO), OPCIONES);
  }
  // La cantidad va al final: si se corta a mitad de camino, no queda una sesión a medias.
  await SecureStore.setItemAsync(`${base}.n`, String(n), OPCIONES);
}

/** Adaptador con la forma que espera supabase-js en `auth.storage`. */
export const almacenSeguro = {
  async getItem(clave: string): Promise<string | null> {
    const valor = await leer(clave);
    if (valor !== null) return valor;
    // Sesiones guardadas por versiones anteriores de la app en AsyncStorage:
    // se pasan al almacenamiento seguro y se borran de donde estaban.
    const anterior = await AsyncStorage.getItem(clave);
    if (anterior === null) return null;
    await guardar(clave, anterior);
    await AsyncStorage.removeItem(clave);
    return anterior;
  },
  async setItem(clave: string, valor: string): Promise<void> {
    await guardar(clave, valor);
  },
  async removeItem(clave: string): Promise<void> {
    await borrar(clave);
    await AsyncStorage.removeItem(clave);
  },
};
