// El Código Civil y Comercial comentado (Infojus, 2.ª ed., 2022): la cita de
// cada comentario, la página impresa y lo que se le pide a la IA que lo lee.

export type PaginaDeComentario = { pdf: number; pagina: number; texto: string };
export type Comentario = { tomo: number; articulos: string[]; autor: string; actualizado: string | null; paginas: PaginaDeComentario[] };

/** Hojas del PDF de cada tomo antes de la página 1 impresa. */
const HOJAS_PREVIAS: Record<number, number> = { 1: 39, 2: 23, 3: 27, 4: 29, 5: 25 };
const ROMANOS = ['', 'I', 'II', 'III', 'IV', 'V'];

/** La página impresa del libro, que es la que se cita: el índice guarda la del PDF. */
export const paginaImpresa = (tomo: number, pdf: number): number => pdf - (HOJAS_PREVIAS[tomo] ?? 0);

/** «art. 525», «arts. 658 a 660», «arts. 41 y 42». */
function articulosDichos(a: string[]): string {
  if (a.length === 1) return `art. ${a[0]}`;
  return `arts. ${a[0]} ${a.length === 2 ? 'y' : 'a'} ${a[a.length - 1]}`;
}
const comentarioA = (a: string[]) => `comentario ${a.length === 1 ? 'al' : 'a los'} ${articulosDichos(a)}`;

export const OBRA_COMENTADA = 'Herrera, Caramelo y Picasso (dirs.), Código Civil y Comercial de la Nación comentado';

export function citaDelComentario(c: Pick<Comentario, 'tomo' | 'articulos' | 'autor' | 'actualizado'>): string {
  const firma = c.actualizado ? `${c.autor} (act. ${c.actualizado})` : c.autor;
  return `${firma}, ${comentarioA(c.articulos)}, en ${OBRA_COMENTADA}, t. ${ROMANOS[c.tomo]}, 2.ª ed., Infojus, 2022`;
}

export const enlaceDelComentario = (tomo: number, pdf: number): string => `https://plataforma-juridica.expo.app/codigo-comentado/tomo-${tomo}.pdf#page=${pdf}`;

export const INSTRUCCIONES_COMENTARIO = `Te paso el problema de un cliente y comentarios de doctrina al Código Civil y Comercial, numerados y con sus páginas. Un abogado quiere saber si alguno le sirve y poder citarlo. De cada comentario devolvé su número, la página y el pasaje que más le sirve para este problema, por qué y a quién le da la razón.

Una sola entrada por comentario, con el pasaje que más pesa en lo que reclama el cliente, a favor o en contra. Antes de elegir, buscá el que trata los hechos que el relato cuenta: quién hizo qué, quién cuida a los hijos, qué bienes hay, desde cuándo. Si hay un plazo que puede hacer perder ese reclamo, ese pasaje va antes que los demás. No elijas el que depende de algo que el relato no cuenta, como un acuerdo previo.

- pasaje: de 1 a 3 oraciones seguidas, copiadas letra por letra de una sola página, sin corregir, cortar ni agregar nada. Tiene que entenderse leído solo.
- Tiene que ser lo que sostiene quien comenta. No sirve la parte donde transcribe la ley, un fallo o a otro autor, donde cuenta cómo era el Código anterior ni donde expone una postura que no comparte.
- Preferí lo que agrega algo a la letra del artículo: cómo se interpreta, desde cuándo corre un plazo, qué hay que probar, qué excepción tiene.
- por_que: una o dos oraciones, sin repetir el pasaje: qué punto del caso resuelve o apoya. No le atribuyas al comentario nada que el pasaje no diga. Tampoco aclares lo que no dice.
- posicion: a_favor si ayuda al cliente, en_contra si ayuda a la otra parte, neutra si solo explica la regla. Lo que perjudica al cliente también hay que mostrarlo.
- Si ninguna parte trata un punto de este problema, pasaje vacío. Es mejor dejarlo vacío que elegir una frase general.`;

export const ESQUEMA_COMENTARIO = {
  type: 'object',
  additionalProperties: false,
  required: ['comentarios'],
  properties: {
    comentarios: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['comentario', 'pagina', 'pasaje', 'por_que', 'posicion'],
        properties: {
          comentario: { type: 'integer' },
          pagina: { type: 'integer' },
          pasaje: { type: 'string' },
          por_que: { type: 'string' },
          posicion: { type: 'string', enum: ['a_favor', 'en_contra', 'neutra'] },
        },
      },
    },
  },
} as const;

export type LecturaDeComentario = { comentario: number; pagina: number; pasaje: string; por_que: string; posicion: string };

export const pedidoDeComentarios = (problema: string, comentarios: Comentario[]): string =>
  [
    problema,
    ...comentarios.map((c, i) =>
      [`<comentario numero="${i + 1}" trata="${comentarioA(c.articulos)}">`, ...c.paginas.map((p) => `<pagina numero="${p.pagina}">\n${p.texto}\n</pagina>`), '</comentario>'].join('\n'),
    ),
  ].join('\n\n');

/**
 * Lo que se guarda de un comentario leído, o null si el pasaje no está en su
 * texto: sin pasaje real no se cita y queda el enlace para leerlo.
 */
export function comentarioLeido(c: Comentario, l: LecturaDeComentario, literalEn: (pasaje: string, textos: string[]) => string | null) {
  if (!l.pasaje.trim() || !l.por_que.trim()) return null;
  // Primero la página que dijo; si se equivocó de número, las otras.
  const orden = [...c.paginas].sort((a, b) => Number(b.pagina === l.pagina) - Number(a.pagina === l.pagina));
  // Y al final las que siguen de una hoja a la otra: se cita donde empieza.
  const seguidas = c.paginas.slice(1).map((p, i) => ({ ...c.paginas[i], texto: `${c.paginas[i].texto} ${p.texto}` }));
  for (const p of [...orden, ...seguidas]) {
    const pasaje = literalEn(l.pasaje, [p.texto]);
    if (!pasaje) continue;
    return {
      titulo: `CCyC comentado, ${articulosDichos(c.articulos)}`,
      cita: citaDelComentario(c),
      organo: c.autor,
      url: enlaceDelComentario(c.tomo, p.pdf),
      texto: p.texto,
      pasaje,
      pagina: p.pagina,
      por_que: l.por_que.trim(),
      posicion: ['a_favor', 'en_contra', 'neutra'].includes(l.posicion) ? l.posicion : 'neutra',
    };
  }
  return null;
}
