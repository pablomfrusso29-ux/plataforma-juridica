// Leyes principales de otras provincias. Están en la Biblioteca con su texto
// (scripts/normas-provincias-desde-argentina.py); el ámbito dice de cuál son.
// Sin acceso a la base, para poder probarlo.

import { NOMBRE_JURISDICCION, type Jurisdiccion } from './portales/portales';
import { normalizar } from './tesauro';

export type Provincia = Extract<Jurisdiccion, 'mendoza' | 'pba' | 'caba' | 'cordoba'>;

export const PROVINCIAS: Provincia[] = ['mendoza', 'pba', 'caba', 'cordoba'];

export type LeyProvincial = { id: string; titulo: string; ambito: string | null; sancion: string | null };

export const ambitoDe = (p: Provincia) => NOMBRE_JURISDICCION[p];

/** Con un número, las leyes de ese número; con palabras, las que las tienen todas. */
export function filtrarLeyes<T extends LeyProvincial>(lista: T[], busqueda: string, provincia: Provincia | null): T[] {
  const q = normalizar(busqueda.trim());
  const numero = q.match(/^(?:(?:decreto\W*)?ley\s*)?(?:n\S*\s*)?(\d{1,2}\.\d{3}|\d{1,5})(?:\/\d{2,4})?$/)?.[1]?.replace('.', '');
  const palabras = q.split(/\s+/).filter(Boolean);
  return lista.filter((n) => {
    if (provincia && n.ambito !== ambitoDe(provincia)) return false;
    if (numero) return n.titulo.match(/N\.º (\d+)/)?.[1] === numero;
    const texto = normalizar(n.titulo);
    return palabras.every((p) => texto.includes(p));
  });
}
