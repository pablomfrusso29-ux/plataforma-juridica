// La hoja «Qué decirle a tu cliente»: los caminos, qué se necesita para cada uno y
// qué no hace falta. La IA propone sobre el análisis ya hecho; acá se controla. Una
// norma solo entra si es una de las fuentes que se le pasaron, con su texto; si no,
// queda sin norma y la app lo dice.
import { normasNombradas } from './normas-nombradas.ts';

export type Marca = 'conviene' | 'a_la_par' | 'no_conviene';
/** La fuente y el pedazo de su texto que se muestra al tocarla. */
export type NormaDeLaHoja = { cita: string; pasaje: string };
/** A qué paso u opción del análisis corresponde un camino. */
export type AccionDelAnalisis = { paso: string; opcion: string | null; escrito: string | null };

export type Requisito = {
  titulo: string;
  para_que: string;
  norma: NormaDeLaHoja | null;
  /** Cómo está escrito en los papeles del caso, para tildarlo una sola vez. Null si no es uno de esos. */
  papel: string | null;
  /** Cómo se le pide al cliente; vacío si lo consigue o lo hace el abogado. */
  al_cliente: string;
};
export type Renglon = { titulo: string; detalle: string; norma: NormaDeLaHoja | null; /** Vacío si es solo para el abogado. */ al_cliente: string };
export type CaminoDeLaHoja = {
  titulo: string;
  marca: Marca;
  logra: string;
  pasos: string[];
  accion: AccionDelAnalisis | null;
  /** Qué se puede hacer, en palabras del cliente. */
  al_cliente: string;
  /** Lugares en `requisitos`. */
  imprescindible: number[];
  ayuda: number[];
  no_hace_falta: Renglon[];
  avisos: Renglon[];
};
export type HojaCliente = { requisitos: Requisito[]; caminos: CaminoDeLaHoja[]; /** Solo para el abogado. */ por_confirmar: Omit<Renglon, 'al_cliente'>[] };

export type FuenteParaLaHoja = { cita: string; texto: string; /** El pasaje que ya eligió el análisis. */ pasaje?: string | null };

type Cruda = { fuente: string; pasaje: string };
/** Lo que devuelve la IA. */
export type SalidaDeLaHoja = {
  requisitos: ({ ref: string; papel: string; titulo: string; para_que: string; al_cliente: string } & Cruda)[];
  caminos: {
    titulo: string;
    marca: Marca;
    accion: string;
    logra: string;
    pasos: string[];
    imprescindible: string[];
    ayuda: string[];
    no_hace_falta: ({ titulo: string; detalle: string; al_cliente: string } & Cruda)[];
    avisos: ({ titulo: string; detalle: string; al_cliente: string } & Cruda)[];
    al_cliente: string;
  }[];
  por_confirmar: ({ titulo: string; detalle: string } & Cruda)[];
};

export const MAX_CAMINOS = 3;
const LARGO_PASAJE = 700;

const una = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();
const llano = (t: string) => una(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[«»"“”'’]/g, '');
const numero = (ref: string, letra: string) => Number(new RegExp(`^\\[?${letra}(\\d+)\\]?$`, 'i').exec(ref.trim())?.[1] ?? 0) - 1;

/** Los pasos y las opciones del análisis, en el orden en que se le numeran a la IA (A1, A2…). */
export function accionesDelAnalisis(estrategia: unknown): AccionDelAnalisis[] {
  type Paso = { paso?: string; escrito?: string | null; opciones?: { titulo?: string; escrito?: string | null }[] };
  return (Array.isArray(estrategia) ? estrategia : []).flatMap((x: string | Paso): AccionDelAnalisis[] => {
    if (typeof x === 'string') return [{ paso: x, opcion: null, escrito: null }];
    if (!x?.paso) return [];
    const opciones = (x.opciones ?? []).filter((o) => o.titulo);
    return opciones.length ? opciones.map((o) => ({ paso: x.paso!, opcion: o.titulo!, escrito: o.escrito ?? null })) : [{ paso: x.paso, opcion: null, escrito: x.escrito ?? null }];
  });
}

/** Con qué análisis se armó: si cambia, la hoja quedó vieja. Lo que elige el abogado no la cambia. */
export function huellaDelAnalisis(p: { estrategia?: unknown; riesgos?: unknown; hechos?: string | null }): string {
  // Ordenado: la base y la app pueden devolver las claves en distinto orden.
  const enOrden = (x: unknown): unknown =>
    Array.isArray(x) ? x.map(enOrden) : x && typeof x === 'object' ? Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, enOrden(v)]) : (x ?? null);
  const t = JSON.stringify(enOrden([p.estrategia, p.riesgos, p.hechos]));
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return `${t.length}-${h.toString(36)}`;
}

const oraciones = (t: string) => t.split(/(?<=[.!?])\s+(?=[\p{Lu}¿¡«])/u);

/** Saca las oraciones que nombran un artículo o una ley que no está en el material. */
export function sinNormasAjenas(t: string, permitidas: Set<string>): string {
  return oraciones(una(t)).filter((o) => normasNombradas(o).every((n) => permitidas.has(n))).join(' ');
}

