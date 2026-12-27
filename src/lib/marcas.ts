// Lo encontrado en un texto: el servidor lo marca con ⟦ ⟧ y la pantalla lo resalta.

export type Tramo = { texto: string; marcado: boolean };

/** Separa un extracto en tramos comunes y marcados. */
export function partirExtracto(extracto: string): Tramo[] {
  return extracto
    .split(/(⟦[^⟧]*⟧)/)
    .filter(Boolean)
    .map((t) => (t.startsWith('⟦') ? { texto: t.slice(1, -1), marcado: true } : { texto: t, marcado: false }));
}

/** Las palabras marcadas de un extracto, sin repetir. */
export function palabrasMarcadas(extracto: string | null): string[] {
  if (!extracto) return [];
  return [...new Set(partirExtracto(extracto).filter((t) => t.marcado).map((t) => t.texto.toLowerCase()))];
}

/** Marca esas palabras, enteras, en un texto. */
export function marcarPalabras(texto: string, palabras: string[]): Tramo[] {
  if (palabras.length === 0) return [{ texto, marcado: false }];
  const buscadas = new Set(palabras.map((p) => p.toLowerCase()));
  const tramos: Tramo[] = [];
  for (const t of texto.split(/(\p{L}+)/u)) {
    if (!t) continue;
    const marcado = buscadas.has(t.toLowerCase());
    const ultimo = tramos[tramos.length - 1];
    if (ultimo && ultimo.marcado === marcado && !marcado) ultimo.texto += t;
    else tramos.push({ texto: t, marcado });
  }
  return tramos;
}
