// Lo que trae la cédula electrónica como enlace y lo que el abogado ya subió:
// qué se leyó y qué falta. Sin dependencias de Supabase, para probarlo con node.

import type { ArchivoCompartido } from '../compartido';
import type { ArchivoDeKayen } from '../kayen/enlace';

/** `es`: el enlace al que corresponde, «otro» si no es ninguno, o null si todavía no se sabe. */
export type Sumado = { archivo: ArchivoCompartido; es: string | null };
export const OTRO_ARCHIVO = 'otro';

export type EstadoDelEnlace = ArchivoDeKayen & {
  /** «Resolución 1», «Copia»: el enlace no trae el nombre, va en el orden de la cédula. */
  nombre: string;
  estado: 'falta' | 'listo' | 'leido';
  /** El archivo que se subió, si se sabe cuál es. */
  archivo: string | null;
};

function nombreDe(enlaces: ArchivoDeKayen[], i: number): string {
  const iguales = enlaces.filter((a) => a.clase === enlaces[i].clase);
  const nombre = enlaces[i].clase === 'resolucion' ? 'Resolución' : 'Copia';
  return iguales.length > 1 ? `${nombre} ${iguales.indexOf(enlaces[i]) + 1}` : nombre;
}

/** Se subieron tantos como enlaces: están todos, aunque no se sepa cuál es cuál. */
const estanTodos = (enlaces: ArchivoDeKayen[], sumados: Sumado[]) => enlaces.length > 0 && sumados.filter((s) => s.es !== OTRO_ARCHIVO).length >= enlaces.length;

/** `leidos`: las direcciones de los archivos que entraron en la última lectura. */
export function estadoDeLosEnlaces(enlaces: ArchivoDeKayen[], sumados: Sumado[], leidos: string[]): EstadoDelEnlace[] {
  const todos = estanTodos(enlaces, sumados);
  const sueltosLeidos = sumados.filter((s) => s.es === null).every((s) => leidos.includes(s.archivo.uri));
  return enlaces.map((e, i) => {
    const suyo = sumados.find((s) => s.es === e.url);
    const estado = suyo ? (leidos.includes(suyo.archivo.uri) ? 'leido' : 'listo') : todos ? (sueltosLeidos ? 'leido' : 'listo') : 'falta';
    return { ...e, nombre: nombreDe(enlaces, i), estado, archivo: suyo?.archivo.name ?? null };
  });
}

/** Los que hay que preguntar: no se adivina cuál es, porque de eso depende saber qué falta. */
export const sinIdentificar = (enlaces: ArchivoDeKayen[], sumados: Sumado[]): Sumado[] =>
  enlaces.length === 0 || estanTodos(enlaces, sumados) ? [] : sumados.filter((s) => s.es === null);

/** Las resoluciones que no se leyeron: pueden fijar plazos. */
export const resolucionesSinLeer = (estados: EstadoDelEnlace[]): string[] => estados.flatMap((e) => (e.clase === 'resolucion' && e.estado !== 'leido' ? [e.nombre] : []));

/** Cada lectura gasta del cupo: se espera a tener todas las resoluciones, y si no, la pide el abogado. */
export function convieneLeer(enlaces: ArchivoDeKayen[], sumados: Sumado[], leidos: string[]): boolean {
  if (!sumados.some((s) => !leidos.includes(s.archivo.uri))) return false;
  return !estadoDeLosEnlaces(enlaces, sumados, leidos).some((e) => e.clase === 'resolucion' && e.estado === 'falta');
}

/** Suma archivos sin repetir. Con `es`, el que había para ese enlace se reemplaza. */
export function sumarArchivos(enlaces: ArchivoDeKayen[], sumados: Sumado[], nuevos: ArchivoCompartido[], es: string | null): Sumado[] {
  const lista = es ? sumados.filter((s) => s.es !== es) : [...sumados];
  for (const archivo of nuevos) {
    const repetido = lista.findIndex((s) => s.archivo.name === archivo.name && s.archivo.size === archivo.size);
    if (repetido >= 0) {
      if (es) lista[repetido] = { ...lista[repetido], es };
      continue;
    }
    lista.push({ archivo, es: es ?? porElNombre(enlaces, lista, archivo.name) });
  }
  return lista;
}

/** Si el archivo bajado conserva el código del enlace, ya se sabe cuál es. */
function porElNombre(enlaces: ArchivoDeKayen[], sumados: Sumado[], nombre: string): string | null {
  const suyos = enlaces.filter((e) => {
    const codigo = e.url.split(/[?#]/)[0].split('/').filter(Boolean).pop() ?? '';
    return codigo.length >= 6 && nombre.includes(codigo) && !sumados.some((s) => s.es === e.url);
  });
  return suyos.length === 1 ? suyos[0].url : null;
}

/** «Resolución 1 y Resolución 2» → «las resoluciones 1 y 2». */
export function nombrarResoluciones(nombres: string[]): string {
  if (nombres.length === 1) return `la ${nombres[0].toLowerCase()}`;
  const numeros = nombres.map((n) => n.replace(/\D+/g, ''));
  return `las resoluciones ${numeros.slice(0, -1).join(', ')} y ${numeros[numeros.length - 1]}`;
}
