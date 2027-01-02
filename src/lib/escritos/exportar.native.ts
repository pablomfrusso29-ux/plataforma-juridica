// Descarga del escrito en el teléfono: se genera el archivo y se abre el menú
// de compartir (guardar en Archivos, mandar por WhatsApp o por mail).

import { Packer, type Document } from 'docx';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { escritoHtml } from './rellenar';
import { documentoWord, nombreArchivo } from './word';

async function compartir(uri: string, mimeType: string, uti: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Este teléfono no permite compartir archivos.');
  await Sharing.shareAsync(uri, { mimeType, UTI: uti, dialogTitle: 'Guardar o enviar el escrito' });
}

export const descargarWord = (titulo: string, sumilla: string, cuerpo: string, alPie = false) => descargarDocumento(titulo, documentoWord(sumilla, cuerpo, alPie));

export async function descargarDocumento(titulo: string, documento: Document): Promise<void> {
  const base64 = await Packer.toBase64String(documento);
  const archivo = new File(Paths.cache, nombreArchivo(titulo, 'docx'));
  if (archivo.exists) archivo.delete();
  archivo.create();
  await archivo.write(base64, { encoding: 'base64' });
  await compartir(
    archivo.uri,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'org.openxmlformats.wordprocessingml.document',
  );
}

export async function descargarPdf(titulo: string, sumilla: string, cuerpo: string): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html: escritoHtml(sumilla, cuerpo, titulo) });
  const destino = new File(Paths.cache, nombreArchivo(titulo, 'pdf'));
  if (destino.exists) destino.delete();
  await new File(uri).move(destino);
  await compartir(destino.uri, 'application/pdf', 'com.adobe.pdf');
}
