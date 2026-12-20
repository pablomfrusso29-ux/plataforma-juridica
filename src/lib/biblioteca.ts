// Biblioteca normativa compartida: normas, sus artículos y las referencias
// (fallos, resoluciones plenarias, dictámenes, doctrina y normativa
// relacionada). Es de solo lectura para la app; los sumarios los redacta un
// editor y solo se muestran los validados.

import { formatoCorto } from './fechas';
import { supabase } from './supabase';
import type { TipoFuente } from './tipos';

export type TipoBiblioteca = 'norma' | 'fallo' | 'plenaria' | 'dictamen' | 'doctrina';

export const NOMBRE_TIPO_BIBLIOTECA: Record<TipoBiblioteca, string> = {
  norma: 'Norma',
  fallo: 'Fallo',
  plenaria: 'Resolución plenaria',
  dictamen: 'Dictamen',
  doctrina: 'Doctrina',
};

/** Tipo de la biblioteca personal (tabla fuentes) que corresponde a cada tipo. */
const TIPO_FUENTE: Record<TipoBiblioteca, TipoFuente> = {
  norma: 'norma',
  fallo: 'fallo',
  plenaria: 'otro',
  dictamen: 'dictamen',
  doctrina: 'doctrina',
};

/** Ubica cada categoría de la carga en uno de los cinco tipos de la app. */
export function tipoDeCategoria(categoria: string): TipoBiblioteca {
  const c = categoria.toLowerCase();
  if (c.startsWith('jurisprudencia')) return 'fallo';
  if (c.includes('plenari')) return 'plenaria';
  if (c.startsWith('doctrina')) return 'doctrina';
  if (
    c.startsWith('dictamen') ||
    c.startsWith('dictámenes') ||
    c.startsWith('fiscalía') ||
    c.startsWith('procuración') ||
    c.startsWith('oficina nacional de contrataciones')
  ) {
    return 'dictamen';
  }
  return 'norma';
}

export type ItemBiblioteca = {
  /** «n-<id>» para normas y «r-<id>» para referencias. */
  id: string;
  tipo: TipoBiblioteca;
  titulo: string;
  categoria: string;
  fecha: string | null;
  voces: string[];
  url: string | null;
};

export type Sumario = {
  id: string;
  orden: number;
  supuesto: string;
  regla: string;
  fundamento: string | null;
  voces: string[];
};

export type Articulo = {
  id: string;
  orden: number;
  numero: string;
  epigrafe: string | null;
  ubicacion: string | null;
  texto_vigente: string | null;
  derogado: boolean;
};

export type Ficha = ItemBiblioteca & {
  /** Tribunal u organismo, y composición cuando se conoce. */
  organo: string | null;
  /** Expediente, número de dictamen o de ley. */
  identificacion: string | null;
  texto: string | null;
  consultadaEl: string | null;
  sumarios: Sumario[];
  /** Solo en las normas. */
  articulos: Articulo[];
  /** Norma de la que cuelga la referencia. */
  norma: { id: string; titulo: string } | null;
};

type FilaReferencia = {
  id: number;
  norma_id: string | null;
  categoria: string;
  titulo: string;
  texto?: string | null;
  url: string | null;
  voces: string[];
  fecha: string | null;
  consultada_el?: string | null;
};

type FilaNorma = {
  id: string;
  tipo: string;
  titulo: string;
  ambito: string | null;
  sancion: string | null;
  promulgacion: string | null;
  publicacion: string | null;
  url: string | null;
};

/**
 * Enlace público utilizable. Algunas filas guardan una lista en formato JSON;
 * se toma el primer enlace http(s).
 */
