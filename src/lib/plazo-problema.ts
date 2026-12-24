// El plazo que el análisis le asignó a un problema, calculado con el motor.
import { buscarRegla, calcularPlazo, type Regla, type ResultadoPlazo } from './plazos';
import type { Problema } from './tipos';

export type PlazoDelProblema = {
  regla: Regla;
  /** null si no se sabe la fecha de notificación. */
  resultado: ResultadoPlazo | null;
  motivo: string | null;
};

/** Calcula el plazo sugerido con el motor de plazos, si hay regla. */
export function plazoDelProblema(p: Pick<Problema, 'plazo_sugerido'>): PlazoDelProblema | null {
  const s = p.plazo_sugerido;
  if (!s?.regla_id) return null;
  const regla = buscarRegla(s.regla_id);
  if (!regla) return null;
  let resultado: ResultadoPlazo | null = null;
  if (s.notificacion) {
    try {
      resultado = calcularPlazo({ notificacion: s.notificacion, dias: regla.dias, fuero: regla.fuero, tipoDias: regla.tipoDias });
    } catch {
      resultado = null;
    }
  }
  return { regla, resultado, motivo: s.motivo };
}

/**
 * El plazo de 90 días del art. 54 vale solo si la notificación no indicó los
 * recursos. Hasta cotejar la cédula hay que contar también el de 10 días de la
 * reconsideración, que es el más corto. Null si el plazo no depende de eso.
 */
export function plazoCortoPorConfirmar(p: Pick<Problema, 'plazo_sugerido'>): { regla: Regla; vencimiento: string } | null {
  const pl = plazoDelProblema(p);
  if (pl?.regla.id !== 'adm-recurso-sin-indicacion' || !pl.resultado || !p.plazo_sugerido?.notificacion) return null;
  const regla = buscarRegla('adm-reconsideracion');
  if (!regla) return null;
  const { vencimiento } = calcularPlazo({
    notificacion: p.plazo_sugerido.notificacion,
    dias: regla.dias,
    fuero: regla.fuero,
    tipoDias: regla.tipoDias,
  });
  return { regla, vencimiento };
}