/** Lo que lee el cliente: sin normas, sin plata y sin cifras que no estén en el material. */
export function paraElCliente(t: string, cifras: Set<string>): string {
  return oraciones(una(t))
    .filter((o) => !/\$/.test(o) && !normasNombradas(o).length && (sinPuntos(o).match(/\d+/g) ?? []).every((n) => cifras.has(n)))
    .join(' ');
}
const sinPuntos = (t: string) => t.replace(/(\d)\.(?=\d{3}\b)/g, '$1');

/** Todas las fuentes que se usan, con lo que dice su texto; null si la IA inventó la referencia. */
function normaDe(x: Cruda, fuentes: FuenteParaLaHoja[]): NormaDeLaHoja | null {
  const f = fuentes[numero(x.fuente, 'F')];
  if (!f) return null;
  const pedido = una(x.pasaje).replace(/^«|»$/g, '');
  const texto = una(f.texto);
  // El pasaje tiene que estar en el texto, tal cual. Si no está, va el que eligió el análisis o el comienzo.
  const bueno = pedido.length >= 20 && llano(texto).includes(llano(pedido)) ? pedido : una(f.pasaje) || texto;
  return bueno ? { cita: una(f.cita), pasaje: bueno.length > LARGO_PASAJE ? `${bueno.slice(0, LARGO_PASAJE).replace(/\s\S*$/, '')}…` : bueno } : null;
}

export function ordenarHoja(
  salida: SalidaDeLaHoja,
  m: {
    fuentes: FuenteParaLaHoja[];
    acciones: AccionDelAnalisis[];
    /** Los papeles por pedir, con su texto exacto. */
    papeles: string[];
    /** Los que consigue el abogado: no se le piden al cliente. */
    losConsigueElAbogado: (papel: string) => boolean;
    /** Todo lo que leyó la IA: de acá salen las normas y las cifras que puede nombrar. */
    material: string;
  },
): HojaCliente {
  const permitidas = new Set(normasNombradas(m.material));
  const cifras = new Set(sinPuntos(m.material.replace(/\[[A-Z]\d+\]/g, '')).match(/\d+/g) ?? []);
  const limpio = (t: string) => sinNormasAjenas(t, permitidas);
  const cliente = (t: string) => paraElCliente(t, cifras);

  const lugar = new Map<string, number>();
  const requisitos: Requisito[] = [];
  const usados = new Set<string>();
  for (const r of salida.requisitos) {
    const titulo = limpio(r.titulo);
    const papel = m.papeles[numero(r.papel, 'P')] ?? null;
    if (!titulo || (papel && usados.has(papel))) continue;
    if (papel) usados.add(papel);
    lugar.set(r.ref.trim().toUpperCase(), requisitos.length);
    requisitos.push({ titulo, para_que: limpio(r.para_que), norma: normaDe(r, m.fuentes), papel, al_cliente: papel && m.losConsigueElAbogado(papel) ? '' : cliente(r.al_cliente) });
  }
  // Ningún papel de la lista del caso se pierde: el que la IA no ubicó va en «ayuda», sin decir de más.
  const sueltos = m.papeles.filter((x) => !usados.has(x)).map((papel) => {
    requisitos.push({ titulo: papel, para_que: '', norma: null, papel, al_cliente: m.losConsigueElAbogado(papel) ? '' : papel });
    return requisitos.length - 1;
  });

  const renglon = (x: { titulo: string; detalle: string; al_cliente: string } & Cruda): Renglon[] => {
    const titulo = limpio(x.titulo);
    return titulo ? [{ titulo, detalle: limpio(x.detalle), norma: normaDe(x, m.fuentes), al_cliente: cliente(x.al_cliente) }] : [];
  };
  const caminos = salida.caminos.slice(0, MAX_CAMINOS).flatMap((c): CaminoDeLaHoja[] => {
    const titulo = limpio(c.titulo);
    if (!titulo) return [];
    const lugares = (refs: string[]) => [...new Set(refs.flatMap((r) => lugar.get(r.trim().toUpperCase()) ?? []))];
    const imprescindible = lugares(c.imprescindible);
    return [{
      titulo,
      marca: c.marca,
      logra: limpio(c.logra),
      pasos: c.pasos.map(limpio).filter(Boolean),
      accion: m.acciones[numero(c.accion, 'A')] ?? null,
      al_cliente: cliente(c.al_cliente),
      imprescindible,
      ayuda: lugares(c.ayuda).filter((i) => !imprescindible.includes(i)),
      no_hace_falta: c.no_hace_falta.flatMap(renglon),
      avisos: c.avisos.flatMap(renglon),
    }];
  });
  // El que conviene, primero; y uno solo.
  const orden: Record<Marca, number> = { conviene: 0, a_la_par: 1, no_conviene: 2 };
  caminos.sort((a, b) => orden[a.marca] - orden[b.marca]);
  caminos.forEach((c, i) => {
    if (i > 0 && c.marca === 'conviene') c.marca = 'a_la_par';
  });
  const puestos = new Set(caminos.flatMap((c) => [...c.imprescindible, ...c.ayuda]));
  const sinLugar = [...requisitos.keys()].filter((i) => !sueltos.includes(i) && requisitos[i].papel && !puestos.has(i));
  if (caminos[0]) caminos[0].ayuda.push(...sinLugar, ...sueltos);

  return {
    requisitos,
    caminos,
    por_confirmar: salida.por_confirmar.slice(0, 3).flatMap((x) => renglon({ ...x, al_cliente: '' }).map(({ titulo, detalle, norma }) => ({ titulo, detalle, norma }))),
  };
}
