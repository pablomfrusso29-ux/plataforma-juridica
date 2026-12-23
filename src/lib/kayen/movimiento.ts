// Lectura de un PDF del expediente: lo que devuelve «leer-cedula» en modo
// movimiento y cómo se propone el movimiento. Nada se guarda sin que el
// abogado lo confirme. Sin dependencias de Supabase, para probarlo con node.

import { aISO, desdeISO } from '../plazos/fechas';
import type { TipoMovimiento } from '../tipos';

/** Respuesta cruda de la IA (ver supabase/functions/leer-cedula). */
export type MovimientoIA = {
  tipo: string;
  fecha: string;
  titulo: string;
  descripcion: string;
  caratula: string;
  numero_expediente: string;
  fragmentos: string[];
  observaciones: string;
};

export type MovimientoPropuesto = {
  tipo: TipoMovimiento;
  fecha: string | null;
  titulo: string;
  descripcion: string;
  fragmentos: string[];
  avisos: string[];
};

const TIPOS: TipoMovimiento[] = [
  'cedula', 'providencia', 'resolucion', 'escrito_propio', 'escrito_contraparte', 'audiencia', 'nota', 'otro',
];

const txt = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

function fechaValida(v: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  return aISO(desdeISO(v)) === v ? v : null;
}

/** Primeros números del expediente, sin ceros a la izquierda: «Nº 00123/2026» → «123/2026». */
function partesDelNumero(v: string): string[] {
  return (v.replace(/(\d)\.(?=\d{3})/g, '$1').match(/\d+/g) ?? []).map((n) => String(Number(n)));
}

/** true si los dos números son claramente distintos; ante la duda, false. */
export function otroExpediente(leido: string, cargado: string | null): boolean {
  const a = partesDelNumero(leido);
  const b = partesDelNumero(cargado ?? '');
  if (a.length === 0 || b.length === 0) return false;
  return !b.includes(a[0]) && !a.includes(b[0]);
}

export function interpretarMovimiento(ia: MovimientoIA, hoy: string, numeroCargado: string | null): MovimientoPropuesto {
  const avisos: string[] = [];
  const numero = txt(ia.numero_expediente);
  if (otroExpediente(numero, numeroCargado)) {
    avisos.push(`El documento parece de otro expediente: dice «${numero}» y acá está cargado «${numeroCargado}».`);
  }

  const tipo = TIPOS.find((t) => t === ia.tipo) ?? 'otro';
  const leida = txt(ia.fecha);
  let fecha = fechaValida(leida);
  // Una audiencia puede estar fijada para más adelante; el resto no.
  if (fecha && fecha > hoy && tipo !== 'audiencia') fecha = null;
  if (!fecha) {
    avisos.push(leida ? `La fecha leída («${leida}») no sirve. Cargala a mano.` : 'No se pudo leer la fecha. Cargala a mano.');
  }
  if (txt(ia.observaciones)) avisos.push(`Observaciones de la lectura: ${txt(ia.observaciones)}`);

  return {
    tipo,
    fecha,
    titulo: txt(ia.titulo),
    descripcion: txt(ia.descripcion),
    fragmentos: Array.isArray(ia.fragmentos) ? ia.fragmentos.map(txt).filter(Boolean).slice(0, 4) : [],
    avisos,
  };
}
