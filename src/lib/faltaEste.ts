// «Falta este», sin acceso a la base: qué se puede sumar, qué datos faltan y a
// qué reclamo pertenece cada cosa. Pruebas en faltaEste.test.ts.

import type { LecturaDeFuente } from '../../supabase/functions/_shared/fuente-propia';

import { coincideCon, entender, TITULO_CCYC } from './busquedaBiblioteca';
import { formatoCorto, leerFecha } from './fechas';
import type { FuenteProblema } from './tipos';

export type ClaseFaltante = 'Fallos' | 'Normativa';
export type PosicionFaltante = 'a_favor' | 'en_contra';

/** Algo que el análisis no trajo (tabla analisis_faltantes). */
export type Faltante = {
  id: string;
  problema_id: string;
  reclamo: string | null;
  clase: ClaseFaltante;
  posicion: PosicionFaltante;
  estado: 'pendiente' | 'sumado';
  problema_fuente_id: string | null;
  titulo: string;
  organismo: string | null;
  fecha: string | null;
  identificador: string | null;
  nota: string | null;
};

/** Una fuente para sumar, encontrada en la Biblioteca o en «Mis fuentes». */
export type Hallada = {
  via: 'biblioteca' | 'propia';
  fuente_tipo: string;
  fuente_id: string;
  titulo: string;
  /** Tribunal y fecha, o de dónde es la norma. */
  detalle: string;
  extracto: string | null;
  pagina: number | null;
};

export const claveDeHallada = (h: Pick<Hallada, 'fuente_tipo' | 'fuente_id'>) => `${h.fuente_tipo}:${h.fuente_id}`;

/** Si ya es una fuente de este análisis. */
export function yaEsta(h: Pick<Hallada, 'fuente_tipo' | 'fuente_id'>, fuentes: FuenteProblema[]): FuenteProblema | null {
  return fuentes.find((f) => f.clave === claveDeHallada(h)) ?? null;
}

export type DatosDeCita = { titulo: string; organismo: string; fecha: string; identificador: string; regla: string };
export const SIN_DATOS: DatosDeCita = { titulo: '', organismo: '', fecha: '', identificador: '', regla: '' };

/** Lo que leyó la IA, para el formulario. Lo que el abogado ya había puesto no se pisa. */
export function conLectura(d: DatosDeCita, l: LecturaDeFuente): DatosDeCita {
  return {
    titulo: d.titulo.trim() || l.titulo,
    organismo: d.organismo.trim() || l.organismo,
    fecha: d.fecha.trim() || formatoCorto(l.fecha || null),
    identificador: d.identificador.trim() || l.identificador,
    regla: d.regla.trim() || l.regla,
  };
}

/** Qué falta para poder citarlo con su PDF, o null si está todo. */
export function faltaParaCitar(clase: ClaseFaltante, d: DatosDeCita): string | null {
  const falta: string[] = [];
  if (!d.titulo.trim()) falta.push(clase === 'Fallos' ? 'la carátula' : 'el nombre de la norma');
  if (clase === 'Fallos' && !d.organismo.trim()) falta.push('el tribunal');
  if (clase === 'Fallos' && !d.fecha.trim()) falta.push('la fecha');
  if (clase === 'Normativa' && !d.identificador.trim()) falta.push('el artículo');
  if (falta.length) return `Falta ${falta.length > 1 ? `${falta.slice(0, -1).join(', ')} y ${falta.at(-1)}` : falta[0]}.`;
  return fechaMal(d.fecha);
}

export const fechaMal = (fecha: string): string | null => (fecha.trim() && !leerFecha(fecha) ? 'La fecha no es válida. Usá dd/mm/aaaa.' : null);

/**
 * Los de un reclamo. Los que se anotaron para uno que ya no está (al analizar de
 * nuevo puede cambiar de nombre) van en el grupo general, para no perderlos.
 */
export function faltantesDe(lista: Faltante[], reclamo: string | null, reclamos: string[]): Faltante[] {
  return lista.filter((f) => (f.reclamo && reclamos.includes(f.reclamo) ? f.reclamo === reclamo : reclamo === null));
}

// --- Normas: ley y artículo -----------------------------------------------------

export type NormaElegible = { id: string; titulo: string; ambito: string | null };
export const CCYC: NormaElegible = { id: 'ccyc', titulo: TITULO_CCYC, ambito: 'Nacional' };

/** Las leyes que coinciden con lo escrito, primero las de título más corto: el código antes que la ley que lo modifica. */
export function normasQueCoinciden(texto: string, normas: NormaElegible[], maximo = 12): { normas: NormaElegible[]; articulo: string | null } {
  const { palabras, articulo } = entender(texto);
  if (!palabras.length) return { normas: [], articulo };
  const hay = [CCYC, ...normas].filter((n) => coincideCon(palabras, [n.titulo, n.ambito ?? '']));
  return { normas: hay.sort((a, b) => a.titulo.length - b.titulo.length).slice(0, maximo), articulo };
}

/** «Art. 14 BIS°» → «14 bis» */
export const numeroDeArticulo = (t: string) =>
  t.toLowerCase().replace(/^\s*art(?:[íi]culo)?s?\b\.?/, '').replace(/[º°]/g, '').replace(/\s+/g, ' ').trim();

/** Un número de expediente, para buscarlo aparte: la búsqueda por palabras no lo mira. */
export function expedienteEn(texto: string): string | null {
  return texto.match(/\d[\d.]*(?:[/-]\d+)+|\d{4,}/)?.[0] ?? null;
}
