// Lo que las funciones leen de la base sobre un caso. Va aparte de la lógica,
// que no depende de nada y se prueba sola.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { conveniosNombrados, elegirArticulos, type ArticuloParaElegir } from './convenios.ts';
import type { Vencimiento } from './vencimientos.ts';

/** Cuántos artículos entran del convenio y cuántos de los acuerdos que lo completan. */
const DEL_CONVENIO = 16;
const DE_ACUERDOS = 5;

/**
 * Los ids de los artículos que hacen al caso, del convenio que nombra y de los
 * acuerdos que lo completan (llevan «(convenio 260/75)» en el título).
 */
export async function articulosDeConvenios(admin: SupabaseClient, caso: string): Promise<string[]> {
  const nombrados = conveniosNombrados(caso);
  if (nombrados.length === 0) return [];
  const consultas = await Promise.all([
    admin.from('biblioteca_normas').select('id').in('id', nombrados.map((c) => c.id)),
    ...nombrados.map((c) => admin.from('biblioteca_normas').select('id').ilike('titulo', `%(convenio ${c.numero})%`).limit(20)),
  ]);
  for (const { error } of consultas) if (error) console.error('convenios', error.message);
  const ids = [...new Set(consultas.flatMap(({ data }) => ((data ?? []) as { id: string }[]).map((n) => n.id)))];
  if (ids.length === 0) return [];
  const { data, error } = await admin.from('biblioteca_articulos').select('id, norma_id, epigrafe, texto_vigente').in('norma_id', ids).eq('derogado', false).order('id').limit(1000);
  if (error) console.error('convenios', error.message);
  const articulos = (data ?? []) as (ArticuloParaElegir & { norma_id: string })[];
  const esConvenio = (a: { norma_id: string }) => a.norma_id.startsWith('cct-');
  return [
    ...elegirArticulos(articulos.filter(esConvenio), caso, DEL_CONVENIO),
    ...elegirArticulos(articulos.filter((a) => !esConvenio(a)), caso, DE_ACUERDOS),
  ].map((a) => a.id);
}

/** Los pendientes del caso, del más próximo al más lejano. */
export async function vencimientosDelCaso(admin: SupabaseClient, casoId: string | null | undefined): Promise<Vencimiento[]> {
  if (!casoId) return [];
  const { data, error } = await admin.from('vencimientos').select('titulo, fecha, norma, origen, plazo_dias').eq('caso_id', casoId).eq('cumplido', false).order('fecha').limit(10);
  if (error) console.error('vencimientos', error.message);
  return (data ?? []) as Vencimiento[];
}
