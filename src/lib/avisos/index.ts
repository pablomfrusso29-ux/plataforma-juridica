// En la web no hay avisos en el teléfono: se ofrece descargar el calendario
// (.ics) para sumarlo a Google Calendar, Outlook o el calendario del iPhone.
import { calendarioIcs, type CaducidadParaAviso, type VencimientoParaAviso } from './plan';

export * from './plan';

export const avisosDisponibles = false;
export const calendarioDisponible = true;

export type EstadoAvisos = 'activos' | 'denegados' | 'sin_pedir' | 'no_disponible';

export async function estadoAvisos(): Promise<EstadoAvisos> {
  return 'no_disponible';
}

export async function activarAvisos(): Promise<boolean> {
  return false;
}

export async function sincronizarAvisos(_vencimientos: VencimientoParaAviso[], _caducidades: CaducidadParaAviso[]): Promise<number> {
  return 0;
}

export async function descargarCalendario(vencimientos: VencimientoParaAviso[]): Promise<boolean> {
  const doc = globalThis.document;
  if (!doc) return false;
  const blob = new Blob([calendarioIcs(vencimientos, new Date())], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url;
  a.download = 'vencimientos.ics';
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
