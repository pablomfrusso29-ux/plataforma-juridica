/**
 * Fechas de calendario sin hora, como texto ISO "aaaa-mm-dd".
 * Se trabajan en hora local para que "hoy" sea el día del usuario.
 */

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const DIAS_LARGOS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function aISO(d: Date): string {
  const a = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${a}-${m}-${dia}`;
}

function desdeISO(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
}

export function hoyISO(): string {
  return aISO(new Date());
}

/** Día local de un instante guardado con hora (p. ej. `created_at`). */
export function fechaDeInstante(instante: string): string {
  return aISO(new Date(instante));
}

export function sumarDias(iso: string, dias: number): string {
  const d = desdeISO(iso);
  d.setDate(d.getDate() + dias);
  return aISO(d);
}

/** Diferencia en días corridos entre dos fechas (b - a). */
export function diasEntre(a: string, b: string): number {
  return Math.round((desdeISO(b).getTime() - desdeISO(a).getTime()) / 86_400_000);
}

/** "aaaa-mm-dd" → "dd/mm/aaaa" */
export function formatoCorto(iso: string | null | undefined): string {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

/** "aaaa-mm-dd" → "jue 04/02" */
export function formatoDiaSemana(iso: string): string {
  const d = desdeISO(iso);
  const [, m, dia] = iso.split('-');
  return `${DIAS[d.getDay()]} ${dia}/${m}`;
}

/** "aaaa-mm-dd" → "Lunes 1 de febrero" */
export function formatoLargo(iso: string): string {
  const d = desdeISO(iso);
  return `${DIAS_LARGOS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

/**
 * Interpreta "dd/mm/aaaa" (también acepta "d/m/aaaa" y guiones).
 * Devuelve el ISO o null si la fecha no existe.
 */
export function leerFecha(texto: string): string | null {
  const m = texto.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!m) return null;
  const d = Number(m[1]);
  const mes = Number(m[2]);
  const a = Number(m[3]);
  const fecha = new Date(a, mes - 1, d);
  if (fecha.getFullYear() !== a || fecha.getMonth() !== mes - 1 || fecha.getDate() !== d) {
    return null;
  }
  return aISO(fecha);
}

/** Un valor distinto cada vez: abre de cero una pantalla que quedó montada. */
export function marcaDeEntrada(): string {
  return String(Date.now());
}
