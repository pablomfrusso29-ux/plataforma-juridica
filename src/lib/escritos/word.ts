// Documento de Word del escrito (A4, Times New Roman 12, interlineado 1,5).

import { AlignmentType, Document, Paragraph, TextRun } from 'docx';

import { esTitulo, parrafos, SANGRIA_CM } from './rellenar';

const CM = 567; // twips por centímetro

export function documentoWord(sumilla: string, cuerpo: string): Document {
  const fuente = { font: 'Times New Roman', size: 24 };
  return new Document({
    creator: 'A Término',
    title: sumilla,
    styles: { default: { document: { run: fuente, paragraph: { spacing: { line: 360 } } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 2.5 * CM, bottom: 2.5 * CM, left: 3 * CM, right: 2 * CM },
          },
        },
        children: [
          // Los que redacta la IA traen la sumilla en el texto.
          ...(sumilla
            ? [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  spacing: { after: 360 },
                  children: [new TextRun({ text: sumilla, bold: true })],
                }),
              ]
            : []),
          ...parrafos(cuerpo).map(
            (p) => new Paragraph({
                alignment: AlignmentType.JUSTIFIED,
                ...(!p || esTitulo(p) ? {} : { indent: { firstLine: Math.round(SANGRIA_CM * CM) } }),
                children: [new TextRun(p)],
              }),
          ),
        ],
      },
    ],
  });
}

/** Nombre de archivo sin caracteres raros. */
export function nombreArchivo(titulo: string, ext: 'docx' | 'pdf'): string {
  const base = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
  return `${base || 'escrito'}.${ext}`;
}
