// Lo que la IA puede leer de la Biblioteca mientras charla con el abogado: los
// artículos que se nombran y los fallos sobre un punto. Cada cosa vuelve con su
// marca ([ccyc-510], [juris-123]); la IA cita con la marca y la cita verdadera la
// escribe el servidor. Así no puede citar algo que no salió de la Biblioteca.
import { extractoDe, repartirPorCuestion, type FalloHallado } from './fallos.ts';
import { plano } from './normas-nombradas.ts';
import { notaDeVigencia } from './vigencia.ts';

// La app también revisa los tipos de este archivo y no conoce el paquete del servidor.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseClient = { from: (tabla: string) => any; rpc: (nombre: string, datos: Record<string, unknown>) => any };

const texto = { type: 'string' } as const;
const lista = { type: 'array', items: texto } as const;

export const HERRAMIENTAS = [
  {
    name: 'leer_articulos',
    description:
      'Trae de la Biblioteca el texto oficial de artículos de una norma. Usala cuando el abogado nombra un artículo cuyo texto no tenés, o cuando para escribir el cambio hay que saber qué dice. Una llamada por norma, con todos los artículos juntos.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['norma', 'articulos'],
      properties: {
        norma: { ...texto, description: 'La norma con su número o su nombre, y si es nacional o provincial. Por ejemplo: «Código Civil y Comercial», «Ley nacional 20.744», «Ley provincial 147».' },
        articulos: { ...lista, description: 'Solo los números: «510», «92 bis». Hasta 12.' },
      },
    },
  },
  {
    name: 'buscar_fallos',
    description:
      'Busca fallos en la Biblioteca sobre un punto jurídico y trae de cada uno el resumen, el tramo que lo trata y cómo terminó. Usala solo si el abogado pide fallos, jurisprudencia o antecedentes. Una llamada por cada punto.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['punto', 'instituto', 'expresiones', 'palabras', 'de_donde', 'expediente'],
      properties: {
        punto: { ...texto, description: 'Lo que tendría que resolver el fallo, en una oración.' },
        instituto: { ...texto, description: 'Cómo nombra al tema cualquier fallo que lo trate, en dos a cuatro palabras. Solo se buscan fallos que lo nombren. Por ejemplo: «compensación económica».' },
        expresiones: { ...lista, description: 'De una a cuatro expresiones más, como las escribiría el tribunal, propias del punto y no de cualquier juicio. Por ejemplo: «desequilibrio manifiesto», «unión convivencial».' },
        palabras: { ...texto, description: 'Otras palabras que ayudan a distinguirlos.' },
        de_donde: { type: 'string', enum: ['provincia', 'otras', 'todos'], description: 'provincia: pidió solo los de la provincia del caso. otras: pidió de otras provincias o de la Nación. todos: no aclaró.' },
        expediente: { ...texto, description: 'Si nombró un fallo: su número de expediente o su carátula. Si no, vacío.' },
      },
    },
  },
] as const;

export const REGLAS_DE_LA_BIBLIOTECA = `- Podés leer la Biblioteca con las herramientas. Si te falta el texto de una norma que nombró el abogado, leelo antes de contestar: no dejes en [completar] ni digas que no lo tenés sin haberlo buscado. Pedí todo lo que necesites junto, en una sola vez. Si la norma o el fallo no aparecen, decilo.
- Lo que traen las herramientas viene con una marca entre corchetes. En el texto de los cambios citalo con esa marca sola, sin escribir la cita: «…con dos años de convivencia [ccyc-510]». El sistema la reemplaza por la cita completa. No uses marcas en respuesta: ahí nombrá el artículo, o el tribunal y la carátula.
- Cuando busques fallos, leé qué venía decidido, cómo terminó y a quién le dio la razón. En fallos devolvé los que de verdad resuelven el punto, con su marca, si son a_favor o en_contra de tu cliente, por qué en una oración y un pasaje copiado tal cual del texto. Si el reclamo de alguien en el lugar de tu cliente se rechazó, es en_contra, aunque la regla que enuncia sirva.
- En respuesta decí cuántos encontraste y cuáles son en contra. No cites en el escrito uno en contra, salvo que el abogado lo pida. Los de otra provincia orientan y no obligan: decilo. Si ninguno resuelve el punto, decilo y no cites ninguno: nunca nombres un fallo de memoria.`;

