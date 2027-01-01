// Lo que se gasta por mes en los hijos, rubro por rubro. Se carga una sola vez: lo
// que se contesta en la pregunta al cliente sirve para los montos y para la
// demanda, y lo que se carga en los montos contesta la pregunta. La suma la hace la app.
import { PREGUNTA_ESTIMADO, RUBROS, type Rubro } from '../../supabase/functions/_shared/estimado';

import { leerNumero, pesos } from './liquidacion';

export type Detalle = Partial<Record<Rubro, number>>;

export const sumaDelDetalle = (d: Detalle) => RUBROS.reduce((n, r) => n + (d[r.clave] ?? 0), 0);
export const hayDetalle = (d: Detalle) => sumaDelDetalle(d) > 0;
export const mismoDetalle = (a: Detalle, b: Detalle) => RUBROS.every((r) => (a[r.clave] ?? 0) === (b[r.clave] ?? 0));

/** El gasto por mes, con el total que se cargó aparte o sin él: los rubros lo reparten, no se le suman. Si lo superan, vale la suma. */
export function totalDelMes(cargado: number, d: Detalle): { total: number; falta: number; sobra: number } {
  const suma = sumaDelDetalle(d);
  return { total: Math.max(cargado, suma), falta: Math.max(0, cargado - suma), sobra: cargado ? Math.max(0, suma - cargado) : 0 };
}

/** Si la pregunta es cuánto se gasta por mes en los hijos. Si además pregunta quién paga, se contesta escribiendo. */
export function esPreguntaDeGastos(pregunta: string): boolean {
  const t = pregunta.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /\b(cuanto|cuantos|cuales|que)\b.*\bgast(a|an|o|os)\b/.test(t) && /\b(mes|mensual(es)?|mensualmente)\b/.test(t) && /\b(hij[oa]s?|nin[oa]s?|adolescentes?|comida|escuela|colegio|ropa)\b/.test(t) && !/\b(aporta\w*|pag[ao]\w*|transfier\w*|deposit\w*|comprobantes?|recibos?|facturas?)\b/.test(t);
}

const TOTAL = 'Suma de los rubros, por mes';

/** Separa una respuesta en los rubros y lo demás que se haya escrito, sin perder nada. */
export function partirGastos(respuesta: string): { detalle: Detalle; resto: string } {
  const detalle: Detalle = {};
  const resto = respuesta.split('\n').filter((linea) => {
    if (linea.startsWith(`${TOTAL}: `)) return false;
    const r = RUBROS.find((x) => linea.startsWith(`${x.nombre}: $`));
    const n = r && leerNumero(linea.slice(r.nombre.length + 2));
    if (!r || !n || detalle[r.clave]) return true;
    detalle[r.clave] = n;
    return false;
  });
  return { detalle, resto: resto.join('\n') };
}

export function unirGastos(detalle: Detalle, resto: string): string {
  const lineas = RUBROS.flatMap((r) => (detalle[r.clave] ? `${r.nombre}: ${pesos(detalle[r.clave]!)}` : []));
  return [...lineas, ...(lineas.length ? [`${TOTAL}: ${pesos(sumaDelDetalle(detalle))}`] : []), ...(resto ? [resto] : [])].join('\n');
}

/** La respuesta a la pregunta por los gastos, si se contestó por rubro. */
export const respuestaConDetalle = <R extends { pregunta: string | null; respuesta: string }>(respuestas: R[]): R | null =>
  respuestas.find((r) => !!r.pregunta && r.pregunta !== PREGUNTA_ESTIMADO && esPreguntaDeGastos(r.pregunta) && hayDetalle(partirGastos(r.respuesta).detalle)) ?? null;
