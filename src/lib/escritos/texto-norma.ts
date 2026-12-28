// El texto de una norma citada en un escrito, tal como está en la Biblioteca.
import { supabase } from '../supabase';
import type { NormaCitada } from './demanda-alimentos';

export async function textoDeNorma(n: NormaCitada): Promise<string | null> {
  if (n.ccyc) {
    const { data, error } = await supabase.from('ccyc_articulos').select('texto').eq('articulo', n.ccyc).maybeSingle();
    if (error) throw new Error(error.message);
    return data?.texto ?? null;
  }
  if (!n.ley) return null;
  const { data, error } = await supabase
    .from('biblioteca_articulos')
    .select('texto_vigente, texto_original')
    .eq('id', n.ley.articulo)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.texto_vigente ?? data?.texto_original ?? null;
}
