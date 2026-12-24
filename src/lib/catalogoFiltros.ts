// Estado, nombre y búsqueda del catálogo de normas. Sin acceso a la base, para poder probarlo.

import { normalizar } from './tesauro';

export type NormaCatalogo = {
  saij_id: string;
  numero: number | null;
  tipo: string;
  territorial: boolean;
  titulo: string;
  estado: string;
  sancion: string | null;
  url: string;
  /** Norma de la Biblioteca con el texto, si está cargado. */
  norma_id: string | null;
};

export type EstadoNorma = 'vigente' | 'sin_eficacia' | 'derogada';

export const NOMBRE_ESTADO: Record<EstadoNorma, string> = {
  vigente: 'Vigentes',
  sin_eficacia: 'Individuales o modificatorias',
  derogada: 'Derogadas o vetadas',
};

export function estadoDe(n: Pick<NormaCatalogo, 'estado'>): EstadoNorma {
  const e = n.estado.toLowerCase();
  if (e.startsWith('vigente')) return 'vigente';
  if (e.startsWith('derogada') || e.startsWith('vetada')) return 'derogada';
  return 'sin_eficacia';
}

export function nombreDe(n: Pick<NormaCatalogo, 'numero' | 'tipo' | 'territorial'>): string {
  if (n.numero === null) return n.tipo;
  return `Ley ${n.territorial ? 'territorial' : 'provincial'} N.º ${n.numero}`;
}

/** Con un número, las leyes de ese número; con palabras, las que las tienen todas. */
export function filtrarCatalogo(lista: NormaCatalogo[], busqueda: string, estado: EstadoNorma | null): NormaCatalogo[] {
  const q = normalizar(busqueda.trim());
  const numero = q.match(/^(?:ley\s*)?(?:n\S*\s*)?(\d{1,2}\.\d{3}|\d{1,4})$/)?.[1]?.replace('.', '');
  const palabras = q.split(/\s+/).filter(Boolean);
  return lista.filter((n) => {
    if (estado && estadoDe(n) !== estado) return false;
    if (numero) return n.numero === Number(numero);
    const texto = normalizar(`${nombreDe(n)} ${n.titulo}`);
    return palabras.every((p) => texto.includes(p));
  });
}
