// Contador de días hábiles entre dos fechas (herramienta pública).

import { avisosDeCobertura, type Fuente } from './calendario';
import { aISO, desdeISO, sumar } from './fechas';
import type { JurisdiccionConPlazos } from './jurisdicciones';
import { motivoInhabil } from './motor';
import type { TipoDias } from './reglas';

export type ConteoHabiles = {
  habiles: number;
  corridos: number;
  inhabiles: { fecha: string; motivo: string; fuente?: Fuente }[];
  avisos: string[];
};

const MAX_DIAS = 3 * 366;

/** Cuenta los días hábiles desde el día siguiente a `desde` hasta `hasta`, inclusive. */
export function contarHabiles(
  desde: string,
  hasta: string,
  tipoDias: TipoDias,
  jurisdiccion: JurisdiccionConPlazos = 'tdf',
): ConteoHabiles {
  for (const f of [desde, hasta]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || aISO(desdeISO(f)) !== f) throw new Error('Fecha inválida.');
  }
  if (hasta <= desde) throw new Error('La fecha final tiene que ser posterior a la inicial.');
  const inhabiles: ConteoHabiles['inhabiles'] = [];
  let habiles = 0;
  let corridos = 0;
  for (let d = sumar(desde, 1); d <= hasta; d = sumar(d, 1)) {
    if (++corridos > MAX_DIAS) throw new Error('El período no puede superar los tres años.');
    const m = motivoInhabil(d, tipoDias, jurisdiccion);
    if (m.inhabil) {
      // Los fines de semana no se listan uno por uno.
      if (m.motivo !== 'Fin de semana') inhabiles.push({ fecha: d, motivo: m.motivo ?? 'Inhábil', fuente: m.fuente });
    } else {
      habiles++;
    }
  }
  const avisos = avisosDeCobertura(desde, hasta, tipoDias === 'habiles_judiciales', jurisdiccion);
  if (tipoDias === 'habiles_administrativos') {
    avisos.push('No están cargados los asuetos ni los días inhábiles que pueda declarar la Administración provincial por decreto.');
  }
  return { habiles, corridos, inhabiles, avisos };
}
