// Doctrina de la Corte por tema. Como los fallos con texto completo, la ven
// solo las cuentas de fallos_prueba_lectores (lo controla la base, no la app).

import { supabase } from './supabase';
import type { TemaDoctrina } from './temasDoctrina';

/** «individual»: votos y disidencias, que no son doctrina de la mayoría. */
export type OrigenDoctrina = 'corte' | 'individual';

export type CitaDoctrina = {
  /** null: la recopilación trae el enlace sin la cita. */
  cita: string | null;
  aclaracion: string | null;
  url: string;
  /** Si el fallo está en la app con texto completo. */
  fallo_id: string | null;
};

export type CriterioDoctrina = {
  id: number;
  tema: string;
  pagina: number;
  /** Con lo buscado entre ⟦ ⟧. */
  texto: string;
  origen: 'corte' | 'voto' | 'disidencia' | 'reseña';
  firmantes: string | null;
  remite_dictamen: boolean;
  tambien_en: string[];
  citas: CitaDoctrina[];
};

export async function temasDeDoctrina(): Promise<TemaDoctrina[]> {
  const r = await supabase.from('doctrina_temas').select('codigo, titulo, pagina, notas').order('orden');
  if (r.error) throw new Error(r.error.message);
  return r.data as TemaDoctrina[];
}

/** Cuántos criterios coinciden en cada tema, sin sumar los de sus subtemas. */
export async function contarDoctrina(texto: string, origen: OrigenDoctrina | null): Promise<Map<string, number>> {
  const r = await supabase.rpc('contar_doctrina', { q: texto || null, p_origen: origen });
  if (r.error) throw new Error(r.error.message);
  return new Map((r.data as { tema: string; cantidad: number }[]).map((x) => [x.tema, x.cantidad]));
}

export async function buscarDoctrina(
  texto: string,
  tema: string | null,
  origen: OrigenDoctrina | null,
  limite: number,
): Promise<CriterioDoctrina[]> {
  const r = await supabase.rpc('buscar_doctrina', { q: texto || null, p_tema: tema, p_origen: origen, limite });
  if (r.error) throw new Error(r.error.message);
  return r.data as CriterioDoctrina[];
}
