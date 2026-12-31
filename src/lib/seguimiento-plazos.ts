// En qué anda cada vencimiento: pedido, reiterado, cumplido. La base guarda cada
// cambio con su fecha; acá se dice en qué quedó y qué conviene hacer. «Próximo
// paso» (seguimiento.ts) es otra cosa: qué sigue en el juicio, uno solo.
import { diasEntre, formatoCorto } from './fechas';
import type { SeguimientoVencimiento, Vencimiento } from './tipos';

export type EstadoVencimiento = 'pendiente' | 'pedido' | 'reiterado' | 'parcial' | 'cumplido';

export const NOMBRE_SEGUIMIENTO: Record<EstadoVencimiento, string> = {
  pendiente: 'Pendiente',
  pedido: 'Pedido',
  reiterado: 'Reiterado',
  parcial: 'Cumplido en parte',
  cumplido: 'Cumplido',
};

/** Del más viejo al más nuevo. */
export const enOrdenDeFecha = (l: SeguimientoVencimiento[]) => [...l].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.created_at.localeCompare(b.created_at));

type Con = Pick<Vencimiento, 'cumplido'> & { seguimiento?: SeguimientoVencimiento[] };

/** «Cumplido» lo dice el vencimiento; el resto, lo último que se anotó desde que quedó pendiente. */
export function estadoDelVencimiento(v: Con): { estado: EstadoVencimiento; desde: string | null; reiteraciones: number } {
  const l = enOrdenDeFecha(v.seguimiento ?? []);
  const pedidos = l.filter((x) => x.estado === 'pedido' || x.estado === 'reiterado' || x.estado === 'parcial');
  const ultimo = v.cumplido ? l.findLast((x) => x.estado === 'cumplido') : pedidos.at(-1);
  return {
    estado: v.cumplido ? 'cumplido' : ((ultimo?.estado as EstadoVencimiento | undefined) ?? 'pendiente'),
    desde: ultimo?.fecha ?? null,
    reiteraciones: pedidos.filter((x) => x.estado === 'reiterado').length,
  };
}

/** Para las listas: «Pedido el 01/02/2027», «Reiterado 2 veces, la última el…». Null si no hay nada anotado. */
export function textoDelSeguimiento(v: Con): string | null {
  const { estado, desde, reiteraciones } = estadoDelVencimiento(v);
  if (!desde) return null;
  if (estado === 'reiterado' && reiteraciones > 1) return `Reiterado ${reiteraciones} veces, la última el ${formatoCorto(desde)}`;
  return `${NOMBRE_SEGUIMIENTO[estado]} el ${formatoCorto(desde)}`;
}

/** Si venció sin cumplirse, qué conviene. Null si no hace falta nada. */
export function sugerencia(v: Con & Pick<Vencimiento, 'fecha'>, hoy: string): string | null {
  if (v.cumplido || v.fecha >= hoy) return null;
  const { estado, desde } = estadoDelVencimiento(v);
  const hace = diasEntre(v.fecha, hoy);
  const vencio = `Venció hace ${hace} ${hace === 1 ? 'día' : 'días'} y no figura cumplido.`;
  if (estado === 'pendiente') return `${vencio} Si depende de otro, pedilo y anotalo acá.`;
  // Lo reiteró después de vencer: ya está hecho.
  if (estado === 'reiterado' && desde! > v.fecha) return null;
  return `${vencio} Conviene reiterarlo.`;
}
