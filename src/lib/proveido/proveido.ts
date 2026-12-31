// «Pegar proveído»: a qué expediente corresponde el texto pegado y qué se toma
// de la lectura de la IA. Lo que no está en el texto no se muestra como leído, y
// nada se guarda sin que el abogado lo confirme. Sin Supabase, para probarlo con node.
import type { ProveidoIA } from '../../../supabase/functions/_shared/proveido';

import { leerCaratula } from '../cedula/expediente';
import { conLosQueFaltan, leerPlazos, type PlazoLeido } from '../cedula/plazos-leidos';
import { interpretarMovimiento, type MovimientoPropuesto } from '../kayen/movimiento';
import { nombradosEn } from '../portales/avisos';
import { normalizar } from '../tesauro';
import type { EstadoPaso } from '../tipos';

// --- A qué expediente corresponde ----------------------------------------------

/** El número largo de los que no llevan año (Córdoba, Mendoza): «13-01234567-8» → «1234567». */
function numeroLargo(numero: string): string | null {
  const [largo] = (numero.replace(/(\d)\.(?=\d{3})/g, '$1').match(/\d{6,}/g) ?? []).sort((a, b) => b.length - a.length);
  return largo ? largo.replace(/^0+/, '') : null;
}

const palabras = (t: string) => normalizar(t).split(/[^a-z0-9ñ]+/).filter((p) => p.length > 2);

export type Hallazgo<T> = { por: 'numero' | 'caratula' | null; expedientes: T[] };

/**
 * Por número es seguro; por carátula, solo si están todos los nombres de las dos
 * partes, y entonces se sugiere sin elegirlo.
 */
export function buscarExpediente<T extends { numero: string | null; caratula: string }>(texto: string, expedientes: T[]): Hallazgo<T> {
  const conAnio = nombradosEn(texto, expedientes);
  const corridos = new Set((texto.replace(/(\d)\.(?=\d{3})/g, '$1').match(/\d{6,}/g) ?? []).map((n) => n.replace(/^0+/, '')));
  const porNumero = expedientes.filter((e) => {
    if (conAnio.includes(e)) return true;
    // Con año, el número solo no alcanza.
    const largo = e.numero && !/[/-]\s*(\d{4}|\d{2})(?!\d)/.test(e.numero) ? numeroLargo(e.numero) : null;
    return !!largo && corridos.has(largo);
  });
  if (porNumero.length) return { por: 'numero', expedientes: porNumero };

  const enTexto = new Set(palabras(texto));
  const porCaratula = expedientes.filter((e) => {
    const { partes } = leerCaratula(e.caratula);
    return partes.length === 2 && partes.every((p) => palabras(p.nombre).length > 0 && palabras(p.nombre).every((x) => enTexto.has(x)));
  });
  return { por: porCaratula.length ? 'caratula' : null, expedientes: porCaratula };
}

// --- Lo que leyó la IA ---------------------------------------------------------

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'se(?:p)?t', 'oct', 'nov', 'dic'];

/** true si el texto trae ese día, ese mes y ese año juntos, en números o con el mes en letras. */
export function fechaEnTexto(iso: string, texto: string): boolean {
  const [a, m, d] = iso.split('-');
  const dia = `0?${Number(d)}`;
  const mes = `0?${Number(m)}`;
  const anio = `(?:${a}|${a.slice(2)})(?!\\d)`;
  const t = normalizar(texto);
  return [
    `(?<!\\d)${dia}\\s*[/.-]\\s*${mes}\\s*[/.-]\\s*${anio}`,
    `(?<!\\d)${a}[/-]${mes}[/-]${dia}(?!\\d)`,
    `(?<!\\d)${dia}\\s*[°º]?\\s*(?:dias?\\s+)?(?:del?\\s+)?(?:mes\\s+de\\s+)?(?:[/-]\\s*)?${MESES[Number(m) - 1]}[a-z]*\\.?\\s*(?:[/-]\\s*)?(?:del?\\s+)?(?:ano\\s+)?${a.replace(/^(\d)/, '$1\\.?')}(?!\\d)`,
  ].some((p) => new RegExp(p).test(t));
}

const seguido = (t: string) => normalizar(t).replace(/["“”«»]/g, '').replace(/\s+/g, ' ').trim();
const estaEn = (cita: string, texto: string) => !!seguido(cita) && seguido(texto).includes(seguido(cita));

const ESTADOS: EstadoPaso[] = ['analisis', 'hacer', 'cliente', 'tercero', 'juzgado'];
const txt = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export type ProveidoPropuesto = MovimientoPropuesto & {
  /** Todos los plazos que fija, también los que cumple otro y los que no se entendieron. */
  plazos: PlazoLeido[];
  /** El plazo o la audiencia, con las palabras del texto, si no hay lista. */
  paraAgendar: string | null;
  sigue: { paso: string; estado: EstadoPaso; de: string } | null;
};

export function interpretarProveido(ia: ProveidoIA, texto: string, hoy: string): ProveidoPropuesto {
  const base = interpretarMovimiento(
    { tipo: ia.tipo, fecha: ia.fecha, titulo: ia.titulo, descripcion: ia.resumen, caratula: '', numero_expediente: '', fragmentos: ia.fragmentos, observaciones: ia.observaciones },
    hoy,
    null,
  );
  let { fecha } = base;
  const avisos = [...base.avisos];
  if (fecha && (fecha > hoy || !fechaEnTexto(fecha, texto))) {
    const [a, m, d] = fecha.split('-');
    avisos.unshift(`La IA leyó el ${d}/${m}/${a}, pero esa fecha ${fecha > hoy ? 'todavía no llegó' : 'no aparece así en el texto'}. Cargala vos.`);
    fecha = null;
  }
  const paso = txt(ia.paso).slice(0, 300);
  // Una frase que no está en el texto no se muestra como cita, pero el plazo queda para revisar.
  const plazos = conLosQueFaltan(leerPlazos(ia.plazos), [texto], true).map((p) => (p.id.startsWith('falta-') || estaEn(p.texto, texto) ? p : { ...p, texto: '' }));
  const estado = ESTADOS.find((x) => x === ia.paso_estado);
  return {
    ...base,
    titulo: base.titulo.slice(0, 200),
    fecha,
    avisos,
    fragmentos: base.fragmentos.filter((f) => estaEn(f, texto)),
    plazos,
    paraAgendar: !plazos.length && estaEn(txt(ia.para_agendar), texto) ? txt(ia.para_agendar) : null,
    sigue: paso ? { paso, estado: estado ?? 'analisis', de: estado === 'tercero' ? txt(ia.paso_de).slice(0, 120) : '' } : null,
  };
}
