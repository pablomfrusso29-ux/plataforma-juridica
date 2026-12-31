// Qué es una columna por lo que tiene adentro, cuando el título no lo dice: sirve
// para las planillas que exporta otro sistema. Y cómo se separa un historial
// escrito todo junto en una celda. Funciones puras.
import { leerEnlacePortal, PORTALES, type Jurisdiccion } from '../portales/portales';
import { normalizar } from '../tesauro';
import type { Fila } from './planilla';

const FECHA = String.raw`(?:\d{1,2}\s?[/.-]\s?\d{1,2}\s?[/.-]\s?(?:\d{4}|\d{2})(?![\d/])|\d{4}[/-]\d{1,2}[/-]\d{1,2}(?!\d)|\d{1,2}(?:\s+de)?\s+(?:ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\.?\s+(?:del?\s+)?\d{4}(?!\d))`;
const SOLO_FECHA = new RegExp(String.raw`^${FECHA}(?:[T\s,]+\d{1,2}:\d{2}.*)?$`, 'i');
const FECHAS = new RegExp(String.raw`(?<![\d/.-])${FECHA}`, 'gi');
const AL_PRINCIPIO = new RegExp(String.raw`^[\s\-–—•·*>()\[\]]*(?:(?:con\s+)?fecha:?\s+|el\s+|d[ií]a\s+)?${FECHA}`, 'i');

export const esFecha = (t: string) => SOLO_FECHA.test(t.trim());
export const esCaratula = (t: string) => /\s(?:c|s)\s?\/|\scontra\s|\ssobre\s|\sy otros?\s.*\bs\//i.test(t);
export const esNumero = (t: string) => /^(?:(?:expediente|expte|exp|causa|nro|n)[\s.:°º]*)*(?:[a-z]{1,4}[\s-]*)?\d[\d.]*\s*[/-]\s*(?:\d{4}|\d{2})(?:\s*[/-]\s*[a-z0-9]{1,6})*$/i.test(t.trim()) && !esFecha(t);
const esCorreo = (t: string) => /^\S+@\S+\.\S+$/.test(t);
const esCuit = (t: string) => /^\d{2}-?\d{8}-?\d$/.test(t.replace(/[\s.]/g, ''));
const esJuzgado = (t: string) => /^(juzg|camara|tribunal|sala |corte |suprema corte|superior tribunal)/.test(normalizar(t));

export const direccionDe = (f: Fila, k: number): string | null => f.enlaces?.[k] ?? /https?:\/\/[^\s<>"]+/i.exec(f.celdas[k] ?? '')?.[0] ?? null;

/** De qué portal judicial es la dirección, si es de uno. */
export function portalDeLaDireccion(url: string): Exclude<Jurisdiccion, 'otra'> | null {
  return (Object.keys(PORTALES) as Exclude<Jurisdiccion, 'otra'>[]).find((j) => leerEnlacePortal(url, j).enlace) ?? null;
}

/** «portal» si todas sus direcciones son de un portal judicial; «ajena» si alguna no; nulo si no tiene. */
export function direccionesDe(filas: Fila[], k: number): 'portal' | 'ajena' | null {
  const urls = filas.flatMap((f) => direccionDe(f, k) ?? []);
  return urls.length === 0 ? null : urls.every(portalDeLaDireccion) ? 'portal' : 'ajena';
}

export type Parece = 'numero' | 'caratula' | 'organismo' | 'email' | 'documento' | 'fecha' | 'historial' | null;

export const muestras = (filas: Fila[], k: number) => filas.filter((f) => !f.corrida && f.celdas[k]).slice(0, 60);

/** Lo que parece la mayoría de sus celdas. */
export function pareceSer(filas: Fila[], k: number): Parece {
  const m = muestras(filas, k);
  if (m.length === 0) return null;
  const son = (es: (t: string) => boolean) => m.filter((f) => es(f.celdas[k])).length * 2 > m.length;
  if (son(esFecha)) return 'fecha';
  if (son(esCaratula)) return 'caratula';
  if (son(esNumero)) return 'numero';
  if (son(esCorreo)) return 'email';
  if (son(esCuit)) return 'documento';
  if (son(esJuzgado)) return 'organismo';
  // Varias fechas con texto en cada celda. Alcanza con un tercio: las causas nuevas tienen una sola.
  const varias = m.filter((f) => partirHistorial(f.saltos?.[k] ?? f.celdas[k]).filter((t) => t.fecha && t.texto).length > 1).length;
  return varias > 0 && varias * 3 >= m.length ? 'historial' : null;
}

/** Una planilla sin encabezado: la primera fila ya es un dato. */
export const esDeDatos = (f: Fila) => f.celdas.some((t) => esFecha(t) || esCaratula(t) || esNumero(t) || esCorreo(t));

export type Tramo = { fecha: string; texto: string };

/**
 * «10/02/2026 Traslado. 15/03/2026: contesta» → dos movimientos. Si la celda tiene
 * renglones, cada fecha que empieza un renglón es un movimiento y lo que sigue sin
 * fecha es del anterior. Si está todo de corrido, corta en cada fecha, salvo en las
 * que el texto nombra («del 03/04/2026», «vence el…»).
 */
export function partirHistorial(texto: string): Tramo[] {
  const limpio = (t: string) => t.replace(/\s+/g, ' ').replace(/^[\s,;:.|–—\-•·*)\]]+/, '').replace(/[\s,;|–—\-•·*([]+$/, '').trim();
  const tramos: Tramo[] = [];
  const sumar = (t: string) => {
    if (!t) return;
    const ultimo = tramos[tramos.length - 1];
    if (ultimo) ultimo.texto = limpio(`${ultimo.texto} ${t}`);
    else tramos.push({ fecha: '', texto: t });
  };
  const renglones = texto.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
  const empiezan = renglones.filter((r) => AL_PRINCIPIO.test(r)).length;
  if (renglones.length > 1 && empiezan > 1) {
    for (const r of renglones) {
      const m = AL_PRINCIPIO.test(r) ? new RegExp(FECHA, 'i').exec(r)! : null;
      if (m) tramos.push({ fecha: m[0], texto: limpio(r.slice(m.index + m[0].length)) });
      else sumar(limpio(r));
    }
    return tramos;
  }
  const todo = renglones.join('\n');
  const cortes = [...todo.matchAll(FECHAS)].filter((m) => {
    const antes = normalizar(todo.slice(0, m.index)).trim();
    return /^\W*(?:con fecha:?|fecha:?|el|dia)?$/.test(antes) || !/(?:\b(?:del?|al?|el|dia|hasta|desde|para|vence|fecha|y|entre)|n[°º])\s*:?$/.test(antes);
  });
  const antes = limpio(todo.slice(0, cortes[0]?.index ?? todo.length));
  if (!/^(?:con fecha|fecha|el|d[ií]a)?:?$/i.test(antes)) sumar(antes);
  cortes.forEach((m, i) => tramos.push({ fecha: m[0], texto: limpio(todo.slice(m.index + m[0].length, cortes[i + 1]?.index ?? todo.length)) }));
  return tramos;
}
