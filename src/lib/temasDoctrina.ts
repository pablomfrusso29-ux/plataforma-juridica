// El árbol de temas de la doctrina sale del número de cada uno: «7.5.2» está
// dentro de «7.5».

export type TemaDoctrina = { codigo: string; titulo: string; pagina: number; notas: string[] };

const padre = (codigo: string) => (codigo.includes('.') ? codigo.slice(0, codigo.lastIndexOf('.')) : null);

export const subtemas = (temas: TemaDoctrina[], codigo: string | null) => temas.filter((t) => padre(t.codigo) === codigo);

/** Del tema más general al elegido, incluido. */
export function rutaDeTema(temas: TemaDoctrina[], codigo: string | null): TemaDoctrina[] {
  const ruta: TemaDoctrina[] = [];
  for (let c = codigo; c; c = padre(c)) {
    const t = temas.find((x) => x.codigo === c);
    if (t) ruta.unshift(t);
  }
  return ruta;
}

/** Los criterios de un tema con los de sus subtemas. Sin tema, todos. */
export function contarEnTema(cantidades: Map<string, number>, codigo: string | null): number {
  let total = 0;
  for (const [c, n] of cantidades) if (!codigo || c === codigo || c.startsWith(`${codigo}.`)) total += n;
  return total;
}

/** «7.5 Depósito previo». Progresividad no lleva número: es de otra recopilación. */
export const nombreDeTema = (t: TemaDoctrina) => (t.codigo.startsWith('P') ? t.titulo : `${t.codigo} ${t.titulo}`);

/**
 * El PDF del fallo, que tiene el mismo número que su ficha en el sitio de la
 * Corte. Los demás enlaces (sumarios, análisis) usan otro número: devuelve null.
 */
export function enlacePdf(url: string): string | null {
  const id = url.match(/^https:\/\/sjconsulta\.csjn\.gov\.ar\/sjconsulta\/documentos\/verDocumentoByIdLinksJSP\.html\?idDocumento=(\d+)$/)?.[1];
  return id ? `https://sjconsulta.csjn.gov.ar/sjconsulta/documentos/verDocumentoById.html?idDocumento=${id}` : null;
}
