// Baja la planilla modelo: en la web se descarga; en el teléfono se abre el menú de compartir.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { planillaModelo } from './columnas';
import { escribirXlsx } from './planilla';

const TIPO = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const NOMBRE = 'planilla-modelo-causas.xlsx';

export async function bajarModelo(): Promise<void> {
  const datos = escribirXlsx(planillaModelo());
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([datos as Uint8Array<ArrayBuffer>], { type: TIPO }));
    const a = document.createElement('a');
    a.href = url;
    a.download = NOMBRE;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }
  const archivo = new File(Paths.cache, NOMBRE);
  if (archivo.exists) archivo.delete();
  archivo.create();
  archivo.write(datos);
  await Sharing.shareAsync(archivo.uri, { mimeType: TIPO, UTI: 'org.openxmlformats.spreadsheetml.sheet', dialogTitle: 'Guardar la planilla modelo' });
}