// --- Artículos ----------------------------------------------------------------------

const SIGLAS: [RegExp, string][] = [
  [/^(lct|ley de contrato de trabajo)$/, 'ley-nac-20744'],
  [/^(ldc|lpc|ley de defensa del consumidor)$/, 'ley-nac-24240'],
  [/^(cpccn|codigo procesal civil y comercial de la nacion)$/, 'ley-nac-17454'],
  [/^(cn|constitucion|constitucion nacional|constitucion de la nacion( argentina)?)$/, 'cn'],
];

/** A qué norma se refiere. `ids` van por orden de preferencia; `titulo` es para buscarla por el nombre. */
export function queNorma(norma: string, jurisdiccion: string): { ccyc: true } | { ids: string[] } | { titulo: string } {
  const t = plano(norma.replace(/(\d)\.(?=\d{3})/g, '$1'));
  if (/\b(ccyc|cccn|ccycn|26994)\b/.test(t) || (/civil y comercial/.test(t) && !/procesal/.test(t))) return { ccyc: true };
  const sigla = SIGLAS.find(([r]) => r.test(t));
  if (sigla) return { ids: [sigla[1]] };
  if (/^constitucion/.test(t)) return { ids: [`cp-${jurisdiccion}`] };
  const numero = /\b\d+\b/.exec(t)?.[0];
  if (!numero) return { titulo: t === 'cpcc' ? 'codigo procesal civil comercial' : t.replace(/\b(de )?(la )?(provincia(l)?|nacional|nacion|argentina)\b.*$/, '').trim() || t };
  const tipo = /\b(decreto|dnu)\b/.test(t) && !/decreto ley/.test(t) ? 'dto' : /\bresolucion\b/.test(t) ? 'res' : 'ley';
  const nacional = `${tipo}-nac-${numero}`;
  const provincial = `${tipo}-${jurisdiccion}-${numero}`;
  if (/\bnacional\b|\bnacion\b/.test(t)) return { ids: [nacional, provincial] };
  if (/\bprovincia(l)?\b/.test(t)) return { ids: [provincial, nacional] };
  // Las leyes nacionales que se usan tienen cinco cifras; las de las provincias, casi siempre menos.
  return { ids: numero.length >= 5 ? [nacional, provincial] : [provincial, nacional] };
}

/** «art. 92 BIS» → «92 bis»; «1.641» → «1641». Hay códigos que numeran «12.1.2». */
export const numeroDeArticulo = (t: string) =>
  /\d+(?:\.\d+)*(?: ?(?:bis|ter|qu[aá]ter|quinquies|sexies))?/i
    .exec(t)?.[0]
    .toLowerCase()
    .replace(/^(\d)\.(\d{3})(?!\d)/, '$1$2')
    .replace(/(\d)([a-z])/, '$1 $2') ?? null;

const LARGO_ARTICULO = 2500;
const ARTICULOS_POR_VEZ = 12;

type Articulo = { id: string; numero: string; epigrafe: string | null; texto_vigente: string | null; derogado: boolean; vigente_segun: string | null };

