// Arma el respaldo: pide las partes al servidor, las comprime, las cifra con la
// clave y las va escribiendo en `destino`, sin tener todo junto en la memoria.
//
// El resultado es un ZIP con cifrado AES-256 (formato WinZip), que se abre con
// 7-Zip y la clave aunque la app no exista más. Adentro hay otro ZIP con todo.
import { instructivo, sqlDeRestauracion } from './restaurar';
import type { ArchivoDelPlan, Resultado, Servidor } from './servidor';
import { cargarZip, NOMBRE_CONTENIDO, NOMBRE_INTERIOR } from './zip';

export type Avance = { paso: 'base' | 'archivos' | 'comprobar'; hecho: number; total: number };
export type Contenido = {
  formato: 1;
  creado: string;
  tablas: { nombre: string; filas: number }[];
  archivos: { nombre: string; deposito: string; ruta: string; tipo: string | null; bytes: number }[];
  faltantes: string[];
  /** Tamaño de cada entrada, para comprobar después que esté entera. */
  bytes: Record<string, number>;
  avisos: string[];
};

/** Bytes de enlaces que se piden juntos: vencen a los 10 minutos. */
const ENLACES_POR_TANDA = 20;

export async function armarRespaldo(o: {
  servidor: Servidor;
  clave: string;
  destino: WritableStream<Uint8Array>;
  avisar: (a: Avance) => void;
  fecha?: Date;
  senal?: AbortSignal;
}): Promise<Omit<Resultado, 'comprobado'> & { avisos: string[] }> {
  const { servidor, avisar, senal } = o;
  const zip = await cargarZip();
  const fecha = o.fecha ?? new Date();

  let escritos = 0;
  const contador = new TransformStream<Uint8Array, Uint8Array>({
    transform(p, c) {
      escritos += p.byteLength;
      c.enqueue(p);
    },
  });
  const corte = new AbortController();
  const alDisco = contador.readable.pipeTo(o.destino, { signal: corte.signal });
  const afuera = new zip.ZipWriter(contador.writable, { zip64: true });
  const tubo = new TransformStream<Uint8Array, Uint8Array>();
  const cifrado = afuera.add(NOMBRE_INTERIOR, tubo.readable, {
    level: 0,
    password: o.clave,
    encryptionStrength: 3,
    lastModDate: fecha,
  });
  // Si falla el disco, se corta enseguida en vez de quedar esperando.
  let falla: unknown = null;
  const rompe = new Promise<never>((_, cortar) => {
    const avisarFalla = (e: unknown) => {
      falla ??= e;
      cortar(e);
    };
    alDisco.catch(avisarFalla);
    cifrado.catch(avisarFalla);
  });
  rompe.catch(() => {});
  const oFalla = <T>(p: Promise<T>) => Promise.race([p, rompe]);

  const adentro = new zip.ZipWriter(tubo.writable, { zip64: true });
  const contenido: Contenido = { formato: 1, creado: fecha.toISOString(), tablas: [], archivos: [], faltantes: [], bytes: {}, avisos: [] };

  const agregarTexto = async (nombre: string, texto: string) => {
    const datos = new TextEncoder().encode(texto);
    await oFalla(adentro.add(nombre, new zip.Uint8ArrayReader(datos), { lastModDate: fecha }));
    contenido.bytes[nombre] = datos.byteLength;
  };

  try {
    // --- Base ---
    avisar({ paso: 'base', hecho: 0, total: 1 });
    const plan = await oFalla(servidor.plan());
    contenido.avisos.push(...plan.estructura.sin_cubrir.map((x) => `La estructura no incluye: ${x}`));
    const restaurar = sqlDeRestauracion(plan);
    for (const [nombre, texto] of Object.entries(restaurar)) await agregarTexto(`base/${nombre}`, texto);

    let filas = 0;
    for (const [i, t] of plan.tablas.entries()) {
      avisar({ paso: 'base', hecho: i, total: plan.tablas.length });
      const nombre = `base/datos/${t.esquema}.${t.tabla}.csv`;
      let desde: string[] | null = null;
      let primera = true;
      let deLaTabla = 0;
      let bytes = 0;
      const partes = new ReadableStream<Uint8Array>(
        {
          async pull(c) {
            try {
              if (!primera && !desde) return c.close();
              const p = await servidor.tabla(t, desde);
              primera = false;
              desde = p.siguiente;
              deLaTabla += p.filas;
              bytes += p.csv.byteLength;
              if (p.csv.byteLength) c.enqueue(p.csv);
              else if (!desde) c.close();
            } catch (e) {
              c.error(e);
            }
          },
        },
        { highWaterMark: 1 },
      );
      await oFalla(adentro.add(nombre, partes, { lastModDate: fecha }));
      contenido.bytes[nombre] = bytes;
      contenido.tablas.push({ nombre: `${t.esquema}.${t.tabla}`, filas: deLaTabla });
      filas += deLaTabla;
    }

    // --- Archivos ---
    const lista: ArchivoDelPlan[] = [];
    for (let desde: string[] | null = null, sigue = true; sigue; ) {
      const p: { archivos: ArchivoDelPlan[]; siguiente: string[] | null } = await oFalla(servidor.archivos(desde));
      lista.push(...p.archivos);
      desde = p.siguiente;
      sigue = !!desde;
    }
    const totalBytes = lista.reduce((a, x) => a + x.bytes, 0);
    let bajados = 0;
    avisar({ paso: 'archivos', hecho: 0, total: totalBytes });
    for (let i = 0; i < lista.length; ) {
      // Una tanda es de un solo depósito.
      const tanda = lista.slice(i, i + ENLACES_POR_TANDA).filter((x) => x.deposito === lista[i].deposito);
      i += tanda.length;
      const enlaces = await oFalla(servidor.enlaces(tanda[0].deposito, tanda.map((x) => x.ruta)));
      for (const a of tanda) {
        senal?.throwIfAborted();
        const enlace = enlaces.get(a.ruta);
        const datos = enlace ? await oFalla(servidor.bajar(enlace)) : null;
        const nombre = `archivos/${a.deposito}/${a.ruta}`;
        if (datos) {
          await oFalla(adentro.add(nombre, new zip.Uint8ArrayReader(datos), { lastModDate: fecha }));
          contenido.bytes[nombre] = datos.byteLength;
          contenido.archivos.push({ nombre, deposito: a.deposito, ruta: a.ruta, tipo: a.tipo, bytes: datos.byteLength });
        } else {
          contenido.faltantes.push(nombre);
        }
        bajados += a.bytes;
        avisar({ paso: 'archivos', hecho: bajados, total: totalBytes });
      }
    }

    await agregarTexto('LEEME.txt', instructivo(contenido));
    // El último: si está, la copia llegó hasta el final.
    const cierre = new TextEncoder().encode(JSON.stringify(contenido, null, 2));
    await oFalla(adentro.add(NOMBRE_CONTENIDO, new zip.Uint8ArrayReader(cierre), { lastModDate: fecha }));
    await oFalla(adentro.close());
    await cifrado;
    await oFalla(afuera.close());
    await alDisco;
    return { bytes: escritos, filas, archivos: contenido.archivos.length, faltantes: contenido.faltantes.length, avisos: contenido.avisos };
  } catch (e) {
    // Descarta lo escrito: con el destino abortado, el navegador no deja un archivo a medias.
    corte.abort(e);
    await alDisco.catch(() => {});
    throw falla ?? e;
  }
}
