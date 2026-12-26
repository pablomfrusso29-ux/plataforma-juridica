// Pedidos a la función del servidor `respaldar`. Cada parte se vuelve a pedir si
// falla la conexión o el servidor llega a su límite.

export type TablaDelPlan = { esquema: string; tabla: string; columnas: string[] };
export type Plan = { tablas: TablaDelPlan[]; estructura: { antes: string; despues: string; sin_cubrir: string[] } };
export type ArchivoDelPlan = { deposito: string; ruta: string; bytes: number; tipo: string | null };
export type Resultado = { bytes: number; filas: number; archivos: number; faltantes: number; comprobado: boolean };

export type Servidor = {
  plan(): Promise<Plan>;
  tabla(t: TablaDelPlan, desde: string[] | null): Promise<{ csv: Uint8Array; filas: number; siguiente: string[] | null }>;
  archivos(desde: string[] | null): Promise<{ archivos: ArchivoDelPlan[]; siguiente: string[] | null }>;
  enlaces(deposito: string, rutas: string[]): Promise<Map<string, string | null>>;
  /** Contenido de un archivo, o null si ya no está en el depósito. */
  bajar(enlace: string): Promise<Uint8Array | null>;
  terminar(r: Resultado): Promise<void>;
};

export type Conexion = { url: string; clavePublica: string; token: () => Promise<string>; senal?: AbortSignal };

const INTENTOS = 5;

/** Error con un mensaje para mostrar; no tiene sentido repetir el pedido. */
export class ErrorDelServidor extends Error {}

const esperar = (ms: number, senal?: AbortSignal) =>
  new Promise<void>((listo, cortar) => {
    const reloj = setTimeout(listo, ms);
    senal?.addEventListener('abort', () => {
      clearTimeout(reloj);
      cortar(senal.reason);
    });
  });

async function conReintentos<T>(senal: AbortSignal | undefined, intento: () => Promise<T>): Promise<T> {
  for (let i = 1; ; i++) {
    senal?.throwIfAborted();
    try {
      return await intento();
    } catch (e) {
      if (e instanceof ErrorDelServidor || senal?.aborted || i >= INTENTOS) throw e;
      await esperar(500 * 2 ** i, senal);
    }
  }
}

async function pedir(c: Conexion, cuerpo: Record<string, unknown>): Promise<Response> {
  const r = await fetch(`${c.url}/functions/v1/respaldar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await c.token()}`, apikey: c.clavePublica, 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
    signal: c.senal,
  });
  if (r.ok) return r;
  const mensaje = ((await r.json().catch(() => null)) as { error?: string } | null)?.error;
  if (r.status === 404 && !mensaje) throw new ErrorDelServidor('Falta publicar el respaldo en el servidor.');
  if (r.status < 500) throw new ErrorDelServidor(mensaje ?? 'El servidor rechazó el pedido.');
  throw new Error(mensaje ?? 'El servidor no respondió.');
}

/** Confirma la contraseña de la cuenta y devuelve el permiso para este respaldo. */
export async function abrirRespaldo(c: Conexion, claveCuenta: string): Promise<string> {
  // Sin reintentos: cada uno contaría como un intento de contraseña.
  const r = await pedir(c, { accion: 'abrir', clave_cuenta: claveCuenta });
  return ((await r.json()) as { respaldo: string }).respaldo;
}

export function servidorDe(c: Conexion, respaldo: string): Servidor {
  const json = <T>(cuerpo: Record<string, unknown>) =>
    conReintentos(c.senal, async () => (await (await pedir(c, { ...cuerpo, respaldo })).json()) as T);
  return {
    plan: () => json<Plan>({ accion: 'plan' }),
    tabla: (t, desde) =>
      conReintentos(c.senal, async () => {
        const r = await pedir(c, { accion: 'tabla', respaldo, esquema: t.esquema, tabla: t.tabla, desde });
        const filas = r.headers.get('x-filas');
        // Sin este dato no se sabe si falta otra parte: mejor cortar que guardar una copia incompleta.
        if (filas === null) throw new ErrorDelServidor('El servidor respondió algo inesperado.');
        const siguiente = r.headers.get('x-siguiente');
        return {
          csv: new Uint8Array(await r.arrayBuffer()),
          filas: Number(filas),
          siguiente: siguiente ? (JSON.parse(decodeURIComponent(siguiente)) as string[]) : null,
        };
      }),
    archivos: (desde) => json({ accion: 'archivos', desde }),
    enlaces: async (deposito, rutas) => {
      const { enlaces } = await json<{ enlaces: { ruta: string; camino: string | null }[] }>({ accion: 'enlaces', deposito, rutas });
      return new Map(enlaces.map((e) => [e.ruta, e.camino && c.url + e.camino]));
    },
    bajar: (enlace) =>
      conReintentos(c.senal, async () => {
        const r = await fetch(enlace, { signal: c.senal });
        if (r.status === 404 || r.status === 400) return null;
        if (!r.ok) throw new Error('No se pudo bajar un archivo.');
        return new Uint8Array(await r.arrayBuffer());
      }),
    terminar: async (r) => {
      await json({ accion: 'terminar', ...r });
    },
  };
}
