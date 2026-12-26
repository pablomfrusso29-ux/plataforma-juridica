// Abre un respaldo con su clave y lo lee entero, sin mandar nada a ningún lado.
import type { Contenido } from './armar';
import { cargarZip, NOMBRE_CONTENIDO, NOMBRE_INTERIOR } from './zip';

export type Comprobacion = { creado: string; tablas: number; filas: number; archivos: number; faltantes: string[]; avisos: string[] };

/** Un problema del respaldo, con un mensaje para mostrar. */
export class RespaldoConProblemas extends Error {}

export async function comprobarRespaldo(o: {
  archivo: Blob;
  clave: string;
  avisar?: (hecho: number, total: number) => void;
}): Promise<Comprobacion> {
  const zip = await cargarZip();
  const abrir = async (b: Blob) => {
    try {
      return await new zip.ZipReader(new zip.BlobReader(b)).getEntries();
    } catch {
      throw new RespaldoConProblemas('El archivo está incompleto o no es un respaldo de la app.');
    }
  };
  const afuera = (await abrir(o.archivo)).find((e) => e.filename === NOMBRE_INTERIOR);
  if (!afuera || afuera.directory || !afuera.encrypted) throw new RespaldoConProblemas('El archivo no es un respaldo de la app.');

  let interior: Blob;
  try {
    // Al llegar al final se controla la firma: si cambió un solo byte, falla.
    interior = await afuera.getData(new zip.BlobWriter(), { password: o.clave, checkSignature: true });
  } catch (e) {
    if (e instanceof Error && e.message === zip.ERR_INVALID_PASSWORD) throw new RespaldoConProblemas('La clave no es la de este respaldo.');
    throw new RespaldoConProblemas('El archivo está dañado: no uses esta copia y hacé una nueva.');
  }

  const entradas = await abrir(interior);
  const indice = entradas.find((e) => e.filename === NOMBRE_CONTENIDO);
  if (!indice || indice.directory) throw new RespaldoConProblemas('El respaldo quedó por la mitad. Hacé uno nuevo.');
  const contenido = JSON.parse(await indice.getData(new zip.TextWriter())) as Contenido;

  const porNombre = new Map(entradas.map((e) => [e.filename, e]));
  const esperados = Object.entries(contenido.bytes);
  let hecho = 0;
  for (const [nombre, bytes] of esperados) {
    const e = porNombre.get(nombre);
    let leidos = 0;
    if (e && !e.directory) {
      const cuenta = new WritableStream<Uint8Array>({
        write(p) {
          leidos += p.byteLength;
        },
      });
      await e.getData(cuenta, { checkSignature: true }).catch(() => {
        leidos = -1;
      });
    }
    if (!e || leidos !== bytes) throw new RespaldoConProblemas(`No se pudo leer «${nombre}» dentro del respaldo. Hacé uno nuevo.`);
    o.avisar?.(++hecho, esperados.length);
  }
  return {
    creado: contenido.creado,
    tablas: contenido.tablas.length,
    filas: contenido.tablas.reduce((a, t) => a + t.filas, 0),
    archivos: contenido.archivos.length,
    faltantes: contenido.faltantes,
    avisos: contenido.avisos,
  };
}