async function leerArticulos(admin: SupabaseClient, jurisdiccion: string, entrada: { norma?: unknown; articulos?: unknown }): Promise<string> {
  const norma = String(entrada.norma ?? '').slice(0, 200);
  const numeros = [...new Set((Array.isArray(entrada.articulos) ? entrada.articulos : []).flatMap((x) => numeroDeArticulo(String(x)) ?? []))].slice(0, ARTICULOS_POR_VEZ);
  if (!norma || !numeros.length) return 'Falta la norma o el número de los artículos.';
  const cual = queNorma(norma, jurisdiccion);
  const faltan = (hay: string[]) => {
    const sin = numeros.filter((n) => !hay.includes(n));
    return sin.length ? [`No están en la Biblioteca: ${sin.map((n) => `art. ${n}`).join(', ')}.`] : [];
  };
  if ('ccyc' in cual) {
    const { data, error } = await admin.from('ccyc_articulos').select('articulo, epigrafe, texto').in('articulo', numeros.map((n) => parseInt(n))).order('articulo');
    if (error) throw error;
    const filas = (data as { articulo: number; epigrafe: string | null; texto: string }[]).filter((a) => numeros.includes(String(a.articulo)));
    return ['Código Civil y Comercial de la Nación (Ley 26.994)', ...filas.map((a) => `[ccyc-${a.articulo}] Art. ${a.articulo}. ${a.epigrafe ?? ''}\n${corto(a.texto, LARGO_ARTICULO)}`), ...faltan(filas.map((a) => String(a.articulo)))].join('\n\n');
  }
  let normas: { id: string; titulo: string }[];
  if ('ids' in cual) {
    const { data, error } = await admin.from('biblioteca_normas').select('id, titulo').in('id', cual.ids);
    if (error) throw error;
    normas = (data as { id: string; titulo: string }[]).sort((a, b) => cual.ids.indexOf(a.id) - cual.ids.indexOf(b.id));
  } else {
    const { data, error } = await admin.from('biblioteca_normas').select('id, titulo').textSearch('busqueda_titulo', cual.titulo, { type: 'plain', config: 'spanish' }).or(`id.eq.cn,id.eq.cp-${jurisdiccion},id.like.%-nac-%,id.like.%-${jurisdiccion}-%`).limit(60);
    if (error) throw error;
    // Las que modifican a otra nombran a la otra en el título, y son más largas.
    normas = (data as { id: string; titulo: string }[]).sort((a, b) => Number(/modific/i.test(a.titulo)) - Number(/modific/i.test(b.titulo)) || Number(b.id.includes(`-${jurisdiccion}-`)) - Number(a.id.includes(`-${jurisdiccion}-`)) || a.titulo.length - b.titulo.length);
  }
  if (!normas.length) return `«${norma}» no está en la Biblioteca.`;
  const { data, error } = await admin.from('biblioteca_articulos').select('id, numero, epigrafe, texto_vigente, derogado, vigente_segun').eq('norma_id', normas[0].id).in('numero', numeros).order('orden');
  if (error) throw error;
  const filas = data as Articulo[];
  return [
    normas[0].titulo,
    ...filas.map((a) => [`[${a.id}] Art. ${a.numero}. ${a.epigrafe ?? ''}${a.derogado ? ' DEROGADO: no lo cites como vigente.' : ''}`, notaDeVigencia(a), corto(a.texto_vigente ?? 'Sin texto.', LARGO_ARTICULO)].filter(Boolean).join('\n')),
    ...faltan(filas.map((a) => a.numero)),
    normas[1] && `Con el mismo número o nombre está también: ${normas[1].titulo}. Si era esa, pedila aclarando si es nacional o provincial.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

const corto = (t: string, n: number) => {
  const s = t.replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n)}…` : s;
};

// --- Fallos -------------------------------------------------------------------------

type Fallo = FalloHallado & { tribunal: string; caratula: string; cita: string | null; url: string | null; pagina: number | null; texto: string | null; jurisdiccion: string | null; con_paginas: boolean | null; sin_efecto?: string | null };

/** Cuántos lee. Con menos de ocho de la provincia se perdían fallos que resolvían el punto. */
const LUGARES = {
  provincia: { total: 8, porCuestion: 8, locales: 8, nacion: 0, minimo: 0.6 },
  otras: { total: 6, porCuestion: 6, locales: 0, nacion: 1, minimo: 0.6 },
  todos: { total: 9, porCuestion: 9, locales: 7, nacion: 1, minimo: 0.6 },
};
const LARGO_RESUMEN = 700;
const LARGO_EXTRACTO = 1900;
const LARGO_FINAL = 900;
const LARGO_DE_ANTES = 750;
const PAGINAS_DEL_FINAL = 2;
/** La Biblioteca no ofrece como fallos los documentos de ese organismo: misma regla que analizar-consulta. */
const AFUERA = /^https?:\/\/([^/]+\.)?tcptdf((-my)?\.sharepoint\.com|\.gob\.ar)(\/|$)/i;

/** Lo que había decidido el juez anterior. Sin esto, «confirma la sentencia» no dice quién ganó. */
export function comoVenia(comienzo: string): string {
  const t = comienzo.replace(/\s+/g, ' ');
  const i = t.search(/rechaz[aoó]|rechazar|(hizo|hace|hacer|haciendo) lugar|admit(e|i[oó])|desestim/i);
  return i < 0 ? '' : corto(t.slice(Math.max(0, i - 250)), LARGO_DE_ANTES);
}

/** La parte que resuelve. Cada tribunal la encabeza distinto; si no se reconoce, las últimas líneas. */
export function comoTermino(final: string): string {
  const inicio = [...final.matchAll(/RESUELVEN?\b|R E S U E L V E|SENTENCIA\s*:|F\s?A\s?L\s?L\s?[AO]\s*:/g)].at(-1)?.index;
  return corto(inicio === undefined ? final.slice(-LARGO_FINAL) : final.slice(inicio), LARGO_FINAL);
}

async function porNombre(admin: SupabaseClient, usuario: string, nombre: string): Promise<Fallo[]> {
  // A quien no puede ver la base, no se le trae nada.
  const { data: lector } = await admin.from('fallos_prueba_lectores').select('user_id').eq('user_id', usuario).maybeSingle();
  if (!lector) return [];
  const campos = 'id, tribunal, caratula, cita, url, jurisdiccion, con_paginas, resumen_oficial, resultado_oficial, sin_efecto';
  const expediente = /\d[\d.\-/]*\/\d{2,4}|\d{4,}/.exec(nombre)?.[0];
  const q = admin.from('fallos_prueba').select(campos).limit(3);
  const { data, error } = await (expediente ? q.ilike('expediente', `%${expediente}%`) : q.ilike('caratula', `%${nombre.replace(/[%_\\]/g, ' ').trim()}%`));
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((f) => ({ ...f, fallo_id: f.id as string, pagina: null, texto: null, resumen: (f.resumen_oficial ?? f.resultado_oficial) as string | null }) as unknown as Fallo);
}

async function buscarFallos(
  admin: SupabaseClient,
  d: { usuario: string; problemaId: string; sacados: string[] },
  entrada: { instituto?: unknown; expresiones?: unknown; palabras?: unknown; de_donde?: unknown; expediente?: unknown },
): Promise<string> {
  const instituto = String(entrada.instituto ?? '').trim();
  const expresiones = [...new Set([instituto, ...(Array.isArray(entrada.expresiones) ? entrada.expresiones : []).map((x) => String(x).trim())])].filter(Boolean).slice(0, 5);
  const donde = entrada.de_donde === 'provincia' || entrada.de_donde === 'otras' ? entrada.de_donde : 'todos';
  const nombre = String(entrada.expediente ?? '').trim().slice(0, 150);
  let fallos = nombre ? await porNombre(admin, d.usuario, nombre) : [];
  const nombrado = fallos.length > 0;
  if (!nombrado && expresiones.length) {
    const { data, error } = await admin.rpc('buscar_fallos_por_cuestion', {
      p_usuario: d.usuario,
      p_problema_id: d.problemaId,
      expresiones,
      palabras: String(entrada.palabras ?? ''),
      // Sin esto, una expresión común («hacer lugar») trae miles y la base corta la búsqueda a los 8 segundos.
      rama: instituto ? [instituto] : null,
      voces: null,
      por_grupo: 12,
    });
    if (error) throw error;
    const filas = (data as Fallo[]).filter((f) => (donde === 'provincia' ? f.grupo === 'local' : donde === 'otras' ? f.grupo !== 'local' : true));
    fallos = repartirPorCuestion([], [filas], LUGARES[donde]).map((x) => x.fallo);
  }
  // El abogado ya los descartó del caso, o no se ofrecen.
  fallos = fallos.filter((f) => f.url && !AFUERA.test(f.url) && (nombrado || !d.sacados.includes(f.fallo_id)));
  if (!fallos.length) return nombre ? `No hay en la Biblioteca un fallo que coincida con «${nombre}».` : 'No hay fallos en la Biblioteca sobre ese punto.';
  const { data: hojas, error } = await admin.from('fallos_todos_paginas').select('fallo_id, pagina, texto').in('fallo_id', fallos.map((f) => f.fallo_id)).order('pagina').limit(1000);
  if (error) throw error;
  const aviso = nombre && !nombrado ? `No hay un fallo que coincida con «${nombre}». Estos tratan el punto:\n\n` : '';
  return (
    aviso +
    fallos
      .map((f) => {
        const suyas = (hojas as { fallo_id: string; pagina: number; texto: string }[]).filter((h) => h.fallo_id === f.fallo_id);
        const donde = f.pagina ?? suyas.find((h) => expresiones.some((e) => plano(h.texto).includes(plano(e))))?.pagina ?? suyas[0]?.pagina ?? 1;
        const hoja = suyas.find((h) => h.pagina === donde)?.texto ?? f.texto;
        const venia = comoVenia(suyas.slice(0, 2).map((h) => h.texto).join('\n'));
        const final = comoTermino(suyas.slice(-PAGINAS_DEL_FINAL).map((h) => h.texto).join('\n'));
        const lugar = f.grupo === 'otra' || (nombrado && f.jurisdiccion) ? ` Tribunal de ${f.jurisdiccion}: si no es la del caso, orienta y no obliga.` : '';
        return [
          `[${f.fallo_id}] (p. ${donde}) ${f.cita?.trim() || [f.tribunal, f.caratula].join(', ')}.${lugar}`,
          // Solo llega si el abogado lo nombró: la búsqueda por tema no los trae.
          f.sin_efecto && `QUEDÓ SIN EFECTO: ${f.sin_efecto} Avisáselo al abogado. No lo cites ni lo propongas como precedente.`,
          f.resumen && `Resumen del tribunal: ${corto(f.resumen, LARGO_RESUMEN)}`,
          venia && `Qué venía decidido: ${venia}`,
          `Texto de esa página: ${extractoDe(hoja, expresiones, LARGO_EXTRACTO)}`,
          final && `Cómo terminó: ${final}`,
        ]
          .filter(Boolean)
          .join('\n');
      })
      .join('\n\n')
  );
}

/** Hace lo que pidió la IA. Si la Biblioteca falla, la charla sigue y lo dice. */
export async function usarHerramienta(admin: SupabaseClient, d: { usuario: string; problemaId: string; jurisdiccion: string; sacados: string[] }, nombre: string, entrada: unknown): Promise<string> {
  const e = (entrada ?? {}) as Record<string, unknown>;
  try {
    if (nombre === 'leer_articulos') return await leerArticulos(admin, d.jurisdiccion, e);
    if (nombre === 'buscar_fallos') return await buscarFallos(admin, d, e);
    return 'Esa herramienta no existe.';
  } catch (err) {
    console.error(nombre, err instanceof Error ? err.message : JSON.stringify(err));
    return 'No se pudo consultar la Biblioteca en este momento. Decile al abogado que lo pida de nuevo.';
  }
}

// --- Las marcas ---------------------------------------------------------------------

const MARCA = /\s?\[((?=[^\]]*\d)[a-z]+(?:-[a-z0-9]+)+)\]/g;

