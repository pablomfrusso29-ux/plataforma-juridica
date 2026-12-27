// Jurisdicciones con plazos cargados. Los códigos son los de `expedientes.jurisdiccion`.

import type { Jurisdiccion } from '../portales/portales';

export type JurisdiccionConPlazos = Exclude<Jurisdiccion, 'otra'>;

/** Quién puede declarar inhábil un día para los plazos judiciales. */
export const AUTORIDAD_JUDICIAL: Record<JurisdiccionConPlazos, string> = {
  tdf: 'el Superior Tribunal',
  nacion: 'la Corte Suprema',
  caba: 'el Consejo de la Magistratura',
  pba: 'la Suprema Corte',
  cordoba: 'el Tribunal Superior',
  mendoza: 'la Suprema Corte',
};

export function tienePlazos(jurisdiccion: string): jurisdiccion is JurisdiccionConPlazos {
  return jurisdiccion in AUTORIDAD_JUDICIAL;
}
