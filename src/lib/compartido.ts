// Archivo que llegó a la app con «Compartir» desde otra app (por ejemplo, un
// audio de WhatsApp) y espera que el abogado elija a qué caso o consulta va.
// Vive solo en memoria mientras la app está abierta.

export type ArchivoCompartido = { uri: string; name: string; mimeType: string | null; size: number | null };

let pendientes: ArchivoCompartido[] = [];

export function guardarCompartido(...archivos: ArchivoCompartido[]) {
  pendientes = archivos;
}

/** Devuelve lo pendiente y lo saca de la espera. */
export function tomarCompartidos(): ArchivoCompartido[] {
  const lista = pendientes;
  pendientes = [];
  return lista;
}

/** Para las pantallas que reciben un solo archivo. */
export const tomarCompartido = (): ArchivoCompartido | null => tomarCompartidos()[0] ?? null;
