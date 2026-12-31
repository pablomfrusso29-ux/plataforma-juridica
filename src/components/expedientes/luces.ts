import { color } from '@/components/tema';
import type { Luz } from '@/lib/seguimiento';

/** `fuerte` va en la barra y el punto; `tinta`, en la letra. */
export const LUZ: Record<Luz, { fuerte: string; fondo: string; tinta: string }> = {
  rojo: { fuerte: '#DC2626', fondo: color.peligroSuave, tinta: color.peligro },
  amarillo: { fuerte: color.urgenteFuerte, fondo: color.urgenteSuave, tinta: color.urgente },
  verde: { fuerte: color.okFuerte, fondo: color.okFondo, tinta: color.ok },
  azul: { fuerte: color.primarioVivo, fondo: color.primarioSuave, tinta: color.primario },
  gris: { fuerte: color.bordeFuerte, fondo: color.superficieSuave, tinta: color.neutroTexto },
};
