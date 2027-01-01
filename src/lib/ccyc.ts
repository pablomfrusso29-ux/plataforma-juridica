// Código Civil y Comercial de la Nación (Ley 26.994) con el comentario de
// Infojus (2.ª ed., 2022). El texto de cada artículo sale del texto oficial
// en InfoLEG (tabla ccyc_articulos); el índice dice en qué tomo y página
// empieza su comentario (tabla ccyc_indice, arts. 1 a 2276).

import { Platform } from 'react-native';

import { enlacePublico, tipoDeCategoria, type ItemBiblioteca } from './biblioteca';
import { WEB } from './clave';
import { paginaImpresa } from '../../supabase/functions/_shared/comentarios-ccyc';
import { supabase } from './supabase';
import { vocesDeFuente, vocesDeFuentes, type VozDeFuente } from './voces';

export const PRIMER_ARTICULO = 1;
export const ULTIMO_ARTICULO = 2671;
/** Último artículo con comentario en la edición 2022. */
export const ULTIMO_COMENTADO = 2276;

/** Texto actualizado de la Ley 26.994 en InfoLEG (anexo I: el Código). */
export const URL_INFOLEG = 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/235000-239999/235975/texact.htm';

export type ArticuloCcyc = {
  articulo: number;
  libro: string | null;
  titulo: string | null;
  capitulo: string | null;
  seccion: string | null;
  epigrafe: string | null;
  texto: string;
  fuente_url: string;
};

/** La página es la del PDF; la impresa es otra (paginaDelLibro). */
export type Comentario = { tomo: number; pagina: number };

export const paginaDelLibro = (c: Comentario) => paginaImpresa(c.tomo, c.pagina);

export type VistaArticulo = {
  numero: number;
  articulo: ArticuloCcyc | null;
  comentario: Comentario | null;
  referencias: ItemBiblioteca[];
  /** Las del artículo (fuente_voces, tipo ccyc) o, si no tiene, las de sus referencias. */
  voces: VozDeFuente[];
};

export function esNumeroValido(n: number) {
  return Number.isInteger(n) && n >= PRIMER_ARTICULO && n <= ULTIMO_ARTICULO;
}

/**
 * El comentario se sirve desde la propia app (public/codigo-comentado): el sitio
 * que lo publica, bibliotecadigital.gob.ar, falla por https. Es la edición de
 * 2022, de «libre reproducción en todo o en parte, citando la fuente», y las
 * páginas son las del índice.
 */
export function enlaceComentario(c: Comentario) {
  const origen = Platform.OS === 'web' ? window.location.origin : WEB;
  return `${origen}/codigo-comentado/tomo-${c.tomo}.pdf#page=${c.pagina}`;
}

export async function obtenerArticulo(numero: number): Promise<VistaArticulo> {
  const [art, indice, refs, propias] = await Promise.all([
    supabase.from('ccyc_articulos').select('*').eq('articulo', numero).maybeSingle(),
    supabase.from('ccyc_indice').select('tomo, pagina').eq('articulo', numero).maybeSingle(),
    referenciasDelCodigo(),
    vocesDeFuente('ccyc', String(numero)).catch(() => [] as VozDeFuente[]),
  ]);
  // Si la tabla del texto todavía no existe, la pantalla igual muestra el comentario.
  const articulo = art.error ? null : ((art.data as ArticuloCcyc | null) ?? null);
  if (indice.error) throw new Error(indice.error.message);
  const i = indice.data as Comentario | null;
  const comentario = numero <= ULTIMO_COMENTADO ? i : null;

  const referencias = refs.filter((r) => r.rangos.some(([a, b]) => numero >= a && numero <= b)).map((r) => r.item);
  const deReferencias = new Map<number, VozDeFuente>();
  for (const v of referencias.flatMap((r) => r.voces)) {
    const ya = deReferencias.get(v.id);
    if (!ya || (ya.sugerida && !v.sugerida)) deReferencias.set(v.id, v);
  }
  const voces = propias.length > 0 ? propias : [...deReferencias.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
  return { numero, articulo, comentario, referencias, voces };
}

type ReferenciaConRangos = { item: ItemBiblioteca; rangos: [number, number][] };

let cache: Promise<ReferenciaConRangos[]> | null = null;

/**
 * Referencias de la biblioteca que citan artículos del Código. Se buscan una
 * vez por sesión y se guarda qué artículos cubre cada una.
 */
function referenciasDelCodigo(): Promise<ReferenciaConRangos[]> {
  cache ??= (async (): Promise<ReferenciaConRangos[]> => {
    const r = await supabase
      .from('biblioteca_referencias')
      .select('id, categoria, titulo, texto, url, fecha')
      .eq('enlace_interno', false)
      .eq('requiere_revision', false)
      .or('titulo.ilike.%civil y comercial%,titulo.ilike.%ccyc%');
    if (r.error) {
      cache = null;
      return [];
    }
    type Fila = { id: number; categoria: string; titulo: string; texto: string | null; url: string | null; fecha: string | null };
    const filas = r.data as Fila[];
    const voces = filas.length
      ? await vocesDeFuentes('referencia', filas.map((f) => String(f.id))).catch(() => new Map<string, VozDeFuente[]>())
      : new Map<string, VozDeFuente[]>();
    return filas
      .map((f) => ({
        item: {
          id: `r-${f.id}`,
          tipo: tipoDeCategoria(f.categoria),
          titulo: f.titulo.trim(),
          categoria: f.categoria,
          fecha: f.fecha,
          voces: voces.get(String(f.id)) ?? [],
          url: enlacePublico(f.url),
          lugar: null,
          ambito: null,
        },
        rangos: rangosDeArticulos(`${f.titulo} ${f.texto ?? ''}`),
      }))
      .filter((x) => x.rangos.length > 0);
  })();
  return cache;
}

/**
 * Artículos que menciona un texto: «art. 144», «arts. 1533 a 1541»,
 * «ART. 1187 AL ART. 1221», «artículos 1123 a 1707».
 */
export function rangosDeArticulos(texto: string): [number, number][] {
  const rangos: [number, number][] = [];
  const re = /art(?:[íi]culos?|s?\.)\s*(\d{1,4})(?:\s*(?:a|al|-)\s*(?:(?:el\s+)?art(?:[íi]culo|\.)\s*)?(\d{1,4}))?/gi;
  for (const m of texto.matchAll(re)) {
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    if (esNumeroValido(a) && esNumeroValido(b) && b >= a) rangos.push([a, b]);
  }
  return rangos;
}