export function enlacePublico(url: string | null): string | null {
  if (!url) return null;
  const t = url.trim();
  if (t.startsWith('[')) {
    try {
      const lista = JSON.parse(t) as unknown;
      if (Array.isArray(lista)) {
        const primero = lista.find((x) => typeof x === 'string' && /^https?:\/\//i.test(x));
        return (primero as string | undefined) ?? null;
      }
    } catch {
      return null;
    }
  }
  return /^https?:\/\//i.test(t) ? t : null;
}

/** Nombre del sitio, para el pie «Fuente: …». */
export function sitioDe(url: string | null): string | null {
  const u = enlacePublico(url);
  if (!u) return null;
  try {
    return new URL(u).hostname.replace(/^www\d?\./, '');
  } catch {
    return null;
  }
}

/** Saca voces vacías o de una o dos letras (restos de la carga). */
function vocesLimpias(voces: string[] | null): string[] {
  return (voces ?? []).map((v) => v.trim()).filter((v) => v.length >= 3);
}

/** Fecha "dd/mm/aaaa" de las normas → ISO. */
function isoDeTexto(t: string | null): string | null {
  const m = t?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

const COLUMNAS_LISTA = 'id, norma_id, categoria, titulo, url, voces, fecha';

/** Referencias que la app puede mostrar: con fuente pública y resumen revisado. */
function referenciasVisibles(columnas: string) {
  return supabase
    .from('biblioteca_referencias')
    .select(columnas)
    .eq('enlace_interno', false)
    .eq('requiere_revision', false);
}

function itemDeReferencia(r: FilaReferencia): ItemBiblioteca {
  return {
    id: `r-${r.id}`,
    tipo: tipoDeCategoria(r.categoria),
    titulo: r.titulo.trim(),
    categoria: r.categoria,
    fecha: r.fecha,
    voces: vocesLimpias(r.voces),
    url: enlacePublico(r.url),
  };
}

function itemDeNorma(n: FilaNorma): ItemBiblioteca {
  return {
    id: `n-${n.id}`,
    tipo: 'norma',
    titulo: n.titulo,
    categoria: n.tipo,
    fecha: isoDeTexto(n.sancion),
    voces: [],
    url: enlacePublico(n.url),
  };
}

/** Todo lo que se puede listar: normas primero, después las referencias. */
export async function listarBiblioteca(): Promise<ItemBiblioteca[]> {
  const normas = await supabase.from('biblioteca_normas').select('*').order('orden');
  if (normas.error) throw new Error(normas.error.message);

  // El servidor devuelve hasta 1000 filas por pedido: se pide por páginas.
  const referencias: FilaReferencia[] = [];
  const pagina = 1000;
  for (let desde = 0; ; desde += pagina) {
    const r = await referenciasVisibles(COLUMNAS_LISTA)
      .order('fecha', { ascending: false, nullsFirst: false })
      .order('id')
      .range(desde, desde + pagina - 1);
    if (r.error) throw new Error(r.error.message);
    const filas = r.data as unknown as FilaReferencia[];
    referencias.push(...filas);
    if (filas.length < pagina) break;
  }
  return [...(normas.data as FilaNorma[]).map(itemDeNorma), ...referencias.map(itemDeReferencia)];
}

/** Tribunal u organismo, deducido de la categoría y del título. */
function organoDe(r: FilaReferencia): string | null {
  const t = r.titulo.trim();
  if (/^STJ\b/i.test(t)) return 'Superior Tribunal de Justicia de Tierra del Fuego';
  if (/^CSJN\b/i.test(t)) return 'Corte Suprema de Justicia de la Nación';
  const c = r.categoria.toLowerCase();
  if (c.includes('ptn') || c.includes('procuración del tesoro')) return 'Procuración del Tesoro de la Nación';
  if (c.startsWith('fiscalía') || c.includes('fiscalía de estado')) return 'Fiscalía de Estado de Tierra del Fuego';
  if (c.startsWith('oficina nacional de contrataciones')) return 'Oficina Nacional de Contrataciones';
  return r.categoria;
}

/** Expediente o número que figura en el título. */
function identificacionDe(r: FilaReferencia): string | null {
  const t = r.titulo;
  const expte = t.match(/EXPTE\.?\s*N[°ºo]?\.?\s*([\w./-]+(?:\s+[A-Z]{2,4})?)/i);
  if (expte) return `Expte. ${expte[1]}`;
  const dict = t.match(/Dictámenes\s+\d+:\d+/i);
  if (dict) return dict[0];
  return null;
}

/** Título sin el prefijo del tribunal ni el expediente (ya van en sus líneas). */
function tituloLimpio(r: FilaReferencia): string {
  return r.titulo
    .replace(/^(STJ|CSJN)\s+/i, '')
    .replace(/\.?\s*EXPTE\.?\s*N[°ºo]?\.?\s*[\w./-]+(?:\s+[A-Z]{2,4})?\s*$/i, '')
    .replace(/^Dictámenes\s+\d+:\d+\s+—\s+/i, '')
    .replace(/^"(.*)"$/, '$1')
    .trim();
}

export async function obtenerFicha(id: string): Promise<Ficha | null> {
  if (id.startsWith('n-')) return fichaDeNorma(id.slice(2));
  if (id.startsWith('r-')) return fichaDeReferencia(Number(id.slice(2)));
  return null;
}

async function fichaDeReferencia(refId: number): Promise<Ficha | null> {
  if (!Number.isFinite(refId)) return null;
  const r = await referenciasVisibles('*').eq('id', refId).maybeSingle();
  if (r.error) throw new Error(r.error.message);
  const fila = r.data as unknown as FilaReferencia | null;
  if (!fila) return null;

  const [sumarios, norma] = await Promise.all([
    sumariosValidados(refId),
    fila.norma_id
      ? supabase.from('biblioteca_normas').select('id, titulo').eq('id', fila.norma_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const base = itemDeReferencia(fila);
  return {
    ...base,
    titulo: tituloLimpio(fila) || base.titulo,
    organo: organoDe(fila),
    identificacion: identificacionDe(fila),
    texto: fila.texto?.trim() || null,
    consultadaEl: fila.consultada_el ?? null,
    sumarios,
    articulos: [],
    norma: (norma.data as { id: string; titulo: string } | null) ?? null,
  };
}

/**
 * Sumarios validados de una referencia. Si la tabla todavía no existe en la
 * base (falta aplicar la migración), la ficha sigue andando sin sumarios.
 */
async function sumariosValidados(refId: number): Promise<Sumario[]> {
  const s = await supabase
    .from('biblioteca_sumarios')
    .select('id, orden, supuesto, regla, fundamento, voces')
    .eq('referencia_id', refId)
    .eq('estado', 'validado')
    .order('orden');
  if (s.error) return [];
  return (s.data as Sumario[]).map((x) => ({ ...x, voces: vocesLimpias(x.voces) }));
}

async function fichaDeNorma(normaId: string): Promise<Ficha | null> {
  const n = await supabase.from('biblioteca_normas').select('*').eq('id', normaId).maybeSingle();
  if (n.error) throw new Error(n.error.message);
  const fila = n.data as FilaNorma | null;
  if (!fila) return null;
  const a = await supabase
    .from('biblioteca_articulos')
    .select('id, orden, numero, epigrafe, ubicacion, texto_vigente, derogado')
    .eq('norma_id', normaId)
    .order('orden')
    .range(0, 999);
  if (a.error) throw new Error(a.error.message);
  const fechas = [
    fila.sancion && `Sanción ${fila.sancion}`,
    fila.promulgacion && `promulgación ${fila.promulgacion}`,
    fila.publicacion && `publicación ${fila.publicacion}`,
  ].filter(Boolean);
  return {
    ...itemDeNorma(fila),
    organo: fila.ambito,
    identificacion: fechas.length ? fechas.join(' · ') : null,
    texto: null,
    consultadaEl: null,
    sumarios: [],
    articulos: a.data as Articulo[],
    norma: null,
  };
}

/** Cita formal para pegar en un escrito. */
export function citaFormal(f: Ficha): string {
  const partes = [f.organo && f.organo !== f.categoria ? f.organo : null, `«${f.titulo}»`, f.identificacion];
  if (f.tipo === 'norma') return [f.titulo, f.identificacion].filter(Boolean).join(', ') + '.';
  if (f.fecha) partes.push(`${f.tipo === 'fallo' ? 'sentencia del' : 'del'} ${formatoCorto(f.fecha)}`);
  const cita = partes.filter(Boolean).join(', ');
  const u = enlacePublico(f.url);
  return u ? `${cita}. Disponible en: ${u}` : `${cita}.`;
}

/**
 * Agrega la fuente a un caso. La biblioteca personal (tabla fuentes) guarda
 * una copia con su enlace; si ya estaba, se reusa. Devuelve false si ya
 * estaba vinculada a ese caso.
 */
export async function agregarAlCaso(f: Ficha, casoId: string, nota: string | null): Promise<boolean> {
  const url = enlacePublico(f.url);
  if (!url) throw new Error('Esta fuente no tiene enlace público, así que no se puede agregar al caso.');

  const ya = await supabase.from('fuentes').select('id').eq('url', url).limit(1);
  if (ya.error) throw new Error(ya.error.message);
  let fuenteId = (ya.data as { id: string }[])[0]?.id;
  if (!fuenteId) {
    const nueva = await supabase
      .from('fuentes')
      .insert({
        tipo: TIPO_FUENTE[f.tipo],
        titulo: citaFormal(f).replace(/\. Disponible en: .*$/, ''),
        organismo: f.organo,
        fecha: f.fecha,
        identificador: f.identificacion,
        url,
        sumario: f.sumarios[0]?.regla ?? null,
        voces: f.voces,
      })
      .select('id')
      .single();
    if (nueva.error) throw new Error(nueva.error.message);
    fuenteId = (nueva.data as { id: string }).id;
  }

  const v = await supabase.from('caso_fuentes').insert({ caso_id: casoId, fuente_id: fuenteId, nota });
  if (v.error) {
    // 23505: ya estaba vinculada a ese caso.
    if (v.error.code === '23505') return false;
    throw new Error(v.error.message);
  }
  return true;
}
