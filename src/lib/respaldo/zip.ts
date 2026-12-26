// zip.js se carga recién cuando el administrador usa el respaldo. Sin procesos
// aparte (web workers): Metro no los empaqueta.
export async function cargarZip() {
  const zip = await import('@zip.js/zip.js');
  zip.configure({ useWebWorkers: false });
  return zip;
}

/** Nombre del ZIP que va adentro del cifrado: así tampoco se ven los nombres de los archivos. */
export const NOMBRE_INTERIOR = 'respaldo.zip';
export const NOMBRE_CONTENIDO = 'contenido.json';
