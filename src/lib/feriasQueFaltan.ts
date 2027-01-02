// Qué ferias judiciales faltan cargar en los próximos meses, en cada justicia
// con plazos propios.
import { sumarDias } from './fechas';
import { feriasSinCargar } from './plazos/calendario';
import type { JurisdiccionConPlazos } from './plazos/jurisdicciones';

const PROVINCIAS: Record<JurisdiccionConPlazos, string> = {
  tdf: 'Tierra del Fuego',
  nacion: 'Nación',
  pba: 'Buenos Aires',
  caba: 'Ciudad de Buenos Aires',
  cordoba: 'Córdoba',
  mendoza: 'Mendoza',
};

export type FeriaQueFalta = { provincia: string; feria: string };

export function feriasQueFaltan(hoy: string, dias = 210): FeriaQueFalta[] {
  return (Object.keys(PROVINCIAS) as JurisdiccionConPlazos[]).flatMap((j) =>
    feriasSinCargar(hoy, sumarDias(hoy, dias), j).map((aviso) => ({ provincia: PROVINCIAS[j], feria: /feria judicial de (.+?)\./.exec(aviso)?.[1] ?? 'fecha sin dato' })),
  );
}

/** Con menos días que estos ya conviene buscar la acordada. */
export const DIAS_PARA_BUSCARLA = 45;
export const feriasUrgentes = (hoy: string) => feriasQueFaltan(hoy, DIAS_PARA_BUSCARLA);
