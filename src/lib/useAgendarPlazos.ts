import { useEffect, useRef } from 'react';

import { aceptarProblema, agendarPlazoDelProblema } from './datos';
import { hoyISO } from './fechas';
import { fondoParaAgendar, plazoParaAgendar, type Agendado } from './que-hacer';
import type { Problema } from './tipos';

/** Le falta agendar el plazo. Sin la migración la columna no viene, y no se agenda nada. */
const faltaAgendar = (p: Problema) => p.tablero_estado === 'listo' && p.plazo_agendado_at === null;

/** Desde cuándo corre el plazo que le puso el análisis. */
const corre = (p: Problema, casoId: string) => (p.plazo_sugerido?.notificacion ? { caso_id: casoId, cuenta_desde: p.plazo_sugerido.notificacion } : null);

/** Acepta el problema y agenda su plazo, para que el caso ya se abra con el vencimiento. Devuelve el caso. */
export async function aceptarYAgendar(p: Problema): Promise<string> {
  const casoId = await aceptarProblema(p.id);
  const v = faltaAgendar(p) ? plazoParaAgendar(p, [], hoyISO()) : null;
  const fondo = faltaAgendar(p) ? fondoParaAgendar(p, [], hoyISO()) : [];
  // Si esto falla el caso ya está abierto: lo reintenta su pantalla, que avisa si no puede.
  if (v || fondo.length) await agendarPlazoDelProblema(p.id, v === 'ya-esta' ? null : v, corre(p, casoId), { casoId, fondo }).catch(() => undefined);
  return casoId;
}

/**
 * Agenda en el caso el vencimiento de los problemas aceptados, una sola vez por
 * problema. Va en las pantallas del caso y del análisis: si se aceptó antes de
 * que el análisis terminara, se agenda cuando está listo.
 */
export function useAgendarPlazos(
  problemas: Problema[],
  /** Los vencimientos que ya tiene el caso. */
  agendados: (casoId: string) => Agendado[],
  recargar: () => Promise<void>,
  onError: (e: string) => void,
) {
  const pedidos = useRef(new Set<string>());
  useEffect(() => {
    for (const p of problemas) {
      if (p.estado !== 'aceptado' || !p.caso_id || !faltaAgendar(p)) continue;
      if (pedidos.current.has(p.id)) continue;
      const v = plazoParaAgendar(p, agendados(p.caso_id), hoyISO());
      const fondo = fondoParaAgendar(p, agendados(p.caso_id), hoyISO());
      if (!v && !fondo.length) continue;
      pedidos.current.add(p.id);
      agendarPlazoDelProblema(p.id, v === 'ya-esta' ? null : v, corre(p, p.caso_id), { casoId: p.caso_id, fondo })
        .then(recargar)
        .catch((e) => onError(`No se pudo agendar el vencimiento. Agendalo a mano en «Tareas y plazos». ${e instanceof Error ? e.message : e}`));
    }
  });
}
