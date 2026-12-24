// Revisión de voces sugeridas (solo rol editor). La base solo deja cambiar
// el estado a un editor y exige que lo revisado quede firmado con su usuario
// y la hora (política fuente_voces_revision_editor).

import { llamarServidor } from './datos';
import { supabase } from './supabase';
import type { TipoFuenteVoz } from './voces';

export const TANDA = 20;

export type Sugerencia = {
  id: number;
  fuente_tipo: TipoFuenteVoz;
  fuente_id: string;
  voz_id: number;
  origen: string;
  puntaje: number | null;
  voz: { nombre: string; materia: string | null } | null;
  /** Texto de la fuente para decidir. */
  fuente: { titulo: string; detalle: string | null; texto: string | null } | null;
};

type Fila = Omit<Sugerencia, 'fuente' | 'voz'> & { voces: { nombre: string; materia: string | null } | null };

/** La próxima tanda de sugeridas (las revisadas salen de la cola) y cuántas quedan. */
export async function tandaDeSugerencias(): Promise<{ sugerencias: Sugerencia[]; quedan: number }> {
  const r = await supabase
    .from('fuente_voces')
    .select('id, fuente_tipo, fuente_id, voz_id, origen, puntaje, voces!inner(nombre, materia)', { count: 'exact' })
    .eq('estado', 'sugerida')
    .eq('voces.activa', true)
    .order('puntaje', { ascending: false, nullsFirst: false })
    .order('id')
    .range(0, TANDA - 1);
  if (r.error) throw new Error(r.error.message);
  const filas = r.data as unknown as Fila[];
  const textos = await textosDeFuentes(filas);
  return {
    quedan: r.count ?? filas.length,
    sugerencias: filas.map(({ voces, ...f }) => ({ ...f, voz: voces, fuente: textos.get(`${f.fuente_tipo}:${f.fuente_id}`) ?? null })),
  };
}

type Texto = NonNullable<Sugerencia['fuente']>;

async function textosDeFuentes(filas: Fila[]): Promise<Map<string, Texto>> {
  const ids = (t: TipoFuenteVoz) => [...new Set(filas.filter((f) => f.fuente_tipo === t).map((f) => f.fuente_id))];
  const m = new Map<string, Texto>();
  const [refs, arts, normas, ccyc, sumarios] = await Promise.all([
    ids('referencia').length
      ? supabase.from('biblioteca_referencias').select('id, categoria, titulo, texto').in('id', ids('referencia').map(Number))
      : null,
    ids('articulo').length
      ? supabase.from('biblioteca_articulos').select('id, norma_id, orden, numero, epigrafe, texto_vigente').in('id', ids('articulo'))
      : null,
    supabase.from('biblioteca_normas').select('id, titulo'),
    ids('ccyc').length
      ? supabase.from('ccyc_articulos').select('articulo, epigrafe, texto').in('articulo', ids('ccyc').map(Number))
      : null,
    ids('sumario').length
      ? supabase.from('biblioteca_sumarios').select('id, supuesto, regla').in('id', ids('sumario'))
      : null,
  ]);
  const tituloNorma = new Map(((normas.data ?? []) as { id: string; titulo: string }[]).map((n) => [n.id, n.titulo]));
  for (const r of (refs?.data ?? []) as { id: number; categoria: string; titulo: string; texto: string | null }[]) {
    m.set(`referencia:${r.id}`, { titulo: r.titulo.trim(), detalle: r.categoria, texto: r.texto });
  }
  for (const a of (arts?.data ?? []) as {
    id: string;
    norma_id: string;
    orden: number;
    numero: string;
    epigrafe: string | null;
    texto_vigente: string | null;
  }[]) {
    const nombre = a.orden === 0 ? 'Preámbulo' : `Art. ${a.numero}`;
    m.set(`articulo:${a.id}`, {
      titulo: `${nombre}${a.epigrafe ? ` · ${a.epigrafe}` : ''}`,
      detalle: tituloNorma.get(a.norma_id) ?? null,
      texto: a.texto_vigente,
    });
  }
  for (const id of ids('norma')) {
    const t = tituloNorma.get(id);
    if (t) m.set(`norma:${id}`, { titulo: t, detalle: 'Norma', texto: null });
  }
  for (const c of (ccyc?.data ?? []) as { articulo: number; epigrafe: string | null; texto: string }[]) {
    m.set(`ccyc:${c.articulo}`, {
      titulo: `CCyC, art. ${c.articulo}${c.epigrafe ? ` · ${c.epigrafe}` : ''}`,
      detalle: 'Código Civil y Comercial',
      texto: c.texto,
    });
  }
  for (const s of (sumarios?.data ?? []) as { id: string; supuesto: string; regla: string }[]) {
    m.set(`sumario:${s.id}`, { titulo: s.regla, detalle: 'Sumario', texto: s.supuesto });
  }
  return m;
}

function firma(usuario: string) {
  return { validado_por: usuario, validado_el: new Date().toISOString() };
}

export async function validar(id: number, usuario: string) {
  const r = await supabase.from('fuente_voces').update({ estado: 'validada', ...firma(usuario) }).eq('id', id).select('id');
  if (r.error) throw new Error(r.error.message);
  if (!r.data?.length) throw new Error('No se pudo validar: hace falta el rol editor.');
}

export async function descartar(id: number, usuario: string) {
  const r = await supabase.from('fuente_voces').update({ estado: 'descartada', ...firma(usuario) }).eq('id', id).select('id');
  if (r.error) throw new Error(r.error.message);
  if (!r.data?.length) throw new Error('No se pudo descartar: hace falta el rol editor.');
}

/**
 * Cambia la voz propuesta por otra y la deja validada. Si la fuente ya tenía
 * esa otra voz (sugerida o descartada), se valida esa y se descarta esta.
 */
export async function cambiarVoz(s: Sugerencia, nuevaVozId: number, usuario: string) {
  if (nuevaVozId === s.voz_id) return validar(s.id, usuario);
  const r = await supabase
    .from('fuente_voces')
    .update({ voz_id: nuevaVozId, estado: 'validada', ...firma(usuario) })
    .eq('id', s.id)
    .select('id');
  if (!r.error) {
    if (!r.data?.length) throw new Error('No se pudo cambiar la voz: hace falta el rol editor.');
    return;
  }
  // 23505: esa fuente ya tiene la otra voz.
  if (r.error.code !== '23505') throw new Error(r.error.message);
  const otra = await supabase
    .from('fuente_voces')
    .select('id')
    .eq('fuente_tipo', s.fuente_tipo)
    .eq('fuente_id', s.fuente_id)
    .eq('voz_id', nuevaVozId)
    .single();
  if (otra.error) throw new Error(otra.error.message);
  await validar((otra.data as { id: number }).id, usuario);
  await descartar(s.id, usuario);
}

/** Pide a la IA (en el servidor) hasta 5 voces del tesauro para una fuente; quedan como sugeridas. */
export async function pedirVocesALaIA(fuente_tipo: TipoFuenteVoz, fuente_id: string): Promise<void> {
  await llamarServidor({ fuente_tipo, fuente_id }, 'sugerir-voces');
}
