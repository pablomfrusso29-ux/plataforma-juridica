// Los plazos de fondo de un problema, como los lee el abogado. Las reglas y la
// cuenta están en _shared/plazos-de-fondo.ts, que también usa el servidor.
import { COMPUTO_DE_FONDO, fechaCorta, plazosDeFondo, type PlazoDeFondo } from '../../supabase/functions/_shared/plazos-de-fondo';
import { diasEspeciales, esFinDeSemana } from './plazos';
import type { Problema } from './tipos';

export { sinReglasInternas } from '../../supabase/functions/_shared/plazos-de-fondo';
export type { PlazoDeFondo };

export const plazosDeFondoDe = (p: Pick<Problema, 'plazo_sugerido'>): PlazoDeFondo[] => plazosDeFondo(p.plazo_sugerido?.de_fondo);

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** «Son 6 meses desde el cese de la convivencia: Código Civil y Comercial (Ley 26.994), art. 525.» */
export const normaDelFondo = ({ regla }: PlazoDeFondo): string => `${regla.meses} meses desde ${regla.desde}: ${regla.fuente.norma}`;

export type TextoDeFondo = {
  titulo: string;
  /** El vencimiento más próximo de todos, aunque ya haya pasado: el más prudente. Null si falta la fecha. */
  alerta: { fecha: string; vencida: boolean } | null;
  /** Lo que sigue a la alerta, o qué falta para calcular. */
  detalle: string;
  /** Una línea por cada fecha posible, si hay más de una. */
  versiones: string[];
  norma: string;
  avisos: string[];
};

/** Lo que se muestra de un plazo de fondo: a qué reclamo corresponde, cuándo vence y con qué fecha se contó. */
export function textoDeFondo(f: PlazoDeFondo, hoy: string): TextoDeFondo {
  const { regla, corre_para, vencimientos } = f;
  const [primero] = vencimientos;
  const varias = vencimientos.length > 1;
  const contado = (v: PlazoDeFondo['vencimientos'][number]) => `${fechaCorta(v.fecha)}${v.segun ? ` (${v.segun.replace(/\.$/, '')})` : ''}`;
  const inhabil = primero && (esFinDeSemana(primero.vence) || diasEspeciales(primero.vence, 'nacion').some((d) => d.tipo === 'feriado'));
  return {
    titulo: `Plazo para ${regla.reclamo}${corre_para === 'contraria' ? ' (le corre a la otra parte)' : ''}`,
    alerta: primero ? { fecha: primero.vence, vencida: primero.vence < hoy } : null,
    detalle: !primero
      ? `Falta saber la fecha de ${regla.desde} para calcular cuándo vence.`.replace(' de el ', ' del ')
      : varias
        ? 'Hay más de una fecha posible. Esta es la más prudente: tomala como límite hasta confirmar cuál vale.'
        : `Contado desde ${regla.desde}: ${contado(primero)}.${primero.dudosa ? ' Esa fecha es dudosa: confirmala.' : ''}`,
    versiones: varias ? vencimientos.map((v) => `Si corre desde el ${contado(v)}, ${v.vence < hoy ? 'venció' : 'vence'} el ${fechaCorta(v.vence)}.`) : [],
    norma: `${normaDelFondo(f)}. Es un plazo en meses: se cuenta de fecha a fecha y no se descuentan fines de semana, feriados ni la feria (${COMPUTO_DE_FONDO.norma.replace(/^.*, /, '')}).`,
    avisos: [...(inhabil ? [`El ${fechaCorta(primero.vence)} es inhábil: presentá antes, no te confíes en que se corra al día siguiente.`] : []), regla.nota],
  };
}

/** El plazo en una línea, para el informe. */
export function lineaDeFondo(f: PlazoDeFondo, hoy: string): string {
  const t = textoDeFondo(f, hoy);
  const cuando = t.alerta ? `${t.alerta.vencida ? 'venció' : 'vence'} el ${fechaCorta(t.alerta.fecha)}. ` : '';
  return `${t.titulo}: ${cuando}${[t.detalle, ...t.versiones, `${mayuscula(t.norma)}`].join(' ')}`;
}
