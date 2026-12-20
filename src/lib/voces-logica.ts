// Lógica pura de voces (sin acceso a la base), para poder probarla.

import { normalizar } from './tesauro';

export type Voz = {
  id: number;
  codigo: string;
  nombre: string;
  materia: string | null;
  nota_alcance: string | null;
  sinonimos: string[];
  relacionadas: string[];
  padre_id: number | null;
};

export type TipoFuenteVoz = 'norma' | 'articulo' | 'referencia' | 'sumario' | 'ccyc';

/** Voz de una fuente, con su estado de revisión. */
export type VozDeFuente = { id: number; nombre: string; sugerida: boolean };

/** La voz con ese nombre (o sinónimo), o null si no está en el tesauro. */
export function vozPorNombre(voces: Voz[], nombre: string): Voz | null {
  const q = normalizar(nombre);
  return (
    voces.find((v) => normalizar(v.nombre) === q) ??
    voces.find((v) => v.sinonimos.some((s) => normalizar(s) === q)) ??
    null
  );
}

/**
 * Voces que contienen todas las palabras buscadas en su nombre, sinónimos,
 * materia o código. Primero las que empiezan con lo buscado, después las que
 * coinciden por nombre y al final las que coinciden solo por un sinónimo.
 */
export function buscarVoces(voces: Voz[], texto: string, limite = 8): Voz[] {
  const q = normalizar(texto);
  const palabras = q.split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [];
  const puntaje = (v: Voz) => {
    const nombre = normalizar(v.nombre);
    if (nombre.startsWith(q)) return 0;
    if (palabras.every((p) => nombre.includes(p))) return 1;
    if (v.sinonimos.some((s) => normalizar(s).startsWith(q))) return 2;
    return 3;
  };
  return voces
    .filter((v) => {
      const donde = normalizar([v.nombre, v.materia ?? '', v.codigo, ...v.sinonimos].join(' '));
      return palabras.every((p) => donde.includes(p));
    })
    .map((v) => ({ v, p: puntaje(v) }))
    .sort((a, b) => a.p - b.p || a.v.nombre.localeCompare(b.v.nombre))
    .slice(0, limite)
    .map((x) => x.v);
}

/** El sinónimo que hizo coincidir la búsqueda, para mostrarlo junto a la voz. */
export function sinonimoQueCoincide(v: Voz, texto: string): string | null {
  const q = normalizar(texto);
  if (!q || normalizar(v.nombre).includes(q)) return null;
  return v.sinonimos.find((s) => normalizar(s).includes(q)) ?? null;
}

/** Arma las voces de cada fuente: validadas si hay, si no las sugeridas. */
export function agruparVoces(
  filas: { fuente_id: string; voz_id: number; estado: 'sugerida' | 'validada'; nombre: string | null }[],
): Map<string, VozDeFuente[]> {
  const validadas = new Map<string, VozDeFuente[]>();
  const sugeridas = new Map<string, VozDeFuente[]>();
  for (const f of filas) {
    if (!f.nombre) continue;
    const destino = f.estado === 'validada' ? validadas : sugeridas;
    const lista = destino.get(f.fuente_id) ?? [];
    lista.push({ id: f.voz_id, nombre: f.nombre, sugerida: f.estado === 'sugerida' });
    destino.set(f.fuente_id, lista);
  }
  const res = new Map<string, VozDeFuente[]>();
  for (const [id, lista] of sugeridas) res.set(id, lista);
  for (const [id, lista] of validadas) res.set(id, lista);
  for (const lista of res.values()) lista.sort((a, b) => a.nombre.localeCompare(b.nombre));
  return res;
}
