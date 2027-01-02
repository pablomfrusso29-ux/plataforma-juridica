// Promedio de las remuneraciones del convenio 130/75 (Comercio), del que sale el
// tope del art. 245 de la LCT: tres veces ese importe. Sale de las disposiciones de
// la Secretaría de Trabajo: las de 2024 y 2025 y la 252/2026 están en la Biblioteca;
// la 254/2026, en el anexo del Boletín Oficial del 27/7/2026.
// Cuando salga un tope nuevo, se agrega un renglón al final.

/** Desde cuándo rige, promedio general, el de Chubut, Santa Cruz y Tierra del Fuego, y la norma. */
const PROMEDIOS: [desde: string, general: number, austral: number, norma: string][] = [
  ['2024-06-01', 814858.73, 977830.47, 'Disposición 501/2024'],
  ['2024-07-01', 849781.11, 1019737.33, 'Disposición 501/2024'],
  ['2024-08-01', 880823.36, 1056988.03, 'Disposición 501/2024'],
  ['2024-09-01', 915379.04, 1098454.85, 'Disposición 46/2025'],
  ['2024-10-01', 945868.94, 1135042.73, 'Disposición 12/2025'],
  ['2024-11-01', 975071.04, 1170085.24, 'Disposición 142/2025'],
  ['2024-12-01', 998853.55, 1198624.27, 'Disposición 142/2025'],
  ['2025-01-01', 1015834.34, 1219001.21, 'Disposición 310/2025'],
  ['2025-02-01', 1033103.24, 1239723.89, 'Disposición 310/2025'],
  ['2025-03-01', 1050666.19, 1260799.43, 'Disposición 310/2025'],
  ['2025-04-01', 1108545.34, 1330254.4, 'Disposición 252/2026'],
  ['2025-05-01', 1132873.91, 1359448.69, 'Disposición 252/2026'],
  ['2025-06-01', 1150735.08, 1380882.1, 'Disposición 252/2026'],
  ['2025-07-01', 1161809.43, 1394171.32, 'Disposición 252/2026'],
  ['2025-08-01', 1172883.37, 1407460.04, 'Disposición 252/2026'],
  ['2025-09-01', 1183957.41, 1420748.89, 'Disposición 252/2026'],
  ['2025-10-01', 1195031.65, 1434037.99, 'Disposición 252/2026'],
  ['2025-11-01', 1206105.54, 1447326.65, 'Disposición 252/2026'],
  ['2025-12-01', 1282179.53, 1538615.43, 'Disposición 254/2026'],
];

const ultimo = PROMEDIOS[PROMEDIOS.length - 1];
export const ULTIMO_TOPE = { desde: ultimo[0], norma: ultimo[3] };

/** El vigente el día del despido. 0 si la app no lo tiene o no sabe qué zona es. */
export function promedioDeComercio(egreso: string, jurisdiccion: string): number {
  const fila = PROMEDIOS.filter(([desde]) => desde <= egreso).at(-1);
  if (!fila) return 0;
  if (jurisdiccion === 'tdf') return fila[2];
  return ['caba', 'pba', 'cordoba', 'mendoza'].includes(jurisdiccion) ? fila[1] : 0;
}

/** De qué disposición es un promedio; null si lo cargó el abogado de otro lado. */
export function quePromedioEs(promedio: number): { desde: string; norma: string } | null {
  const fila = PROMEDIOS.find((x) => x[1] === promedio || x[2] === promedio);
  return fila ? { desde: fila[0], norma: fila[3] } : null;
}
