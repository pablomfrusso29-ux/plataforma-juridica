// Fallos con texto completo, de todas las jurisdicciones (tablas fallos_prueba*).
// Los ven las cuentas anotadas en fallos_prueba_lectores, que hoy son todas: lo
// controla la base, no la app.

import { ordenarFallos, type FalloDelBloque } from './escritos/fallos-del-bloque';
import { supabase } from './supabase';

export const LUGARES = ['Tierra del Fuego', 'Nación', 'Buenos Aires', 'Ciudad de Buenos Aires', 'Mendoza', 'Córdoba', 'Santa Fe'] as const;
export type Lugar = (typeof LUGARES)[number];

export type FalloEncontrado = {
  id: string;
  caratula: string;
  tribunal: string;
  fecha: string;
  tipo: string;
  /** Solo Córdoba numera las sentencias: las demás las identifican por expediente. */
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

export type Fallo = Omit<FalloEncontrado, 'por' | 'pagina' | 'extracto' | 'total'> & {
  expediente: string | null;
  cita: string;
  url: string;
  enlace_propio: boolean;
  resumen_oficial: string | null;
  /** Lo que resolvió según la fuente, cuando no publica un resumen. */
  resultado_oficial: string | null;
  resultado: string | null;
  /** ocr: el texto se leyó de un PDF escaneado y puede tener errores. */
  texto_calidad: 'digital' | 'ocr';
  /** Qué lo dejó sin efecto («Anulado por…»): se puede leer, pero no citar como vigente. */
  sin_efecto: string | null;
  /** El fallo que lo dejó sin efecto, si está en la Biblioteca. */
  sin_efecto_por: string | null;
  paginas: string[];
  voces: { id: number; nombre: string }[];
};

/** Si esta cuenta puede leer los fallos. Ante cualquier error, no se muestra. */
export async function veoLosFallos(): Promise<boolean> {
  const r = await supabase.from('fallos_prueba_lectores').select('user_id').limit(1);
  return !r.error && (r.data ?? []).length > 0;
}

export async function buscarFallos(texto: string, voz: number | null, lugar: Lugar | null): Promise<FalloEncontrado[]> {
  const r = await supabase.rpc('buscar_fallos_prueba', { q: texto.trim() || null, voz, lugar, limite: 40 });
  if (r.error) throw new Error(r.error.message);
  return (r.data ?? []) as FalloEncontrado[];
}

/** Las voces que tienen fallos, en un lugar o en todos, de la más usada a la menos. */
export async function vocesDeFallos(lugar: Lugar | null): Promise<VozConFallos[]> {
  const r = await supabase.rpc('voces_fallos_prueba', { lugar });
  if (r.error) throw new Error(r.error.message);
  return (r.data ?? []) as VozConFallos[];
}

/** «Sentencia 12», o «Sentencia» si la fuente no la numera. */
export const tipoYNumero = (f: { tipo: string; numero: number | null }) => [f.tipo, f.numero].filter((x) => x != null).join(' ');

export async function obtenerFallo(id: string): Promise<Fallo | null> {
  const [f, p, v] = await Promise.all([
    supabase
      .from('fallos_prueba')
      .select(
        'id, caratula, tribunal, fecha, tipo, numero, jurisdiccion, con_paginas, expediente, cita, url, enlace_propio, tema, resultado, voces_oficiales, resumen_oficial, resultado_oficial, texto_calidad, sin_efecto, sin_efecto_por',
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
    ...(f.data as unknown as Omit<Fallo, 'paginas' | 'voces'>),
    paginas: (p.data as { texto: string }[]).map((x) => x.texto),
    voces: (v.data as unknown as { voces: { id: number; nombre: string } | null }[]).flatMap((x) => (x.voces ? [x.voces] : [])),
  };
}

/** Los que tienen alguna de esas voces, para citarlos en un bloque de un escrito. Sin los que quedaron sin efecto. */
export async function fallosDelBloque(b: { voces: string[]; antes?: RegExp }): Promise<FalloDelBloque[]> {
  const r = await supabase
    .from('fallos_prueba_voces')
    .select('voces!inner(nombre), fallos_prueba!inner(id, cita, jurisdiccion, fecha, tema, voces_oficiales, resumen_oficial)')
    .in('voces.nombre', b.voces)
    .is('fallos_prueba.sin_efecto', null);
  if (r.error) throw new Error(r.error.message);
  const porId = new Map<string, FalloDelBloque>();
  for (const x of r.data as unknown as { voces: { nombre: string }; fallos_prueba: Omit<FalloDelBloque, 'voces'> }[]) {
    const ya = porId.get(x.fallos_prueba.id);
    if (ya) ya.voces.push(x.voces.nombre);
    else porId.set(x.fallos_prueba.id, { ...x.fallos_prueba, voces: [x.voces.nombre] });
  }
  return ordenarFallos([...porId.values()], b);
}
