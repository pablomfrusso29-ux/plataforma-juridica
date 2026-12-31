// Biblioteca normativa compartida: normas, sus artículos y las referencias
// (fallos, resoluciones plenarias, dictámenes, doctrina y normativa
// relacionada). Es de solo lectura para la app; los sumarios los redacta un
// editor y solo se muestran los validados.

import { formatoCorto } from './fechas';
import { lugarDe, lugarDeFallo, type Lugar } from './gruposNormas';
import { supabase } from './supabase';
import type { PosicionFuente, TipoFuente } from './tipos';
import { claveDeCaso, cuantosCasos, TIPOS_DE_NORMA, type FilaDeUso } from './usosBiblioteca';
import { vocesDeFuente, vocesDeFuentes, type VozDeFuente } from './voces';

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
  /** De fuente_voces: las validadas, o las sugeridas si no hay ninguna validada. */
  voces: VozDeFuente[];
  url: string | null;
  /** La Nación o la provincia de la norma o del tribunal, si se sabe. */
  lugar: Lugar | null;
  /** Dónde rige, como figura en la carga. Solo en las normas. */
  ambito: string | null;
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
  /** Archivo de la sentencia en el depósito «fallos», si hay copia propia. */
  copia: string | null;
  sumarios: Sumario[];
  /** Solo en las normas: de dónde sale el texto y qué controlar antes de citarla. */
  nota: string | null;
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
  fecha: string | null;
  consultada_el?: string | null;
  copia_ruta?: string | null;
};

