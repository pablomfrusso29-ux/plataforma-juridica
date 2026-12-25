// Filtro de la lista de fuentes del tablero: por tipo (de dónde sale cada una),
// por posición y por cotejo.
import { agruparPorClase, type GrupoFuentes } from './tablero';
import { CLASES_FUENTE, type ClaseFuente, type FuenteProblema, type PosicionFuente } from './tipos';

/** Los tipos en el orden en que se muestran. Aparecen solo los que tienen alguna fuente. */
export const TIPOS_FUENTE = [
  { id: 'normas-provinciales', titulo: 'Normas provinciales', clase: 'Normativa' },
  { id: 'normas-nacionales', titulo: 'Normas nacionales', clase: 'Normativa' },
  { id: 'normas-municipales', titulo: 'Normas municipales', clase: 'Normativa' },
  { id: 'tratados', titulo: 'Tratados', clase: 'Normativa' },
  { id: 'otras-normas', titulo: 'Otras normas', clase: 'Normativa' },
  { id: 'fallos-csjn', titulo: 'Fallos CSJN', clase: 'Fallos' },
  { id: 'fallos-provinciales', titulo: 'Fallos provinciales', clase: 'Fallos' },
  { id: 'otros-fallos', titulo: 'Otros fallos', clase: 'Fallos' },
  { id: 'dictamenes-ptn', titulo: 'Dictámenes PTN', clase: 'Precedentes' },
  { id: 'otros-dictamenes', titulo: 'Otros dictámenes', clase: 'Precedentes' },
  { id: 'doctrina', titulo: 'Doctrina', clase: 'Doctrina' },
] as const satisfies readonly { id: string; titulo: string; clase: ClaseFuente }[];

export type TipoFuente = (typeof TIPOS_FUENTE)[number]['id'];

export type FiltroFuentes = { tipo: TipoFuente | null; posicion: PosicionFuente | null; sinCotejar: boolean };

export const SIN_FILTRO: FiltroFuentes = { tipo: null, posicion: null, sinCotejar: false };

/**
 * El tipo sale del órgano que dictó la fuente y, si no alcanza, del sitio
 * oficial del enlace. Lo que no se puede ubicar queda en «Otras», sin adivinar.
 */
export function tipoDeFuente(f: Pick<FuenteProblema, 'clase' | 'organo' | 'url' | 'origen'>): TipoFuente {
  const organo = (f.organo ?? '').toLowerCase();
  const sitio = (f.url ?? '').toLowerCase().match(/^https?:\/\/([^/?#]+)/)?.[1] ?? '';
  if (f.clase === 'Doctrina') return 'doctrina';
  if (f.clase === 'Precedentes') {
    return /procuraci[oó]n del tesoro/.test(organo) || /(^|\.)ptn\.gob\.ar$/.test(sitio) ? 'dictamenes-ptn' : 'otros-dictamenes';
  }
  if (f.clase === 'Fallos') {
    if (/corte suprema de justicia de la naci[oó]n|csjn/.test(organo)) return 'fallos-csjn';
    // Los juzgados federales con asiento en la provincia no son de la justicia provincial.
    if (/tierra del fuego/.test(organo) && !/federal/.test(organo)) return 'fallos-provinciales';
    return 'otros-fallos';
  }
  if (/internacional/.test(organo)) return 'tratados';
  // «Nacional / Tierra del Fuego» es una norma nacional que rige en la provincia.
  if (/^nacional/.test(organo) || f.origen === 'ccyc') return 'normas-nacionales';
  if (/municip|concejo deliberante/.test(organo)) return 'normas-municipales';
  if (/tierra del fuego|provincia|fueguin/.test(organo)) return 'normas-provinciales';
  if (/nacional|de la naci[oó]n/.test(organo)) return 'normas-nacionales';
  if (/(^|\.)legistdf\.gob\.ar$|tierradelfuego\.gob\.ar$/.test(sitio)) return 'normas-provinciales';
  if (/(^|\.)infoleg\.gob\.ar$/.test(sitio)) return 'normas-nacionales';
  return 'otras-normas';
}

/** Las fuentes a la vista en el tablero, en el orden de la lista. */
export function fuentesVisibles(fuentes: FuenteProblema[]): FuenteProblema[] {
  const grupos = agruparPorClase(fuentes);
  return CLASES_FUENTE.flatMap((c) => grupos[c].visibles);
}

/** Los tipos que tienen alguna fuente a la vista, con cuántas. */
export function tiposConFuentes(visibles: FuenteProblema[]): { id: TipoFuente; titulo: string; cuenta: number }[] {
  const tipos = visibles.map(tipoDeFuente);
  return TIPOS_FUENTE.map(({ id, titulo }) => ({ id, titulo, cuenta: tipos.filter((t) => t === id).length })).filter((t) => t.cuenta > 0);
}

/** El filtro sin un tipo que ya no está (por ejemplo, si se descartó su última fuente). */
export function filtroVigente(filtro: FiltroFuentes, visibles: FuenteProblema[]): FiltroFuentes {
  return filtro.tipo && !visibles.some((f) => tipoDeFuente(f) === filtro.tipo) ? { ...filtro, tipo: null } : filtro;
}

export function pasaElFiltro(f: FuenteProblema, filtro: FiltroFuentes): boolean {
  return (
    (!filtro.tipo || tipoDeFuente(f) === filtro.tipo) &&
    (!filtro.posicion || f.posicion === filtro.posicion) &&
    (!filtro.sinCotejar || !f.cotejada_el)
  );
}

/** Los grupos con lo que deja pasar el filtro. Las descartadas solo se filtran por tipo, y se ocultan con los otros filtros. */
export function filtrarGrupos(grupos: Record<ClaseFuente, GrupoFuentes>, filtro: FiltroFuentes): Record<ClaseFuente, GrupoFuentes> {
  const salida = {} as Record<ClaseFuente, GrupoFuentes>;
  for (const c of CLASES_FUENTE) {
    salida[c] = {
      visibles: grupos[c].visibles.filter((f) => pasaElFiltro(f, filtro)),
      descartadas: filtro.posicion || filtro.sinCotejar ? [] : grupos[c].descartadas.filter((f) => pasaElFiltro(f, filtro)),
    };
  }
  return salida;
}
