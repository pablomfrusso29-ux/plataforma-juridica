// Los convenios colectivos que nombra el caso («260/75») se traen siempre: la
// búsqueda por palabras no los encuentra, porque sus artículos no se titulan
// con el número ni hablan del conflicto.

/** Los ids de Biblioteca de los convenios que nombra el texto. */
export function conveniosNombrados(texto: string): { id: string; numero: string }[] {
  if (!/\bconvenio|\bconvenci[oó]n colectiva|\bc\.?\s?c\.?\s?t\b/i.test(texto)) return [];
  const numeros = [...texto.matchAll(/(?<![\d/.])(\d{1,4})\/(?:19|20)?(\d{2})(?![\d/])/g)].map((m) => [Number(m[1]), m[2]] as const);
  return [...new Set(numeros.filter(([n]) => n > 0).map(([n, a]) => `${n}/${a}`))].slice(0, 6).map((numero) => ({ id: `cct-nac-${numero.replace('/', '-')}`, numero }));
}

export type ArticuloParaElegir = { id: string; epigrafe: string | null; texto_vigente: string | null };

const palabras = (t: string) => (t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]{5,}/g) ?? []).map((x) => x.slice(0, 7));

const contar = (xs: string[]) => {
  const n = new Map<string, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return n;
};

/**
 * Los artículos que más tienen que ver con el caso, en ese orden. Pesan más las
 * palabras que el caso repite y las del epígrafe, y menos las que están en casi
 * todos los artículos («trabajador»). `titulo` dice de dónde sale el título y
 * cuánto pesa, para los códigos que no lo traen en el epígrafe.
 */
export function elegirArticulos<A extends ArticuloParaElegir>(
  articulos: A[],
  caso: string,
  maximo: number,
  titulo: { de: (a: A) => string; peso: number } = { de: (a) => a.epigrafe ?? '', peso: 1 },
): A[] {
  const buscadas = contar(palabras(caso));
  const fichas = articulos.map((a) => {
    const todas = palabras(`${a.epigrafe ?? ''} ${a.texto_vigente ?? ''}`);
    return { a, titulo: new Set(palabras(titulo.de(a))), texto: contar(todas), largo: todas.length };
  });
  const medio = fichas.reduce((n, f) => n + f.largo, 0) / Math.max(1, fichas.length);
  const peso = new Map([...buscadas].map(([r, veces]) => {
    const en = fichas.filter((f) => f.texto.has(r)).length;
    return [r, Math.log(1 + (articulos.length - en + 0.5) / (en + 0.5)) * Math.log2(1 + veces)];
  }));
  return fichas
    .map((f) => {
      let puntos = 0;
      for (const [r, p] of peso) {
        const veces = f.texto.get(r) ?? 0;
        // Uno largo junta palabras sueltas sin tratar el tema.
        if (veces) puntos += p * ((2.2 * veces) / (veces + 1.2 * (0.25 + (0.75 * f.largo) / medio)) + (f.titulo.has(r) ? titulo.peso : 0));
      }
      return { a: f.a, puntos };
    })
    .filter((x) => x.puntos > 0)
    .sort((x, y) => y.puntos - x.puntos)
    .slice(0, maximo)
    .map((x) => x.a);
}
