// Biblioteca normativa compartida: normas, sus artículos y las referencias
// (fallos, resoluciones plenarias, dictámenes, doctrina y normativa
// relacionada). Es de solo lectura para la app; los sumarios los redacta un
// editor y solo se muestran los validados.

import { formatoCorto } from './fechas';
import { supabase } from './supabase';
import type { TipoFuente } from './tipos';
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
  const [vocesNormas, vocesReferencias] = await Promise.all([vocesDeFuentes('norma'), vocesDeFuentes('referencia')]);
  return [
    ...(normas.data as FilaNorma[]).map((n) => itemDeNorma(n, vocesNormas.get(n.id) ?? [])),
    ...referencias.map((r) => itemDeReferencia(r, vocesReferencias.get(String(r.id)) ?? [])),
  ];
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
  const voces = await vocesDeFuente('norma', normaId);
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
        voces: f.voces.filter((v) => !v.sugerida).map((v) => v.nombre),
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
  destino: ReturnType<typeof destinoDeResultado>;
  /** Si está, la tarjeta abre este enlace oficial en vez de una ficha. */
  enlace?: string;
  /** Para ordenar la normativa: orden de la norma y del artículo. */
  jerarquia: [number, number];
};

type FilaArticuloVoz = { id: string; norma_id: string; orden: number; numero: string; epigrafe: string | null; texto_vigente: string | null };

/** Tipos de fuente_voces que la pantalla de voz sabe mostrar. */
const TIPOS_CON_FICHA = ['referencia', 'articulo', 'norma', 'ccyc', 'sumario'] as const;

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
  const ids: Record<(typeof TIPOS_CON_FICHA)[number], string[]> = { referencia: [], articulo: [], norma: [], ccyc: [], sumario: [] };
  for (const f of fv.data as { fuente_tipo: (typeof TIPOS_CON_FICHA)[number]; fuente_id: string }[]) ids[f.fuente_tipo].push(f.fuente_id);

  const vacio = new Map<string, VozDeFuente[]>();
  const [vRef, vArt, vNorma, vCcyc, vSum] = await Promise.all(
    TIPOS_CON_FICHA.map((t) => (ids[t].length ? vocesDeFuentes(t, ids[t]) : Promise.resolve(vacio))),
  );

  // Un sumario con la voz trae a su fallo o dictamen, con la regla de ese sumario.
  const sumarios = ids.sumario.length
    ? await supabase.from('biblioteca_sumarios').select('id, referencia_id, orden, regla, estado').in('id', ids.sumario).order('orden')
    : { data: [], error: null };
  if (sumarios.error) throw new Error(sumarios.error.message);
  const sumarioPorRef = new Map<number, { id: string; regla: string | null }>();
  for (const x of sumarios.data as { id: string; referencia_id: number; regla: string | null; estado: string }[]) {
    if (sumarioPorRef.has(x.referencia_id)) continue;
    // La regla solo se muestra si el sumario está validado.
    sumarioPorRef.set(x.referencia_id, { id: x.id, regla: x.estado === 'validado' ? x.regla : null });
    if (!ids.referencia.includes(String(x.referencia_id))) ids.referencia.push(String(x.referencia_id));
  }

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
    supabase.from('biblioteca_normas').select('id, titulo, tipo, orden, ambito'),
  ]);
  for (const r of [refs, arts, normas]) if (r.error) throw new Error(r.error.message);
  const normaPorId = new Map(
    (normas.data as { id: string; titulo: string; tipo: string; orden: number | null; ambito: string | null }[]).map((n) => [n.id, n]),
  );

  const filasRef = refs.data as unknown as FilaReferencia[];
  const reglas = await primerasReglas(filasRef.map((r) => r.id));
  for (const r of filasRef) {
    const sumario = sumarioPorRef.get(r.id);
    const c = cuenta(vRef, String(r.id)) ?? (sumario ? cuenta(vSum, sumario.id) : null);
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
      regla: (sumario?.regla ? recortar(sumario.regla, 280) : null) ?? reglas.get(r.id) ?? null,
      otrasVoces: c.otras,
      sugerida: c.sugerida,
      destino: destinoDeResultado({ tipo: 'referencia', fuente_id: String(r.id), norma_id: r.norma_id }),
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
      destino: destinoDeResultado({ tipo: 'articulo', fuente_id: a.id, norma_id: a.norma_id }),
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
      destino: destinoDeResultado({ tipo: 'norma', fuente_id: id, norma_id: id }),
      jerarquia: [n.orden ?? 999, -1],
    });
  }

  // Fallos del índice propio de Tierra del Fuego: sus voces las puso la IA y
  // nadie las revisó todavía, así que van como sugeridas.
  const fallos = await supabase
    .from('fallos_tdf')
    .select('id, url, tribunal, fecha, caratula, numero, sumario, voz_ids')
    .contains('voz_ids', [vozId])
    .order('fecha', { ascending: false, nullsFirst: false })
    .limit(200);
  if (fallos.error) throw new Error(fallos.error.message);
  const nombres = await nombresDeVoces(
    (fallos.data as { voz_ids: number[] }[]).flatMap((f) => f.voz_ids).filter((id) => id !== vozId),
  );
  for (const f of fallos.data as {
    id: number;
    url: string;
    tribunal: string | null;
    fecha: string | null;
    caratula: string | null;
    numero: string | null;
    sumario: string | null;
    voz_ids: number[];
  }[]) {
    res.push({
      clave: `f-${f.id}`,
      clase: 'fallos',
      tipo: 'fallo',
      titulo: [f.caratula?.trim() || 'Fallo sin carátula', f.numero?.trim()].filter(Boolean).join(' — '),
      organo: f.tribunal,
      fecha: f.fecha,
      regla: f.sumario ? recortar(f.sumario, 280) : null,
      otrasVoces: f.voz_ids
        .filter((id) => id !== vozId && nombres.has(id))
        .map((id) => ({ id, nombre: nombres.get(id)!, sugerida: true })),
      sugerida: true,
      destino: destinoDeResultado({ tipo: 'fallo_tdf', fuente_id: String(f.id), norma_id: null }),
      enlace: f.url,
      jerarquia: [999, 0],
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
      destino: destinoDeResultado({ tipo: 'ccyc', fuente_id: id, norma_id: null }),
      jerarquia: [999, Number(id)],
    });
  }

  return ordenarFuentesDeVoz(res);
}

