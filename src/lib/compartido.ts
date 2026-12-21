// Archivo que llegó a la app con «Compartir» desde otra app (por ejemplo, un
// audio de WhatsApp) y espera que el abogado elija a qué caso o consulta va.
// Vive solo en memoria mientras la app está abierta.

export type ArchivoCompartido = { uri: string; name: string; mimeType: string | null; size: number | null };

let pendiente: ArchivoCompartido | null = null;

export function guardarCompartido(a: ArchivoCompartido) {
  pendiente = a;
}

/** Devuelve el archivo pendiente y lo saca de la espera. */
export function tomarCompartido(): ArchivoCompartido | null {
  const a = pendiente;
  pendiente = null;
  return a;
}