/** Lo que se leyó en la charla: su marca y, si es un fallo, la página. */
export function loLeido(resultados: string[]): Map<string, number | null> {
  return new Map(resultados.flatMap((r) => [...r.matchAll(/^\[([a-z]+(?:-[a-z0-9]+)+)\](?: \(p\. (\d+)\))?/gm)].map((m): [string, number | null] => [m[1], m[2] ? Number(m[2]) : null])));
}

export type Citable = { cita: string; pagina: number | null };

export const marcasDe = (t: string) => [...new Set([...t.matchAll(MARCA)].map((m) => m[1]))];

/** Cambia cada marca por su cita. Una que no salió de la Biblioteca queda a la vista para completarla. */
export function ponerCitas(t: string, citables: Map<string, Citable>): string {
  return t.replace(MARCA, (_, id: string) => {
    const c = citables.get(id);
    return c ? ` (${c.pagina ? `${c.cita}, p. ${c.pagina}` : c.cita})` : ' [completar: cita que la IA no encontró en la Biblioteca]';
  });
}

export type FalloElegido = { marca: string; lado: 'a_favor' | 'en_contra'; por_que: string; pasaje: string };

type FilaFuente = { clave: string; cita: string; pagina: number | null } & Record<string, unknown>;

/** Las filas para problema_fuentes de lo que se citó o se eligió, por su marca. */
export async function fuentesDe(admin: SupabaseClient, marcas: string[], paginas: Map<string, number | null>, elegidos: FalloElegido[]): Promise<Map<string, FilaFuente>> {
  const salida = new Map<string, FilaFuente>();
  const ccyc = marcas.filter((m) => m.startsWith('ccyc-'));
  const fallos = marcas.filter((m) => paginas.get(m) != null);
  const articulos = marcas.filter((m) => !ccyc.includes(m) && !fallos.includes(m));
  const comun = { enlace_publico: true, regla: null, ccyc_articulo: null, jerarquia: null, pasaje: null, pagina: null };
  const deNorma = { ...comun, clase: 'Normativa', por_que: 'La leyó la IA al hablar del escrito o del análisis.', posicion: 'neutra', fuerza: 'vinculante' };
  const leer = async <T>(q: PromiseLike<{ data: unknown; error: unknown }>) => {
    const { data, error } = await q;
    if (error) throw error;
    return data as T[];
  };
  if (ccyc.length)
    for (const a of await leer<{ articulo: number; epigrafe: string | null; texto: string; fuente_url: string }>(admin.from('ccyc_articulos').select('articulo, epigrafe, texto, fuente_url').in('articulo', ccyc.map((m) => Number(m.slice(5))))))
      salida.set(`ccyc-${a.articulo}`, {
        ...deNorma,
        origen: 'ccyc',
        fuente_tipo: 'ccyc',
        fuente_id: String(a.articulo),
        clave: `ccyc:${a.articulo}`,
        titulo: `CCyC, art. ${a.articulo}${a.epigrafe ? `. ${a.epigrafe}` : ''}`,
        cita: `Código Civil y Comercial de la Nación (Ley 26.994), art. ${a.articulo}`,
        url: a.fuente_url,
        texto: a.texto,
      });
  if (articulos.length)
    for (const a of await leer<{ id: string; norma_id: string; numero: string; epigrafe: string | null; texto_vigente: string | null; url: string | null; biblioteca_normas: { titulo: string; url: string | null } | null }>(
      admin.from('biblioteca_articulos').select('id, norma_id, numero, epigrafe, texto_vigente, url, biblioteca_normas(titulo, url)').in('id', articulos),
    )) {
      const titulo = `${a.biblioteca_normas?.titulo ?? a.norma_id}, art. ${a.numero}${a.epigrafe ? ` — ${a.epigrafe}` : ''}`;
      const url = a.url ?? a.biblioteca_normas?.url ?? null;
      salida.set(a.id, { ...deNorma, origen: 'biblioteca', fuente_tipo: 'articulo', fuente_id: a.id, norma_id: a.norma_id, clave: `articulo:${a.id}`, titulo, cita: titulo, url, enlace_publico: !!url, texto: a.texto_vigente });
    }
  if (fallos.length) {
    const [filas, hojas] = await Promise.all([
      leer<{ id: string; tribunal: string; fecha: string | null; caratula: string; cita: string | null; url: string; con_paginas: boolean | null }>(admin.from('fallos_prueba').select('id, tribunal, fecha, caratula, cita, url, con_paginas').in('id', fallos).is('sin_efecto', null)),
      leer<{ fallo_id: string; pagina: number; texto: string }>(admin.from('fallos_todos_paginas').select('fallo_id, pagina, texto').in('fallo_id', fallos)),
    ]);
    for (const f of filas) {
      const e = elegidos.find((x) => x.marca === f.id);
      const suyas = hojas.filter((h) => h.fallo_id === f.id);
      const pelado = (t: string) => t.replace(/\s+/g, ' ').trim();
      const pasaje = pelado(e?.pasaje ?? '').replace(/^[«"…\s]+|[»"…\s]+$/g, '');
      // El pasaje vale solo si está tal cual en el fallo, y la página es la suya.
      const hoja = (pasaje.length >= 12 && suyas.find((h) => pelado(h.texto).includes(pasaje))) || null;
      const pagina = f.con_paginas === false ? null : (hoja?.pagina ?? paginas.get(f.id) ?? null);
      salida.set(f.id, {
        ...comun,
        clase: 'Fallos',
        origen: 'biblioteca',
        fuente_tipo: 'fallo',
        fuente_id: f.id,
        clave: `fallo:${f.id}`,
        titulo: f.caratula,
        cita: f.cita?.trim() || [f.tribunal, f.caratula, f.fecha].filter(Boolean).join(', '),
        organo: f.tribunal,
        fecha: f.fecha,
        url: pagina ? `${f.url.replace(/#.*$/, '')}#page=${pagina}` : f.url,
        texto: (hoja ?? suyas.find((h) => h.pagina === paginas.get(f.id)))?.texto ?? null,
        pasaje: hoja ? pasaje : null,
        pagina,
        por_que: e?.por_que.trim() || 'Lo encontró la IA al hablar del escrito o del análisis.',
        posicion: e?.lado ?? 'neutra',
        fuerza: 'orientadora',
      });
    }
  }
  return salida;
}
