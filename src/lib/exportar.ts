// Exporta un documento HTML a PDF y a Word. En la web se descarga o se abre
// el cuadro de impresión (con «Guardar como PDF»); en el celular se arma el
// archivo y se abre el menú de compartir.
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { paraImprimir } from './imprimir';

function nombreArchivo(titulo: string, extension: string) {
  const base = titulo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'informe'}.${extension}`;
}

/** Word abre el HTML con estos encabezados como documento editable. */
function htmlParaWord(html: string) {
  return html.replace(
    '<html lang="es">',
    '<html lang="es" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">',
  );
}

export async function exportarWord(html: string, titulo: string) {
  const nombre = nombreArchivo(titulo, 'doc');
  const contenido = '\ufeff' + htmlParaWord(html);
  if (Platform.OS === 'web') {
    const blob = new Blob([contenido], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }
  const archivo = new File(Paths.cache, nombre);
  if (archivo.exists) archivo.delete();
  archivo.create();
  archivo.write(contenido);
  await Sharing.shareAsync(archivo.uri, { mimeType: 'application/msword', UTI: 'com.microsoft.word.doc', dialogTitle: titulo });
}

export async function exportarPdf(html: string, titulo: string) {
  if (Platform.OS === 'web') {
    // Un marco oculto con el documento: el navegador ofrece «Guardar como PDF».
    const marco = document.createElement('iframe');
    marco.style.position = 'fixed';
    marco.style.width = '0';
    marco.style.height = '0';
    marco.style.border = '0';
    document.body.appendChild(marco);
    const doc = marco.contentDocument;
    if (!doc || !marco.contentWindow) throw new Error('El navegador no permitió preparar el PDF.');
    doc.open();
    doc.write(paraImprimir(html));
    doc.close();
    marco.contentWindow.focus();
    marco.contentWindow.print();
    setTimeout(() => marco.remove(), 60_000);
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: titulo });
}
