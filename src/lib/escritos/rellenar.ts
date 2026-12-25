// Completar un modelo con los datos y armar el texto del escrito.

import { NORMA_SIN_REGLA, reglaDelModelo, type Modelo } from './modelos';

export type Valores = Record<string, string>;

const CAMPO = /\{\{([a-z_]+)\}\}/g;

/** Claves que usa el modelo (en orden de aparición, sin repetir). */
export function camposUsados(m: Modelo): string[] {
  const vistos = new Set<string>();
  for (const t of [m.sumilla, m.cuerpo]) for (const x of t.matchAll(CAMPO)) vistos.add(x[1]);
  vistos.delete('norma');
  return [...vistos];
}

/**
 * Reemplaza los campos. Lo que falta queda marcado «[completar: …]» para que
 * se vea en el documento. La norma sale de la regla del motor, no de
 * un texto escrito a mano.
 */
export function rellenar(m: Modelo, valores: Valores, etiquetas: Record<string, string> = {}): { sumilla: string; cuerpo: string; faltan: string[] } {
  const regla = reglaDelModelo(m, valores);
  const faltan = new Set<string>();
  const poner = (t: string) =>
    t.replace(CAMPO, (_, clave: string) => {
      if (clave === 'norma') return NORMA_SIN_REGLA[valores.regla_id] ?? regla?.fuente.norma ?? '[completar: norma]';
      const v = (valores[clave] ?? '').trim();
      if (v) return v;
      faltan.add(clave);
      return `[completar: ${etiquetas[clave] ?? clave}]`;
    });
  return { sumilla: poner(m.sumilla), cuerpo: poner(m.cuerpo), faltan: [...faltan] };
}

/** Párrafos del escrito, para Word y PDF. */
export function parrafos(texto: string): string[] {
  return texto.split(/\n/).map((p) => p.trimEnd());
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ESC[c]);

/** HTML para imprimir o guardar como PDF (A4, Times, interlineado 1,5). */
export function escritoHtml(sumilla: string, cuerpo: string): string {
  const ps = parrafos(cuerpo)
    .map((p) => (p ? `<p>${esc(p)}</p>` : '<p>&nbsp;</p>'))
    .join('');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(sumilla)}</title>
<style>@page{size:A4;margin:2.5cm 2cm 2.5cm 3cm}body{font-family:'Times New Roman',serif;font-size:12pt;line-height:1.5}
p{margin:0;text-align:justify}.sumilla{text-align:right;font-weight:bold;margin-bottom:1.5em}</style></head>
<body><p class="sumilla">${esc(sumilla)}</p>${ps}</body></html>`;
}