/** Nombres de voces activas por id. */
async function nombresDeVoces(ids: number[]): Promise<Map<number, string>> {
  const unicos = [...new Set(ids)];
  if (unicos.length === 0) return new Map();
  const r = await supabase.from('voces').select('id, nombre').in('id', unicos).eq('activa', true);
  if (r.error) return new Map();
  return new Map((r.data as { id: number; nombre: string }[]).map((v) => [v.id, v.nombre]));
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

// ── Búsqueda unificada (RPC buscar_biblioteca) ──────────────────────────────

export type NombreClase = 'Normativa' | 'Precedentes' | 'Fallos' | 'Doctrina';
export const CLASES: NombreClase[] = ['Normativa', 'Precedentes', 'Fallos', 'Doctrina'];

export type Resultado = {
  tipo: 'norma' | 'articulo' | 'reglamentacion' | 'referencia' | 'ccyc' | 'fallo_tdf';
  fuente_id: string;
  subtipo: TipoBiblioteca;
  clase: NombreClase;
  titulo: string;
  organo: string | null;
  fecha: string | null;
  resumen: string | null;
  url: string | null;
  enlace_publico: boolean;
  jerarquia: number | null;
  rank: number;
  norma_id: string | null;
};

/** Busca en toda la biblioteca: hasta `limite` resultados por clase. */
export async function buscarBiblioteca(q: string, voces: number[] = [], limite = 60): Promise<Resultado[]> {
  const r = await supabase.rpc('buscar_biblioteca', {
    q: q.trim() || null,
    voces: voces.length ? voces : null,
    limite,
  });
  if (r.error) throw new Error(r.error.message);
  return r.data as Resultado[];
}

/** Adónde lleva cada resultado. */
export function destinoDeResultado(r: Pick<Resultado, 'tipo' | 'fuente_id' | 'norma_id'>) {
  // Los fallos del índice propio se abren en el sitio oficial (ver abrirResultado); acá, el índice.
  if (r.tipo === 'fallo_tdf') return { pathname: '/biblioteca/fallos' as const, params: {} };
  if (r.tipo === 'referencia') return { pathname: '/biblioteca/[tipo]/[id]' as const, params: { tipo: 'referencia', id: r.fuente_id } };
  if (r.tipo === 'ccyc') return { pathname: '/biblioteca/ccyc/[articulo]' as const, params: { articulo: r.fuente_id } };
  if (r.tipo === 'norma') return { pathname: '/biblioteca/norma/[id]' as const, params: { id: r.fuente_id } };
  return {
    pathname: '/biblioteca/norma/[id]' as const,
    params: { id: r.norma_id ?? '', ...(r.tipo === 'articulo' ? { articulo: r.fuente_id } : {}) },
  };
}

// ── Norma con sus artículos, versiones, reglamentación y referencias ───────

export type ArticuloDeNorma = Articulo & { vigente_segun: string | null };
export type Version = { id: number; articulo_id: string; desde: string | null; hasta: string | null; fuente: string | null; texto: string | null };
export type Modificacion = {
  id: number;
  articulo_id: string;
  norma_modificatoria: string | null;
  articulo_mod: string | null;
  fecha: string | null;
  fecha_texto: string | null;
  tipo: string | null;
  texto_anterior: string | null;
  nota: string | null;
};
export type Reglamentacion = { id: number; articulo_id: string; norma: string | null; articulo: string | null; alcance: string | null; texto: string | null };
export type ReferenciaDeArticulo = { id: number; articulo_id: string | null; tipo: TipoBiblioteca; titulo: string; fecha: string | null; enlacePublico: boolean };

export type Norma = {
  id: string;
  tipo: string;
  titulo: string;
  ambito: string | null;
  sancion: string | null;
  promulgacion: string | null;
  publicacion: string | null;
  nota: string | null;
  url: string | null;
  articulos: ArticuloDeNorma[];
  reglamentacion: Reglamentacion[];
  referencias: ReferenciaDeArticulo[];
};

export async function obtenerNorma(id: string): Promise<Norma | null> {
  const n = await supabase.from('biblioteca_normas').select('*').eq('id', id).maybeSingle();
  if (n.error) throw new Error(n.error.message);
  if (!n.data) return null;
  const [a, refs] = await Promise.all([
    supabase
      .from('biblioteca_articulos')
      .select('id, orden, numero, epigrafe, ubicacion, texto_vigente, derogado, vigente_segun')
      .eq('norma_id', id)
      .order('orden')
      .range(0, 1999),
    supabase
      .from('biblioteca_referencias')
      .select('id, articulo_id, categoria, titulo, fecha, url, enlace_interno')
      .eq('norma_id', id)
      .eq('requiere_revision', false)
      .order('fecha', { ascending: false, nullsFirst: false })
      .range(0, 1999),
  ]);
  if (a.error) throw new Error(a.error.message);
  if (refs.error) throw new Error(refs.error.message);
  const articulos = a.data as ArticuloDeNorma[];
  const ids = articulos.map((x) => x.id);
  const reg = ids.length
    ? await supabase.from('biblioteca_reglamentacion').select('*').in('articulo_id', ids).order('id')
    : { data: [], error: null };
  if (reg.error) throw new Error(reg.error.message);
  type FilaRef = { id: number; articulo_id: string | null; categoria: string; titulo: string; fecha: string | null; url: string | null; enlace_interno: boolean };
  return {
    ...(n.data as Omit<Norma, 'articulos' | 'reglamentacion' | 'referencias'>),
    articulos,
    reglamentacion: reg.data as Reglamentacion[],
    referencias: (refs.data as FilaRef[]).map((r) => ({
      id: r.id,
      articulo_id: r.articulo_id,
      tipo: tipoDeCategoria(r.categoria),
      titulo: r.titulo.trim(),
      fecha: r.fecha,
      enlacePublico: !r.enlace_interno && !!enlacePublico(r.url),
    })),
  };
}

/** Línea de tiempo de un artículo: sus versiones por fecha y las modificaciones. */
export async function historiaDeArticulo(articuloId: string): Promise<{ versiones: Version[]; modificaciones: Modificacion[] }> {
  const [v, m] = await Promise.all([
    supabase.from('biblioteca_versiones').select('*').eq('articulo_id', articuloId).order('desde', { ascending: false, nullsFirst: false }),
    supabase.from('biblioteca_modificaciones').select('*').eq('articulo_id', articuloId).order('fecha', { ascending: false, nullsFirst: false }),
  ]);
  if (v.error) throw new Error(v.error.message);
  if (m.error) throw new Error(m.error.message);
  return { versiones: v.data as Version[], modificaciones: m.data as Modificacion[] };
}
