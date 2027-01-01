/**
 * La matrícula para poner después de la palabra «matrícula»: sin repetirla
 * («Matrícula N.º 100 (Colegio)» → «N.º 100, Colegio») y sin paréntesis
 * adentro de otros.
 */
export const soloMatricula = (t: string) =>
  t.trim().replace(/^(?:matr[ií]cula|mat\.)\s*/i, '').replace(/\s*\(([^()]*)\)/g, ', $1').replace(/^, /, '') || t;
