// Lógica pura de los avisos de vencimientos y del archivo de calendario
// (.ics), sin acceso al teléfono ni a la base, para poder probarla.

export type VencimientoParaAviso = {
  id: string;
  titulo: string;
  /** AAAA-MM-DD */
  fecha: string;
  norma: string | null;
  caso: string | null;
  cliente: string | null;
};

export type Aviso = { id: string; cuando: Date; titulo: string; cuerpo: string };

/** iOS guarda hasta 64 avisos programados por app: se deja margen. */
export const MAXIMO_AVISOS = 60;
export const HORA_VISPERA = 9;
export const HORA_DEL_DIA = 8;

function aFecha(iso: string, hora: number) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d, hora, 0, 0, 0);
}

function detalle(v: VencimientoParaAviso) {
  return [v.cliente, v.caso].filter(Boolean).join(' · ');
}

/**
 * Dos avisos por vencimiento pendiente: la víspera a las 9 y el mismo día a
 * las 8 (hora del teléfono). Solo los que todavía no pasaron, los más
 * cercanos primero, hasta MAXIMO_AVISOS.
 */
export function planDeAvisos(vencimientos: VencimientoParaAviso[], ahora: Date): Aviso[] {
  const avisos: Aviso[] = [];
  for (const v of vencimientos) {
    const vispera = aFecha(v.fecha, HORA_VISPERA);
    vispera.setDate(vispera.getDate() - 1);
    const delDia = aFecha(v.fecha, HORA_DEL_DIA);
    const det = detalle(v);
    avisos.push({
      id: `${v.id}:vispera`,
      cuando: vispera,
      titulo: `Mañana vence: ${v.titulo}`,
      cuerpo: det || 'Revisá el vencimiento en la app.',
    });
    avisos.push({
      id: `${v.id}:dia`,
      cuando: delDia,
      titulo: `Hoy vence: ${v.titulo}`,
      cuerpo: det || 'Revisá el vencimiento en la app.',
    });
  }
  return avisos
    .filter((a) => a.cuando.getTime() > ahora.getTime())
    .sort((a, b) => a.cuando.getTime() - b.cuando.getTime())
    .slice(0, MAXIMO_AVISOS);
}

/** Escapa texto para iCalendar (RFC 5545). */
function escaparIcs(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Corta las líneas a 75 octetos como pide RFC 5545 (aproximado por caracteres). */
function plegar(linea: string) {
  const partes: string[] = [];
  let resto = linea;
  while (resto.length > 73) {
    partes.push(resto.slice(0, 73));
    resto = ' ' + resto.slice(73);
  }
  partes.push(resto);
  return partes.join('\r\n');
}

function sello(d: Date) {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Archivo .ics con un evento de día completo por vencimiento y un recordatorio la víspera. */
export function calendarioIcs(vencimientos: VencimientoParaAviso[], ahora: Date): string {
  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Plataforma juridica//Vencimientos//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Vencimientos',
  ];
  for (const v of vencimientos) {
    const dia = v.fecha.replace(/-/g, '');
    const siguiente = aFecha(v.fecha, 12);
    siguiente.setDate(siguiente.getDate() + 1);
    const fin = `${siguiente.getFullYear()}${String(siguiente.getMonth() + 1).padStart(2, '0')}${String(siguiente.getDate()).padStart(2, '0')}`;
    const descripcion = [detalle(v), v.norma ? `Norma: ${v.norma}` : '', 'El control del plazo es del profesional.']
      .filter(Boolean)
      .join('\n');
    lineas.push(
      'BEGIN:VEVENT',
      `UID:${v.id}@plataforma-juridica`,
      `DTSTAMP:${sello(ahora)}`,
      `DTSTART;VALUE=DATE:${dia}`,
      `DTEND;VALUE=DATE:${fin}`,
      plegar(`SUMMARY:${escaparIcs(`Vence: ${v.titulo}`)}`),
      plegar(`DESCRIPTION:${escaparIcs(descripcion)}`),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Vence mañana',
      'TRIGGER:-PT15H',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lineas.push('END:VCALENDAR');
  return lineas.join('\r\n') + '\r\n';
}
