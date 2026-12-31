// Qué artículos y leyes nombra un texto, para avisar los que no salen de una fuente.

export const plano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Los artículos y las leyes que nombra un texto, sin puntos de miles. */
export function normasNombradas(t: string): string[] {
  const x = plano(t.replace(/(\d)\.(\d{3})/g, '$1$2'));
  const salida: string[] = [];
  for (const [, tipo, resto] of x.matchAll(/\b(arts?|articulos?|ley|leyes|decretos?|dec) ((?:(?:nro|bis|ter|quater|inc|inciso|[a-z]|\d+)\b ?)+)/g)) {
    for (const [n] of resto.matchAll(/\d+/g)) salida.push(`${tipo.startsWith('art') ? 'art' : 'ley'} ${n}`);
  }
  return salida;
}
