// En cuántos casos se usa cada fuente de la Biblioteca. Sin acceso a la base, para poder probarlo.

/** Una fuente del análisis de un problema, como está en problema_fuentes. */
export type FilaDeUso = {
  norma_id: string | null;
  fuente_tipo: string | null;
  fuente_id: string | null;
  problemas: { id: string; caso_id: string | null } | null;
};

/** Un problema que todavía no abrió un caso cuenta como uno; dos del mismo caso cuentan una vez. */
export const claveDeCaso = (p: { id: string; caso_id: string | null }) => p.caso_id ?? `p-${p.id}`;

/** Una norma se usa por sus artículos; las referencias que cuelgan de ella no cuentan. */
export const TIPOS_DE_NORMA = ['norma', 'articulo', 'reglamentacion'];

/** Los casos de cada fuente, con el id que tiene en la lista («n-…» o «r-…»). */
export function casosPorFuente(filas: FilaDeUso[]): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>();
  for (const f of filas) {
    if (!f.problemas) continue;
    const id =
      f.fuente_tipo === 'referencia'
        ? f.fuente_id && `r-${f.fuente_id}`
        : f.norma_id && TIPOS_DE_NORMA.includes(f.fuente_tipo ?? '')
          ? `n-${f.norma_id}`
          : null;
    if (!id) continue;
    const casos = m.get(id) ?? new Set<string>();
    casos.add(claveDeCaso(f.problemas));
    m.set(id, casos);
  }
  return m;
}

/** Sin repetir los que están en el análisis y además se vincularon a mano. */
export function cuantosCasos(delAnalisis: Iterable<string>, vinculados: Iterable<string>): number {
  return new Set([...delAnalisis, ...vinculados]).size;
}

export const usadaEn = (n: number) => `Usada en ${n} ${n === 1 ? 'caso' : 'casos'}`;
