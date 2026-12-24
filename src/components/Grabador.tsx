// En el celular (app instalada) todavía no se graba desde acá: se sube el audio
// o se dicta con el teclado. La versión web está en Grabador.web.tsx.
export type Grabacion = { uri: string; nombre: string; mime: string; segundos: number };

export function sePuedeGrabar(): boolean {
  return false;
}

export function Grabador(_: { grabacion: Grabacion | null; onCambio: (g: Grabacion | null) => void }) {
  return null;
}