type FilaNorma = {
  id: string;
  tipo: string;
  titulo: string;
  ambito: string | null;
  sancion: string | null;
  promulgacion: string | null;
  publicacion: string | null;
  nota: string | null;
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

const COLUMNAS_LISTA = 'id, norma_id, categoria, titulo, url, fecha';

/** Referencias que la app puede mostrar: con fuente pública y resumen revisado. */
function referenciasVisibles(columnas: string) {
  return supabase
    .from('biblioteca_referencias')
    .select(columnas)
    .eq('enlace_interno', false)
    .eq('requiere_revision', false);
}

function itemDeReferencia(r: FilaReferencia, voces: VozDeFuente[]): ItemBiblioteca {
  return {
    id: `r-${r.id}`,
    tipo: tipoDeCategoria(r.categoria),
    titulo: r.titulo.trim(),
    categoria: r.categoria,
    fecha: r.fecha,
    voces,
    url: enlacePublico(r.url),
    lugar: tipoDeCategoria(r.categoria) === 'fallo' ? lugarDeFallo(r.titulo) : null,
    ambito: null,
  };
}

function itemDeNorma(n: FilaNorma, voces: VozDeFuente[]): ItemBiblioteca {
  return {
    id: `n-${n.id}`,
    tipo: 'norma',
    titulo: n.titulo,
    categoria: n.tipo,
    fecha: isoDeTexto(n.sancion),
    voces,
    url: enlacePublico(n.url),
    lugar: lugarDe(n.ambito),
    ambito: n.ambito,
  };
}

const COLUMNAS_NORMA = 'id, tipo, titulo, ambito, sancion, promulgacion, publicacion, nota, url';

/** Todas las normas, por páginas: el servidor devuelve hasta 1000 filas por pedido. */
export async function todasLasNormas<T>(columnas: string): Promise<T[]> {
  const filas: T[] = [];
  const pagina = 1000;
  for (let desde = 0; ; desde += pagina) {
    const r = await supabase
      .from('biblioteca_normas')
      .select(columnas)
      .order('orden')
      .order('id')
      .range(desde, desde + pagina - 1);
    if (r.error) throw new Error(r.error.message);
    const lote = r.data as unknown as T[];
    filas.push(...lote);
    if (lote.length < pagina) return filas;
  }
}

export type ArticuloHallado = { id: string; numero: string; epigrafe: string | null; norma_id: string };

/** El artículo de ese número en cada una de esas normas, si existe. */
export async function buscarArticulo(numero: string, normaIds: string[]): Promise<ArticuloHallado[]> {
  if (normaIds.length === 0) return [];
  const r = await supabase
    .from('biblioteca_articulos')
    .select('id, numero, epigrafe, norma_id')
    .in('norma_id', normaIds)
    .ilike('numero', numero);
  if (r.error) throw new Error(r.error.message);
  return r.data as ArticuloHallado[];
}

/** La última lista cargada, para que una ficha no la vuelva a pedir entera. */
let enMemoria: ItemBiblioteca[] | null = null;

export async function bibliotecaEnMemoria(): Promise<ItemBiblioteca[]> {
  return enMemoria ?? listarBiblioteca();
}

/** Todo lo que se puede listar: normas primero, después las referencias. */
export async function listarBiblioteca(): Promise<ItemBiblioteca[]> {
  const normas = await todasLasNormas<FilaNorma>(COLUMNAS_NORMA);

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
  const [vocesNormas, vocesReferencias] = await Promise.all([vocesDeFuentes('norma'), vocesDeFuentes('referencia')]);
  enMemoria = [
    ...normas.map((n) => itemDeNorma(n, vocesNormas.get(n.id) ?? [])),
    ...referencias.map((r) => itemDeReferencia(r, vocesReferencias.get(String(r.id)) ?? [])),
  ];
  return enMemoria;
}

/** Tribunal u organismo, deducido de la categoría y del título. */
function organoDe(r: FilaReferencia): string | null {
  const t = r.titulo.trim();
  if (/^STJ\b/i.test(t)) return 'Superior Tribunal de Justicia de Tierra del Fuego';
  if (/^CSJN\b/i.test(t)) return 'Corte Suprema de Justicia de la Nación';
  if (/^CPCA MAR DEL PLATA\b/i.test(t)) return 'Cámara de Apelación en lo Contencioso Administrativo de Mar del Plata';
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
    .replace(/^(STJ|CSJN|CPCA MAR DEL PLATA)\s+/i, '')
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

  const [sumarios, voces, norma] = await Promise.all([
    sumariosValidados(refId),
    vocesDeFuente('referencia', String(refId)),
    fila.norma_id
      ? supabase.from('biblioteca_normas').select('id, titulo').eq('id', fila.norma_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const base = itemDeReferencia(fila, voces);
  return {
    ...base,
    titulo: tituloLimpio(fila) || base.titulo,
    organo: organoDe(fila),
    identificacion: identificacionDe(fila),
    texto: fila.texto?.trim() || null,
    consultadaEl: fila.consultada_el ?? null,
    copia: fila.copia_ruta ?? null,
    sumarios,
    nota: null,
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

/** Todo el articulado de una norma. */
export async function articulosDeNorma(normaId: string): Promise<Articulo[]> {
  // El servidor devuelve hasta 1000 filas por pedido, y el Código Aduanero tiene más.
  const articulos: Articulo[] = [];
  for (let desde = 0; ; desde += 1000) {
    const a = await supabase
      .from('biblioteca_articulos')
      .select('id, orden, numero, epigrafe, ubicacion, texto_vigente, derogado')
      .eq('norma_id', normaId)
      .order('orden')
      .range(desde, desde + 999);
    if (a.error) throw new Error(a.error.message);
    articulos.push(...(a.data as Articulo[]));
    if (a.data.length < 1000) return articulos;
  }
}

async function fichaDeNorma(normaId: string): Promise<Ficha | null> {
  const fila = await filaDeNorma(normaId);
  if (!fila) return null;
  const [articulos, voces] = await Promise.all([articulosDeNorma(normaId), vocesDeFuente('norma', normaId)]);
  return armarFichaDeNorma(fila, voces, articulos);
}

async function filaDeNorma(normaId: string): Promise<FilaNorma | null> {
  const n = await supabase.from('biblioteca_normas').select(COLUMNAS_NORMA).eq('id', normaId).maybeSingle();
  if (n.error) throw new Error(n.error.message);
  return n.data as FilaNorma | null;
}

function armarFichaDeNorma(fila: FilaNorma, voces: VozDeFuente[], articulos: Articulo[]): Ficha {
  const fechas = [
    fila.sancion && `Sanción ${fila.sancion}`,
    fila.promulgacion && `promulgación ${fila.promulgacion}`,
    fila.publicacion && `publicación ${fila.publicacion}`,
  ].filter(Boolean);
  return {
    ...itemDeNorma(fila, voces),
    organo: fila.ambito,
    identificacion: fechas.length ? fechas.join(' · ') : null,
    texto: null,
    consultadaEl: null,
    copia: null,
    sumarios: [],
    nota: fila.nota,
    articulos,
    norma: null,
  };
}

/** Lo que muestra la ficha lateral: sin todo el articulado, para que abra rápido. */
export type Resumen = {
  /** En una norma, con los primeros artículos. */
  ficha: Ficha;
  cantidadArticulos: number;
  /** De qué texto salió y cuándo se consultó. */
  vigenteSegun: string | null;
};

/** Artículos que trae la ficha antes de pedir el resto. */
export const PRIMEROS_ARTICULOS = 5;

export async function obtenerResumen(id: string): Promise<Resumen | null> {
  if (!id.startsWith('n-')) {
    const ficha = await obtenerFicha(id);
    return ficha ? { ficha, cantidadArticulos: 0, vigenteSegun: null } : null;
  }
  const normaId = id.slice(2);
  const [fila, voces, a] = await Promise.all([
    filaDeNorma(normaId),
    vocesDeFuente('norma', normaId),
    supabase
      .from('biblioteca_articulos')
      .select('id, orden, numero, epigrafe, ubicacion, texto_vigente, derogado, vigente_segun', { count: 'exact' })
      .eq('norma_id', normaId)
      .gt('orden', 0)
      .order('orden')
      .limit(PRIMEROS_ARTICULOS),
  ]);
  if (a.error) throw new Error(a.error.message);
  if (!fila) return null;
  const primeros = a.data as (Articulo & { vigente_segun: string | null })[];
  return {
    ficha: armarFichaDeNorma(fila, voces, primeros),
    cantidadArticulos: a.count ?? primeros.length,
    vigenteSegun: primeros[0]?.vigente_segun ?? null,
  };
}

/** Un problema del abogado que usa la fuente. */
export type ProblemaConFuente = {
  id: string;
  titulo: string;
  posicion: PosicionFuente;
  consultaId: string;
  clienteId: string;
  cliente: string | null;
};

/** Un caso al que el abogado le agregó la fuente a mano. */
export type CasoConFuente = { id: string; titulo: string; nota: string | null; clienteId: string; cliente: string | null };

export type UsoDeFuente = {
  problemas: ProblemaConFuente[];
  /** Los casos vinculados a mano que no están ya en `problemas`. */
  casos: CasoConFuente[];
  /** En cuántos casos distintos se usa, con la misma cuenta que la lista. */
  cuantos: number;
  /** La copia en «Mis fuentes», si está guardada. */
  mia: { id: string; verificada: boolean; verificada_el?: string | null } | null;
};

type FilaUso = {
  posicion: PosicionFuente;
  problemas: {
    id: string;
    titulo: string;
    caso_id: string | null;
    consulta_id: string;
    consultas: { cliente_id: string; clientes: { nombre: string } | null } | null;
  } | null;
};

type FilaMia = NonNullable<UsoDeFuente['mia']> & {
  caso_fuentes: { nota: string | null; casos: { id: string; titulo: string; cliente_id: string; clientes: { nombre: string } | null } | null }[];
};

/** Las fuentes de la Biblioteca que están en el análisis de algún problema, para contar los casos de cada una. */
export async function usosEnProblemas(): Promise<FilaDeUso[]> {
  const filas: FilaDeUso[] = [];
  for (let desde = 0; ; desde += 1000) {
    const r = await supabase
      .from('problema_fuentes')
      .select('norma_id, fuente_tipo, fuente_id, problemas!inner(id, caso_id)')
      .eq('origen', 'biblioteca')
      .or('decision.is.null,decision.neq.descartada')
      .neq('problemas.estado', 'descartado')
      .order('id')
      .range(desde, desde + 999);
    if (r.error) throw new Error(r.error.message);
    filas.push(...(r.data as unknown as FilaDeUso[]));
    if (r.data.length < 1000) return filas;
  }
}

/** Dónde usa el abogado una fuente de la Biblioteca y si la tiene guardada. */
export async function usoDeFuente(id: string, url: string | null): Promise<UsoDeFuente> {
  const deProblemas = supabase
    .from('problema_fuentes')
    .select('posicion, problemas!inner(id, titulo, caso_id, consulta_id, consultas(cliente_id, clientes(nombre)))')
    .eq('origen', 'biblioteca')
    .or('decision.is.null,decision.neq.descartada')
    .neq('problemas.estado', 'descartado')
    .order('orden');
  const [p, m] = await Promise.all([
    id.startsWith('n-')
      ? deProblemas.eq('norma_id', id.slice(2)).in('fuente_tipo', TIPOS_DE_NORMA)
      : deProblemas.eq('fuente_tipo', 'referencia').eq('fuente_id', id.slice(2)),
    url
      ? supabase.from('fuentes').select('*, caso_fuentes(nota, casos(id, titulo, cliente_id, clientes(nombre)))').eq('url', url).limit(1)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const error = p.error ?? m.error;
  if (error) throw new Error(error.message);
  const problemas = new Map<string, ProblemaConFuente>();
  const delAnalisis = new Set<string>();
  for (const f of p.data as unknown as FilaUso[]) {
    const x = f.problemas;
    // Varios artículos de la misma norma en un problema cuentan una sola vez.
    if (!x?.consultas || problemas.has(x.id)) continue;
    delAnalisis.add(claveDeCaso(x));
    problemas.set(x.id, {
      id: x.id,
      titulo: x.titulo,
      posicion: f.posicion,
      consultaId: x.consulta_id,
      clienteId: x.consultas.cliente_id,
      cliente: x.consultas.clientes?.nombre ?? null,
    });
  }
  const mia = (m.data as unknown as FilaMia[])[0] ?? null;
  const vinculados = (mia?.caso_fuentes ?? []).flatMap(({ nota, casos: c }) =>
    c ? [{ id: c.id, titulo: c.titulo, nota, clienteId: c.cliente_id, cliente: c.clientes?.nombre ?? null }] : [],
  );
  return {
    problemas: [...problemas.values()],
    casos: vinculados.filter((c) => !delAnalisis.has(c.id)),
    cuantos: cuantosCasos(delAnalisis, vinculados.map((c) => c.id)),
    mia,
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
 * Guarda la fuente en la biblioteca personal (tabla fuentes), con su enlace.
 * Si ya estaba, la reusa. Devuelve su id.
 */
export async function guardarEnMisFuentes(f: Ficha): Promise<string> {
  const url = enlacePublico(f.url);
  if (!url) throw new Error('Esta fuente no tiene enlace público, así que no se puede guardar.');

  const ya = await supabase.from('fuentes').select('id').eq('url', url).limit(1);
  if (ya.error) throw new Error(ya.error.message);
  const guardada = (ya.data as { id: string }[])[0]?.id;
  if (guardada) return guardada;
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
      voces: f.voces.filter((v) => !v.sugerida).map((v) => v.nombre),
    })
    .select('id')
    .single();
  if (nueva.error) throw new Error(nueva.error.message);
  return (nueva.data as { id: string }).id;
}

/** Agrega la fuente a un caso. Devuelve false si ya estaba vinculada a ese caso. */
export async function agregarAlCaso(f: Ficha, casoId: string, nota: string | null): Promise<boolean> {
  const fuenteId = await guardarEnMisFuentes(f);
  const v = await supabase.from('caso_fuentes').insert({ caso_id: casoId, fuente_id: fuenteId, nota });
  if (v.error) {
    // 23505: ya estaba vinculada a ese caso.
    if (v.error.code === '23505') return false;
    throw new Error(v.error.message);
  }
  return true;
}

// ── Fuentes de una voz ─────────────────────────────────────────────────────

export type Clase = 'normativa' | 'precedentes' | 'fallos' | 'doctrina';

export const NOMBRE_CLASE: Record<Clase, string> = {
  normativa: 'Normativa',
  precedentes: 'Precedentes',
  fallos: 'Fallos',
  doctrina: 'Doctrina',
};

/** Normativa = normas y artículos; Precedentes = plenarias y dictámenes; Fallos = jurisprudencia. */
export const ORDEN_CLASE: Clase[] = ['normativa', 'precedentes', 'fallos', 'doctrina'];

export function claseDeTipo(t: TipoBiblioteca): Clase {
  if (t === 'fallo') return 'fallos';
  if (t === 'plenaria' || t === 'dictamen') return 'precedentes';
  if (t === 'doctrina') return 'doctrina';
  return 'normativa';
}

export type FuenteDeVoz = {
  /** Clave única en la lista. */
  clave: string;
  clase: Clase;
  tipo: TipoBiblioteca;
  titulo: string;
  organo: string | null;
  fecha: string | null;
  /** Regla del primer sumario validado. */
  regla: string | null;
  /** Las otras voces de la fuente (sin la voz de la pantalla). */
  otrasVoces: VozDeFuente[];
  /** Esta voz está sugerida y sin revisar para esa fuente. */
  sugerida: boolean;
  /** Ficha a la que lleva la tarjeta. */
  destino: { pathname: '/biblioteca/[id]'; params: { id: string } } | { pathname: '/biblioteca/ccyc/[articulo]'; params: { articulo: string } };
  /** Para ordenar la normativa: orden de la norma y del artículo. */
  jerarquia: [number, number];
};

type FilaArticuloVoz = { id: string; norma_id: string; orden: number; numero: string; epigrafe: string | null; texto_vigente: string | null };

/** Tipos de fuente_voces que la pantalla de voz sabe mostrar. */
const TIPOS_CON_FICHA = ['referencia', 'articulo', 'norma', 'ccyc'] as const;

/**
 * Todo lo que tiene una voz, separado por clase. Cuenta la voz validada de
 * cada fuente o, si la fuente no tiene ninguna validada, la sugerida.
 */
export async function fuentesDeVoz(vozId: number): Promise<FuenteDeVoz[]> {
  const fv = await supabase
    .from('fuente_voces')
    .select('fuente_tipo, fuente_id')
    .eq('voz_id', vozId)
    .in('estado', ['validada', 'sugerida'])
    .in('fuente_tipo', TIPOS_CON_FICHA as unknown as string[])
    .range(0, 4999);
  if (fv.error) throw new Error(fv.error.message);
  const ids: Record<(typeof TIPOS_CON_FICHA)[number], string[]> = { referencia: [], articulo: [], norma: [], ccyc: [] };
  for (const f of fv.data as { fuente_tipo: (typeof TIPOS_CON_FICHA)[number]; fuente_id: string }[]) ids[f.fuente_tipo].push(f.fuente_id);

  const vacio = new Map<string, VozDeFuente[]>();
  const [vRef, vArt, vNorma, vCcyc] = await Promise.all(
    TIPOS_CON_FICHA.map((t) => (ids[t].length ? vocesDeFuentes(t, ids[t]) : Promise.resolve(vacio))),
  );

  /** Las voces de la fuente, si según la regla esta voz cuenta para ella. */
  const cuenta = (mapa: Map<string, VozDeFuente[]>, id: string) => {
    const voces = mapa.get(id) ?? [];
    const esta = voces.find((v) => v.id === vozId);
    return esta ? { otras: voces.filter((v) => v.id !== vozId), sugerida: esta.sugerida } : null;
  };

  const res: FuenteDeVoz[] = [];
  const [refs, arts, normas] = await Promise.all([
    ids.referencia.length
      ? referenciasVisibles('id, norma_id, categoria, titulo, url, fecha').in('id', ids.referencia.map(Number))
      : Promise.resolve({ data: [], error: null }),
    ids.articulo.length
      ? supabase.from('biblioteca_articulos').select('id, norma_id, orden, numero, epigrafe, texto_vigente').in('id', ids.articulo)
      : Promise.resolve({ data: [], error: null }),
    todasLasNormas<{ id: string; titulo: string; tipo: string; orden: number | null; ambito: string | null }>(
      'id, titulo, tipo, orden, ambito',
    ),
  ]);
  for (const r of [refs, arts]) if (r.error) throw new Error(r.error.message);
  const normaPorId = new Map(normas.map((n) => [n.id, n]));

  const filasRef = refs.data as unknown as FilaReferencia[];
  const reglas = await primerasReglas(filasRef.map((r) => r.id));
  for (const r of filasRef) {
    const c = cuenta(vRef, String(r.id));
    if (!c) continue;
    const tipo = tipoDeCategoria(r.categoria);
    const norma = r.norma_id ? normaPorId.get(r.norma_id) : undefined;
    res.push({
      clave: `r-${r.id}`,
      clase: claseDeTipo(tipo),
      tipo,
      titulo: tituloLimpio(r) || r.titulo.trim(),
      organo: organoDe(r),
      fecha: r.fecha,
      regla: reglas.get(r.id) ?? null,
      otrasVoces: c.otras,
      sugerida: c.sugerida,
      destino: { pathname: '/biblioteca/[id]', params: { id: `r-${r.id}` } },
      jerarquia: [norma?.orden ?? 999, 0],
    });
  }

  for (const a of arts.data as FilaArticuloVoz[]) {
    const c = cuenta(vArt, a.id);
    if (!c) continue;
    const norma = normaPorId.get(a.norma_id);
    const nombre = a.orden === 0 ? 'Preámbulo' : `Art. ${a.numero}`;
    res.push({
      clave: `a-${a.id}`,
      clase: 'normativa',
      tipo: 'norma',
      titulo: `${nombre}${a.epigrafe ? ` · ${a.epigrafe}` : ''}`,
      organo: norma?.titulo ?? null,
      fecha: null,
      regla: a.texto_vigente ? recortar(a.texto_vigente, 180) : null,
      otrasVoces: c.otras,
      sugerida: c.sugerida,
      destino: { pathname: '/biblioteca/[id]', params: { id: `n-${a.norma_id}` } },
      jerarquia: [norma?.orden ?? 999, a.orden],
    });
  }

  for (const id of ids.norma) {
    const c = cuenta(vNorma, id);
    const n = normaPorId.get(id);
    if (!c || !n) continue;
    res.push({
      clave: `n-${id}`,
      clase: 'normativa',
      tipo: 'norma',
      titulo: n.titulo,
      organo: n.ambito,
      fecha: null,
      regla: null,
      otrasVoces: c.otras,
      sugerida: c.sugerida,
      destino: { pathname: '/biblioteca/[id]', params: { id: `n-${id}` } },
      jerarquia: [n.orden ?? 999, -1],
    });
  }

  // El Código Civil y Comercial comentado va en Doctrina (lo que se abre es el comentario).
  for (const id of ids.ccyc) {
    const c = cuenta(vCcyc, id);
    if (!c) continue;
    res.push({
      clave: `c-${id}`,
      clase: 'doctrina',
      tipo: 'doctrina',
      titulo: `Código Civil y Comercial comentado, art. ${id}`,
      organo: 'Infojus, ed. 2022',
      fecha: null,
      regla: null,
      otrasVoces: c.otras,
      sugerida: c.sugerida,
      destino: { pathname: '/biblioteca/ccyc/[articulo]', params: { articulo: id } },
      jerarquia: [999, Number(id)],
    });
  }

  return ordenarFuentesDeVoz(res);
}

/** Normativa por jerarquía; precedentes y fallos, lo más reciente arriba; doctrina por obra. */
export function ordenarFuentesDeVoz(lista: FuenteDeVoz[]): FuenteDeVoz[] {
  return [...lista].sort((a, b) => {
    if (a.clase !== b.clase) return ORDEN_CLASE.indexOf(a.clase) - ORDEN_CLASE.indexOf(b.clase);
    if (a.clase === 'normativa') return a.jerarquia[0] - b.jerarquia[0] || a.jerarquia[1] - b.jerarquia[1] || a.titulo.localeCompare(b.titulo);
    if (a.clase === 'doctrina') return (a.organo ?? '').localeCompare(b.organo ?? '') || a.jerarquia[1] - b.jerarquia[1] || a.titulo.localeCompare(b.titulo);
    return (b.fecha ?? '').localeCompare(a.fecha ?? '') || a.titulo.localeCompare(b.titulo);
  });
}

/** Regla del primer sumario validado de cada referencia. */
async function primerasReglas(refIds: number[]): Promise<Map<number, string>> {
  const m = new Map<number, string>();
  if (refIds.length === 0) return m;
  const s = await supabase
    .from('biblioteca_sumarios')
    .select('referencia_id, orden, regla')
    .in('referencia_id', refIds)
    .eq('estado', 'validado')
    .order('orden');
  if (s.error) return m;
  for (const x of s.data as { referencia_id: number; regla: string }[]) if (!m.has(x.referencia_id)) m.set(x.referencia_id, x.regla);
  return m;
}

function recortar(t: string, n: number) {
  const limpio = t.replace(/\s+/g, ' ').trim();
  return limpio.length > n ? `${limpio.slice(0, n).replace(/\s+\S*$/, '')}…` : limpio;
}
