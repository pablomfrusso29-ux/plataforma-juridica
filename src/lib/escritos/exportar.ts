// Descarga del escrito en la web: Word como archivo y PDF con el diálogo de
// impresión del navegador («Guardar como PDF»).

import { Packer, type Document } from 'docx';

import { paraImprimir } from '../imprimir';
import { escritoHtml } from './rellenar';
import { documentoWord, nombreArchivo } from './word';

export const descargarWord = (titulo: string, sumilla: string, cuerpo: string, alPie = false) => descargarDocumento(titulo, documentoWord(sumilla, cuerpo, alPie));

export async function descargarDocumento(titulo: string, documento: Document): Promise<void> {
  const blob = await Packer.toBlob(documento);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo(titulo, 'docx');
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function descargarPdf(titulo: string, sumilla: string, cuerpo: string): Promise<void> {
  const ventana = window.open('', '_blank');
  if (!ventana) throw new Error('El navegador bloqueó la ventana. Permití ventanas emergentes para este sitio.');
  ventana.document.write(paraImprimir(escritoHtml(sumilla, cuerpo, titulo)));
  ventana.document.close();
  ventana.focus();
  setTimeout(() => ventana.print(), 300);
}
