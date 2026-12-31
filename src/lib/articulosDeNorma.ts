// Cómo se nombra, se cita y se busca un artículo adentro de su norma. Sin acceso a la base.

import type { Articulo } from './biblioteca';
import { coincideCon, entender } from './busquedaBiblioteca';
import { normalizar } from './tesauro';

type Nombrable = Pick<Articulo, 'orden' | 'numero' | 'derogado'>;

/** «Art. 245», «Preámbulo» o, si no lleva número, como figura: «Anexo 1». */
export function nombreDeArticulo(a: Pick<Nombrable, 'orden' | 'numero'>): string {
  if (/^\d/.test(a.numero)) return `Art. ${a.numero}`;
  return a.orden === 0 ? 'Preámbulo' : a.numero;
}

/** Para pegar en un escrito. Si está derogado, lo dice: no se cita como vigente. */
export function citaDeArticulo(a: Nombrable, norma: string): string {
  return `${nombreDeArticulo(a)}, ${norma}${a.derogado ? ' (artículo derogado)' : ''}`;
}

/** Por número («245», «art. 92 bis») o por palabras del título o del texto. */
export function buscarEnNorma<T extends Pick<Articulo, 'numero' | 'epigrafe' | 'texto_vigente'>>(articulos: T[], texto: string): T[] {
  const solo = normalizar(texto);
  if (!solo) return articulos;
  const { palabras, articulo } = entender(texto);
  const numero = palabras.length === 0 && articulo ? articulo : /^\d{1,4}(?: ?(?:bis|ter|quater|quinquies))?$/.test(solo) ? solo : null;
  if (numero) {
    const exactos = articulos.filter((a) => normalizar(a.numero) === numero);
    // «92» trae también el 92 bis, después del 92.
    const parecidos = articulos.filter((a) => normalizar(a.numero).startsWith(`${numero} `));
    if (exactos.length + parecidos.length > 0) return [...exactos, ...parecidos];
  }
  const buscadas = solo.split(/[^a-z0-9]+/).filter(Boolean);
  if (buscadas.length === 0) return [];
  const enTitulo = (a: T) => coincideCon(buscadas, [a.numero, a.epigrafe ?? '']);
  const titulos = articulos.filter(enTitulo);
  const textos = articulos.filter((a) => !enTitulo(a) && coincideCon(buscadas, [a.numero, a.epigrafe ?? '', a.texto_vigente ?? '']));
  return [...titulos, ...textos];
}
