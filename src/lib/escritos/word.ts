// Documento de Word del escrito (A4, Times New Roman 12, interlineado 1,5).

import { AlignmentType, Document, FootnoteReferenceRun, Paragraph, TextRun } from 'docx';

import { separarFallos } from './citas-al-pie';
import { esTitulo, parrafos, SANGRIA_CM } from './rellenar';

const CM = 567; // twips por centímetro

/** `alPie`: los datos de los fallos van en notas al pie, y el texto se lee de corrido. */
export function documentoWord(sumilla: string, cuerpo: string, alPie = false): Document {
  const footnotes: Record<string, { children: Paragraph[] }> = {};
  const conNotas = (p: string) =>
    separarFallos(p).flatMap(({ texto, nota }) => {
      const corrido = texto ? [new TextRun(texto)] : [];
      if (!nota) return corrido;
      const n = Object.keys(footnotes).length + 1;
      footnotes[n] = { children: [new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { line: 240 }, children: [new TextRun({ text: ` ${nota}`, size: 20 })] })] };
      return [...corrido, new FootnoteReferenceRun(n)];
    });
  const cuerpoDelWord = parrafos(cuerpo).map(
    (p) =>
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        ...(!p || esTitulo(p) ? {} : { indent: { firstLine: Math.round(SANGRIA_CM * CM) } }),
        children: alPie ? conNotas(p) : [new TextRun(p)],
      }),
  );
  const fuente = { font: 'Times New Roman', size: 24 };
  return new Document({
    creator: 'A Término',
    footnotes,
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
          ...cuerpoDelWord,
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
