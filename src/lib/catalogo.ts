// Catálogo de normas de Tierra del Fuego (tabla normas_catalogo): el índice
// oficial de SAIJ con el estado de cada una. El texto está en la Biblioteca
// solo para las vigentes; las demás abren la página oficial.

import type { NormaCatalogo } from './catalogoFiltros';
import { supabase } from './supabase';

/** El catálogo entero, por páginas de 1000 filas: las más nuevas primero. */
export async function listarCatalogo(): Promise<NormaCatalogo[]> {
  const filas: NormaCatalogo[] = [];
  const pagina = 1000;
  for (let desde = 0; ; desde += pagina) {
    const r = await supabase
      .from('normas_catalogo')
      .select('saij_id, numero, tipo, territorial, titulo, estado, sancion, url, norma_id')
      .order('sancion', { ascending: false, nullsFirst: false })
      .order('saij_id')
      .range(desde, desde + pagina - 1);
    if (r.error) throw new Error(r.error.message);
    const lote = r.data as NormaCatalogo[];
    filas.push(...lote);
    if (lote.length < pagina) return filas;
  }
}
