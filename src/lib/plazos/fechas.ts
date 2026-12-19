/**
 * Aritmética de fechas de calendario ("aaaa-mm-dd") en UTC, para que el
 * cálculo no dependa del huso horario ni de cambios de hora del dispositivo.
 */

export function desdeISO(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

export function aISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function fecha(a: number, mes: number, dia: number): string {
  return aISO(new Date(Date.UTC(a, mes - 1, dia)));
}

export function sumar(iso: string, dias: number): string {
  const d = desdeISO(iso);
  d.setUTCDate(d.getUTCDate() + dias);
  return aISO(d);
}

/** 0 = domingo … 6 = sábado */
export function diaSemana(iso: string): number {
  return desdeISO(iso).getUTCDay();
}

export function esFinDeSemana(iso: string): boolean {
  const d = diaSemana(iso);
  return d === 0 || d === 6;
}

/** Domingo de Pascua (algoritmo de Meeus/Jones/Butcher, calendario gregoriano). */
export function domingoDePascua(a: number): string {
  const x = a % 19;
  const b = Math.floor(a / 100);
  const c = a % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * x + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((x + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return fecha(a, mes, dia);
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** "2026-12-21" → "lunes 21 de diciembre de 2026" */
export function fechaLarga(iso: string): string {
  const d = desdeISO(iso);
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

/** "2026-12-21" → "lun 21/12/2026" */
export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.split('-');
  return `${DIAS[diaSemana(iso)].slice(0, 3)} ${d}/${m}/${a}`;
}
