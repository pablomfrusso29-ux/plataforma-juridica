// Qué papel de los que había que pedir es el que se acaba de subir. Se mira solo el
// nombre del archivo y ante la duda no se tilda nada: lo tildado se lo cuenta a la IA
// como que el abogado lo tiene en la mano.
import { documentosDelProblema } from './recorrido';
import type { Problema } from './tipos';

/** Palabras que no dicen de qué papel se trata. */
const NO_ALCANZAN = new Set(['constancia', 'comprobante', 'documento', 'documentacion', 'nota', 'informe', 'certificado', 'copia', 'foto', 'imagen', 'archivo', 'papel', 'escaneado', 'scan', 'acta', 'carta', 'recibo', 'mensaje', 'captura', 'pantalla', 'whatsapp', 'image', 'document']);
const VACIAS = new Set(['para', 'desde', 'hasta', 'como', 'sobre', 'entre', 'cada', 'otro', 'otra', 'este', 'esta', 'ultimo', 'ultima', 'todo', 'toda', 'los', 'las', 'del', 'con', 'por', 'una', 'que', 'sus']);

function palabras(t: string): string[] {
  const xs = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]{3,}/g) ?? [];
  return [...new Set(xs.map((x) => (x.length > 4 ? x.replace(/([^aeiou])es$|s$/, '$1') : x)).filter((x) => !VACIAS.has(x)))];
}

/** El papel pendiente que nombra el archivo, o null si no es claro. */
export function papelSegunElNombre(nombre: string, pendientes: string[]): string | null {
  const delArchivo = palabras(nombre.replace(/\.[a-z0-9]{2,5}$/i, ''));
  const posibles = pendientes.filter((d) => {
    // «La citación y el acta» son dos papeles: con uno no alcanza.
    if (/\sy\s|;/.test(d.replace(/\([^)]*\)/g, ''))) return false;
    const suyas = palabras(d);
    const comunes = delArchivo.filter((x) => suyas.includes(x));
    const dicen = comunes.filter((x) => !NO_ALCANZAN.has(x));
    return dicen.length > 0 && (comunes.length > 1 || comunes.length === delArchivo.length);
  });
  return posibles.length === 1 ? posibles[0] : null;
}

/** Los recibidos de un problema con este marcado o desmarcado. Solo quedan los que siguen en la lista. */
export function conRecibido(p: Pick<Problema, 'documentos' | 'documentos_recibidos'>, papel: string, esta: boolean): string[] {
  const ya = new Set(p.documentos_recibidos ?? []);
  return documentosDelProblema(p.documentos).aPedir.filter((d) => (d === papel ? esta : ya.has(d)));
}

/** Los papeles de todos los problemas del caso, sin repetir: «falta» si en alguno no llegó. */
export function papelesDelCaso(ps: Pick<Problema, 'documentos' | 'documentos_recibidos'>[]): { dice: string[]; llegaron: string[]; faltan: string[]; notas: string[] } {
  const listas = ps.map((p) => ({ ...documentosDelProblema(p.documentos), ya: new Set(p.documentos_recibidos ?? []) }));
  const todos = [...new Set(listas.flatMap((l) => l.aPedir))];
  const falta = (d: string) => listas.some((l) => l.aPedir.includes(d) && !l.ya.has(d));
  return { dice: [...new Set(listas.flatMap((l) => l.tiene ?? []))], llegaron: todos.filter((d) => !falta(d)), faltan: todos.filter(falta), /* Lo que no se pudo separar en una lista. */ notas: [...new Set(listas.flatMap((l) => (l.aPedir.length ? [] : (l.nota ?? []))))] };
}
