// Lo que dicen los papeles del caso, igual en la app y en el servidor. Un papel
// prueba que alguien lo dijo, no que sea cierto: por eso cada dato lleva quién.

export type QuienLoDice = 'contraparte' | 'cliente' | 'tercero' | 'papel';

export type DatoDePapel = {
  /** «D1», «D2»…: a estos se refieren las contradicciones. */
  id: string;
  documento: string;
  /** Null si es una foto o si no se encontró la frase. */
  pagina: number | null;
  dato: string;
  valor: string;
  quien: QuienLoDice;
  /** La frase copiada; null si no está letra por letra en el documento. */
  pasaje: string | null;
  /** Lo que el papel afirma sin probar, o lo que hay que controlar. */
  nota: string | null;
};

export type Contradiccion = { tema: string; datos: string[] };
export type Papeles = { datos: DatoDePapel[]; contradicciones: Contradiccion[] };

export const NOMBRE_QUIEN_LO_DICE: Record<QuienLoDice, string> = {
  contraparte: 'Lo dice la otra parte',
  cliente: 'Lo dice el cliente',
  tercero: 'Lo dice un tercero',
  papel: 'Figura en el papel',
};

export const QUIENES = Object.keys(NOMBRE_QUIEN_LO_DICE) as QuienLoDice[];
const MAXIMO_DATOS = 40;

export type SalidaDePapeles = {
  datos: { documento: string; dato: string; valor: string; quien: string; pasaje: string; aclaracion: string }[];
  contradicciones: { tema: string; datos: number[] }[];
};

const una = (t: unknown) => (typeof t === 'string' ? t.replace(/\s+/g, ' ').trim() : '');

/** Deja la salida de la IA lista para guardar: documentos que existen, frases verificadas y contradicciones entre datos distintos. */
export function ordenarPapeles(
  s: SalidaDePapeles,
  documentos: { nombre: string; esPdf: boolean }[],
  /** La página donde está la frase, contada desde 1; null si no está. */
  buscar: (documento: number, pasaje: string) => number | null,
): Papeles {
  /** Del número que usó la IA, contado desde 1, al dato guardado. */
  const guardados = new Map<number, DatoDePapel>();
  s.datos.forEach((x, i) => {
    const n = Number(/^D?(\d+)$/i.exec(una(x.documento))?.[1]) - 1;
    const doc = documentos[n];
    if (!doc || !una(x.dato) || !una(x.valor) || guardados.size >= MAXIMO_DATOS) return;
    const pasaje = una(x.pasaje).replace(/^[«"“]|[»"”]$/g, '');
    const pagina = pasaje ? buscar(n, pasaje) : null;
    guardados.set(i + 1, {
      id: `D${guardados.size + 1}`,
      documento: doc.nombre,
      pagina: doc.esPdf ? pagina : null,
      dato: una(x.dato),
      valor: una(x.valor),
      quien: QUIENES.includes(x.quien as QuienLoDice) ? (x.quien as QuienLoDice) : 'papel',
      pasaje: pagina ? pasaje.slice(0, 2000) : null,
      nota: [una(x.aclaracion), pagina ? '' : 'No se encontró la frase exacta: controlalo en el original.'].filter(Boolean).join(' ') || null,
    });
  });
  const temas = new Set<string>();
  const contradicciones = s.contradicciones.flatMap((c) => {
    const tema = una(c.tema);
    const datos = [...new Set(c.datos)].flatMap((n) => guardados.get(n) ?? []);
    if (!tema || temas.has(tema) || new Set(datos.map((d) => d.valor.toLocaleLowerCase('es'))).size < 2) return [];
    temas.add(tema);
    return [{ tema, datos: datos.map((d) => d.id) }];
  });
  return { datos: [...guardados.values()], contradicciones };
}

/** Lo guardado en la consulta; vacío en los análisis anteriores y sin la migración. */
export function leerPapeles(x: unknown): Papeles {
  const p = (x ?? {}) as Partial<Papeles>;
  return { datos: Array.isArray(p.datos) ? p.datos : [], contradicciones: Array.isArray(p.contradicciones) ? p.contradicciones : [] };
}

/** «Demanda.pdf, hoja 2». */
export const lugarDe = (d: Pick<DatoDePapel, 'documento' | 'pagina'>) => `${d.documento}${d.pagina ? `, hoja ${d.pagina}` : ''}`;

/** Los papeles pedidos que el abogado marcó como recibidos. La app no los leyó: se ofrecen, sin contar qué dicen. */
export function bloqueDeRecibidos(recibidos: string[] | null | undefined): string {
  const lista = [...new Set((recibidos ?? []).map(una).filter(Boolean))];
  return lista.length
    ? `<papeles_recibidos>\n${lista.map((x) => `- ${x}`).join('\n')}\nEl abogado los tiene en la mano.\n</papeles_recibidos>`
    : '';
}
