// Orden de la Biblioteca: cada norma va en un solo grupo (constituciones,
// códigos, leyes…) y, adentro, en una sola jurisdicción: la Nación o una
// provincia. Los fallos se dividen igual, por el tribunal.
// Sin acceso a la base, para poder probarlo.

import { normalizar } from './tesauro';

export type Grupo = 'constituciones' | 'codigos' | 'leyes' | 'decretos' | 'resoluciones' | 'otras';
export type Lugar = 'nacion' | 'tdf' | 'mendoza' | 'cordoba' | 'pba' | 'caba' | 'internacional';

export type NormaListada = { id: string; tipo: string; titulo: string; ambito: string | null; sancion: string | null };

export const NOMBRE_GRUPO: Record<Grupo, string> = {
  constituciones: 'Constituciones',
  codigos: 'Códigos',
  leyes: 'Leyes',
  decretos: 'Decretos',
  resoluciones: 'Resoluciones y disposiciones',
  otras: 'Convenios y convenciones',
};

export const NOMBRE_LUGAR: Record<Lugar, string> = {
  nacion: 'Nacionales',
  tdf: 'Tierra del Fuego',
  mendoza: 'Mendoza',
  cordoba: 'Córdoba',
  pba: 'Provincia de Buenos Aires',
  caba: 'Ciudad de Buenos Aires',
  internacional: 'Internacionales',
};

/** Para los botones, que tienen que entrar en el celular. */
export const NOMBRE_CORTO: Record<Lugar, string> = { ...NOMBRE_LUGAR, pba: 'Buenos Aires', caba: 'CABA' };

export const PROVINCIAS: Lugar[] = ['tdf', 'mendoza', 'cordoba', 'pba', 'caba'];

/** Lo que se ofrece en cada grupo, en el orden de la pantalla. */
export const LUGARES: Record<Grupo, Lugar[]> = {
  constituciones: ['nacion', ...PROVINCIAS],
  codigos: ['nacion', ...PROVINCIAS],
  leyes: ['nacion', ...PROVINCIAS],
  decretos: ['nacion', 'tdf'],
  resoluciones: ['nacion', 'tdf'],
  otras: ['tdf', 'internacional'],
};

/** Hay una sola por jurisdicción: se abre directo. */
export const CONSTITUCION: Partial<Record<Lugar, string>> = {
  nacion: 'cn',
  tdf: 'cp-tdf',
  mendoza: 'cp-mza',
  cordoba: 'cp-cba',
  pba: 'cp-pba',
  caba: 'cp-caba',
};

/** Los códigos procesales de la Nación: no rigen en los tribunales provinciales. */
export const AMBITO_TRIBUNALES_NACIONALES = 'Justicia nacional y federal';

export function lugarDe(ambito: string | null): Lugar | null {
  if (!ambito) return null;
  // «Nacional / Tierra del Fuego» es una ley de la Nación que la provincia aplica.
  if (ambito.startsWith('Nacional') || ambito === AMBITO_TRIBUNALES_NACIONALES) return 'nacion';
  if (ambito === 'Internacional') return 'internacional';
  return PROVINCIAS.find((l) => NOMBRE_LUGAR[l] === ambito) ?? null;
}

/** De qué justicia es un fallo, por el tribunal con que empieza su título. */
export function lugarDeFallo(titulo: string): Lugar | null {
  const tribunal = normalizar(titulo.split(/["«“]/)[0]);
  if (/^csjn\b|\bcorte suprema de justicia de la nacion\b|\bcamara (?:nacional|federal)\b/.test(tribunal)) return 'nacion';
  if (/\btdf\b|tierra del fuego/.test(tribunal)) return 'tdf';
  if (/\bcaba\b|ciudad (?:autonoma )?de buenos aires/.test(tribunal)) return 'caba';
  if (/\bscba\b|provincia de buenos aires|mar del plata/.test(tribunal)) return 'pba';
  if (/mendoza/.test(tribunal)) return 'mendoza';
  if (/cordoba/.test(tribunal)) return 'cordoba';
  return null;
}

/**
 * Si algo se muestra con una jurisdicción elegida: lo propio y lo de la Nación,
 * que rige en todos lados. Lo que no dice de dónde es se muestra siempre.
 */
export function valeEn(lugar: Lugar | null, elegida: Lugar | null): boolean {
  return !elegida || !lugar || lugar === elegida || lugar === 'nacion' || lugar === 'internacional';
}

/**
 * El código es la norma que lo dicta, no la que lo modifica: «Código Fiscal.
 * Modificación de la ley 1075» es una ley.
 */
export function grupoDe(n: Pick<NormaListada, 'tipo' | 'titulo'>): Grupo {
  if (n.tipo.startsWith('Constitución')) return 'constituciones';
  const nombre = normalizar(n.titulo.replace(/^(?:decreto-)?ley\b[^—]*—\s*/i, ''));
  if (/^(?:aprobacion del )?codigo\b/.test(nombre) && !/\b(?:modificacion|suspension)\b/.test(nombre)) return 'codigos';
  if (n.tipo.startsWith('Código')) return 'codigos';
  if (n.tipo === 'Ley' || n.tipo === 'Decreto-Ley') return 'leyes';
  if (n.tipo === 'Decreto') return 'decretos';
  return /^(?:Resolución|Disposición|Comunicación)/.test(n.tipo) ? 'resoluciones' : 'otras';
}

export function normasDe<T extends NormaListada>(lista: T[], grupo: Grupo, lugar: Lugar): T[] {
  return lista.filter((n) => lugarDe(n.ambito) === lugar && grupoDe(n) === grupo);
}
