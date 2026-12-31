// Qué parte de los documentos del caso no se leyó: páginas que no se pudieron
// leer, partes ilegibles, documentos enteros y lo que no entra en el pedido a
// la IA. Lo usan las funciones y la app, para avisarlo igual en todos lados.

export type LecturaDeDocumento = {
  nombre: string;
  estado: string;
  error?: string | null;
  paginas_total?: number | null;
  /** Páginas que no se pudieron leer. */
  sin_leer?: number[] | null;
  /** Páginas leídas con partes ilegibles. */
  ilegibles?: number[] | null;
};

/** «la página 7» o «las páginas 7, 9 y 12». */
function lasPaginas(ns: number[]): string {
  if (ns.length === 1) return `la página ${ns[0]}`;
  return `las páginas ${ns.slice(0, -1).join(', ')} y ${ns[ns.length - 1]}`;
}

/** «No se pudo leer la página 7 de Pliego.pdf.»; null si no falta ninguna. */
export function avisoDePaginas(d: Pick<LecturaDeDocumento, 'nombre' | 'sin_leer'>): string | null {
  const ns = d.sin_leer ?? [];
  if (!ns.length) return null;
  return `No se ${ns.length === 1 ? 'pudo' : 'pudieron'} leer ${lasPaginas(ns)} de ${d.nombre}.`;
}

/** Todo lo que no se leyó de un documento, en una frase; null si se leyó entero. */
export function avisoDeLectura(d: LecturaDeDocumento): string | null {
  if (d.estado === 'error') return `No se leyó ${d.nombre}. ${d.error ?? 'No se pudo abrir.'}`;
  if (d.estado !== 'listo') return `Todavía no se leyó ${d.nombre}.`;
  const ns = d.ilegibles ?? [];
  const borrosas = ns.length ? `Hay partes ilegibles en ${d.paginas_total === 1 ? '' : `${lasPaginas(ns)} de `}${d.nombre}.` : null;
  return [avisoDePaginas(d), borrosas].filter(Boolean).join(' ') || null;
}

/** Las páginas del texto guardado que tienen alguna parte marcada como ilegible. */
export function paginasIlegibles(texto: string | null): number[] {
  const paginas = (texto ?? '').split(/^\[Página (\d+)[^\]]*\]$/m);
  // Una foto no lleva marca de página.
  if (paginas.length === 1) return /\[ilegible\]/i.test(paginas[0]) ? [1] : [];
  const ns: number[] = [];
  for (let i = 1; i < paginas.length; i += 2) if (/\[ilegible\]/i.test(paginas[i + 1])) ns.push(Number(paginas[i]));
  return ns;
}

/** Lo que entra de cada documento en el pedido para redactar: una demanda entera ronda los 25.000 caracteres. */
const LARGO_DOCUMENTO = 40_000;
const LARGO_DOCUMENTOS = 90_000;

/** Los documentos para quien redacta, y los avisos de lo que quedó afuera. */
export function documentosParaRedactar(
  docs: (LecturaDeDocumento & { texto: string | null })[],
  tope = { documento: LARGO_DOCUMENTO, total: LARGO_DOCUMENTOS },
): { bloques: string[]; avisos: string[] } {
  let queda = tope.total;
  const bloques: string[] = [];
  const avisos: string[] = [];
  for (const d of docs) {
    const nombre = d.nombre.replace(/"/g, "'");
    const leyo = d.estado === 'listo' && !!d.texto;
    const aviso = avisoDeLectura({ ...d, estado: d.estado === 'listo' && !d.texto ? 'error' : d.estado, ilegibles: paginasIlegibles(d.texto) });
    if (!leyo) {
      bloques.push(`<documento nombre="${nombre}">\n[No se leyó este documento: no supongas qué dice.]\n</documento>`);
      if (aviso) avisos.push(`${aviso} El escrito se redactó sin ese documento.`);
      continue;
    }
    const entero = d.texto!.replace(/\s+/g, ' ').trim();
    const texto = entero.slice(0, Math.max(0, Math.min(tope.documento, queda)));
    queda -= texto.length;
    const partes = aviso ? [aviso] : [];
    if (texto.length < entero.length) {
      const hasta = [...texto.matchAll(/\[Página (\d+)/g)].at(-1)?.[1];
      partes.push(
        !texto
          ? `${d.nombre} no entró en el pedido para redactar.`
          : hasta && d.paginas_total && d.paginas_total > 1
            ? `Para redactar, ${d.nombre} se leyó hasta la página ${hasta} de ${d.paginas_total}, y esa puede estar incompleta. Lo que sigue quedó afuera.`
            : `Para redactar, de ${d.nombre} se leyó el primer ${Math.max(1, Math.round((texto.length / entero.length) * 100))} %. Lo que sigue quedó afuera.`,
      );
    }
    bloques.push(`<documento nombre="${nombre}"${partes.length ? ` leido_en_parte="${partes.join(' ').replace(/"/g, "'")}"` : ''}>\n${texto}${texto.length < entero.length ? '…' : ''}\n</documento>`);
    if (partes.length) avisos.push(`${partes.join(' ')} Controlá esa parte en el original.`);
  }
  return { bloques, avisos };
}
