import type { CasoConCliente, cronometroEnMarcha, DetalleCaso, FuenteDeCaso, JuicioConCaducidad } from '@/lib/datos';
import type { VencimientoUnido } from '@/lib/ficha-expediente';

/** Todo lo que carga la ficha del caso; cada pestaña usa su parte. */
export type DatosFicha = Omit<DetalleCaso, 'vencimientos'> & {
  /** Sin repetir los que anotaron la cédula y el análisis. */
  vencimientos: VencimientoUnido[];
  caso: CasoConCliente;
  cronometro: Awaited<ReturnType<typeof cronometroEnMarcha>>;
  fuentes: FuenteDeCaso[];
  caducidades: JuicioConCaducidad[];
};

/** Ejecuta un cambio, recarga la ficha y muestra el error si falla. */
export type Accion = (f: () => Promise<unknown>) => Promise<void>;
