// Prueba de fallos con texto completo: la ven solo las cuentas anotadas en
// fallos_prueba_lectores (lo controla la base, no la app).

import { supabase } from './supabase';

export const LUGARES = ['Nación', 'Córdoba', 'Mendoza', 'Buenos Aires'] as const;
export type Lugar = (typeof LUGARES)[number];

export type FalloEncontrado = {
  id: string;
  caratula: string;
  tribunal: string;
  fecha: string;
  tipo: string;
  /** Mendoza, Buenos Aires y la Nación identifican el fallo por expediente. */
  numero: number | null;
  jurisdiccion: Lugar;
  /** false: la fuente no numera páginas y el texto va dividido en partes. */
  con_paginas: boolean;
  tema: string | null;
  voces_oficiales: string | null;
  /** nombre: coincide la carátula. texto: aparece en el fallo. todos: sin búsqueda. */
  por: 'nombre' | 'texto' | 'todos';
  pagina: number | null;
  extracto: string | null;
  /** Cuántos coinciden, aunque se muestren menos. */
  total: number;
};

export type VozConFallos = { id: number; codigo: string; nombre: string; cantidad: number };

export type FalloPrueba = Omit<FalloEncontrado, 'por' | 'pagina' | 'extracto' | 'total'> & {
  expediente: string | null;
  cita: string;
  url: string;
  enlace_propio: boolean;
  resumen_oficial: string | null;
  /** Lo que resolvió según la fuente, cuando no publica un resumen. */
  resultado_oficial: string | null;
  resultado: string | null;
  paginas: string[];
  voces: { id: number; nombre: string }[];
};

/** Si esta cuenta participa de la prueba. Ante cualquier error, no se muestra. */
export async function veoLaPrueba(): Promise<boolean> {
  const r = await supabase.from('fallos_prueba_lectores').select('user_id').limit(1);
  return !r.error && (r.data ?? []).length > 0;
}

export async function buscarFallosPrueba(texto: string, voz: number | null, lugar: Lugar | null): Promise<FalloEncontrado[]> {
  const r = await supabase.rpc('buscar_fallos_prueba', { q: texto.trim() || null, voz, lugar, limite: 40 });
  if (r.error) throw new Error(r.error.message);
  return (r.data ?? []) as FalloEncontrado[];
}

/** Las voces que tienen fallos en la prueba, en un lugar o en todos, de la más usada a la menos. */
export async function vocesDeLaPrueba(lugar: Lugar | null): Promise<VozConFallos[]> {
  const r = await supabase.rpc('voces_fallos_prueba', { lugar });
  if (r.error) throw new Error(r.error.message);
  return (r.data ?? []) as VozConFallos[];
}

/** «Sentencia 12», o «Sentencia» si la fuente no la numera. */
export const tipoYNumero = (f: { tipo: string; numero: number | null }) => [f.tipo, f.numero].filter((x) => x != null).join(' ');

export async function obtenerFalloPrueba(id: string): Promise<FalloPrueba | null> {
  const [f, p, v] = await Promise.all([
    supabase
      .from('fallos_prueba')
      .select(
        'id, caratula, tribunal, fecha, tipo, numero, jurisdiccion, con_paginas, expediente, cita, url, enlace_propio, tema, resultado, voces_oficiales, resumen_oficial, resultado_oficial',
      )
      .eq('id', id)
      .maybeSingle(),
    supabase.from('fallos_prueba_paginas').select('texto').eq('fallo_id', id).order('pagina'),
    supabase.from('fallos_prueba_voces').select('voces(id, nombre)').eq('fallo_id', id),
  ]);
  const error = f.error ?? p.error ?? v.error;
  if (error) throw new Error(error.message);
  if (!f.data) return null;
  return {
    ...(f.data as unknown as Omit<FalloPrueba, 'paginas' | 'voces'>),
    paginas: (p.data as { texto: string }[]).map((x) => x.texto),
    voces: (v.data as unknown as { voces: { id: number; nombre: string } | null }[]).flatMap((x) => (x.voces ? [x.voces] : [])),
  };
}
