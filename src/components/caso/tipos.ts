import type { CasoConCliente, cronometroEnMarcha, DetalleCaso, FuenteDeCaso, JuicioConCaducidad } from '@/lib/datos';

/** Todo lo que carga la ficha del caso; cada pestaña usa su parte. */
export type DatosFicha = DetalleCaso & {
  caso: CasoConCliente;
  cronometro: Awaited<ReturnType<typeof cronometroEnMarcha>>;
  fuentes: FuenteDeCaso[];
  caducidades: JuicioConCaducidad[];
};

/** Ejecuta un cambio, recarga la ficha y muestra el error si falla. */
export type Accion = (f: () => Promise<unknown>) => Promise<void>;
