// El contrato en Word con los cambios marcados, como si se hubieran hecho con el
// control de cambios: la otra parte los acepta o los rechaza de a uno.
import { AlignmentType, DeletedTextRun, Document, InsertedTextRun, Paragraph, TextRun } from 'docx';

import type { Trozo } from '../../../supabase/functions/_shared/contrato';

const CM = 567; // twips por centímetro

export function contratoWord(titulo: string, parrafos: Trozo[][], autor: string, ahora = new Date()): Document {
  let id = 1;
  const date = ahora.toISOString();
  return new Document({
    creator: autor,
    title: titulo,
    styles: { default: { document: { run: { font: 'Times New Roman', size: 24 }, paragraph: { spacing: { line: 300, after: 160 } } } } },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 2.5 * CM, bottom: 2.5 * CM, left: 3 * CM, right: 2 * CM } } },
        children: parrafos.map(
          (p) =>
            new Paragraph({
              alignment: AlignmentType.JUSTIFIED,
              children: p.map((t) => {
                const marca = { text: t.texto, id: id++, author: autor, date };
                return t.tipo === 'igual' ? new TextRun(t.texto) : t.tipo === 'entra' ? new InsertedTextRun(marca) : new DeletedTextRun(marca);
              }),
            }),
        ),
      },
    ],
  });
}
