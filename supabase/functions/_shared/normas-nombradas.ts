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
  // Los importes no son artículos: «arts. 7 y 10 ($ 6.707.546,73)».
  const x = plano(t.replace(/\$\s?\d[\d.,]*/g, ' ; importe ').replace(/(\d)\.(\d{3})/g, '$1$2'));
  const salida: string[] = [];
  for (const [, tipo, resto] of x.matchAll(/\b(arts?|articulos?|ley|leyes|decretos?|dec) ((?:(?:provincial|nacional|nro|bis|ter|quater|inc|inciso|[a-z]|\d+)\b ?)+)/g)) {
    for (const [n] of resto.matchAll(/\d+/g)) salida.push(`${tipo.startsWith('art') ? 'art' : 'ley'} ${n}`);
  }
  return salida;
}
