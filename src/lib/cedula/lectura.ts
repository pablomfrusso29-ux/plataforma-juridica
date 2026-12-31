// Lectura de cédulas: lo que devuelve la función del servidor «leer-cedula» y
// cómo se pasa al calculador de plazos. Sin dependencias de Supabase para
// poder probarlo con node.

import type { PlazoIA } from '../../../supabase/functions/_shared/plazos-leidos';

import type { ArchivoDeKayen } from '../kayen/enlace';
import { aISO, desdeISO } from '../plazos/fechas';
import { tienePlazos, type JurisdiccionConPlazos } from '../plazos/jurisdicciones';
import { buscarPlazo } from '../plazos/regimenes';
import { REGLAS, type Fuero, type Regla } from '../plazos/reglas';
import { conLosQueFaltan, leerPlazos, type PlazoLeido } from './plazos-leidos';

export type MedioNotificacion = 'cedula_papel' | 'electronica' | 'otro' | 'no_se_sabe';

/** Respuesta cruda de la IA (ver supabase/functions/leer-cedula). */
export type LecturaIA = {
  es_notificacion: boolean;
  medio: MedioNotificacion;
  fecha_notificacion: string;
  /** Solo en las electrónicas. Falta en la versión anterior de la función. */
  fecha_disponible?: string;
  jurisdiccion?: string;
  fecha_emision: string;
  tribunal: string;
  caratula: string;
  numero_expediente: string;
  destinatario: string;
  que_se_notifica: string;
  plazo_en_documento: string;
  regla_id: string;
  por_que_regla: string;
  fragmentos: string[];
  observaciones: string;
  /** Todos los que fija. Falta en la versión anterior de la función. */
  plazos?: PlazoIA[];
};

/** Lo que usa «Llegó una cédula»: validado contra las reglas y el calendario. */
export type LecturaCedula = {
  fechaNotificacion: string | null;
  /** Día en que la electrónica quedó disponible, si el documento lo dice. */
  fechaDisponible: string | null;
  fechaEmision: string | null;
  /** De qué justicia es. Null si no se sabe. */
  jurisdiccion: JurisdiccionConPlazos | null;
  /** Plazo de Tierra del Fuego que encaja. */
  regla: Regla | null;
  /** Plazo de otra jurisdicción que encaja, con el régimen al que pertenece. */
  reglaDeOtra: { id: string; titulo: string; regimenId: string } | null;
  fuero: Fuero | null;
  electronica: boolean;
  datos: { etiqueta: string; valor: string }[];
  /** Lo mismo que `datos`, para crear o encontrar el expediente. */
  expediente: { caratula: string; numero: string; organismo: string };
  queSeNotifica: string;
  plazoEnDocumento: string;
  porQueRegla: string;
  fragmentos: string[];
  /** A quién va dirigida, sin lo que va entre paréntesis. */
  destinatario: string;
  /** Lo que la cédula de Kayen acompaña como enlace. */
  archivos: ArchivoDeKayen[];
  avisos: string[];
  /** Todos los plazos que fija, también los que cumple otro y los que no se entendieron. */
  plazos: PlazoLeido[];
  /** Lo que comentó la IA, para mirar si hace falta. */
  observaciones: string;
};

function fechaValida(v: string | undefined | null): string | null {
  const t = (v ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  return aISO(desdeISO(t)) === t ? t : null;
}

// La IA a veces copia un signo que no se puede mostrar.
const txt = (v: unknown) => (typeof v === 'string' ? v.replace(/[\p{Cc}\p{Co}\p{Cn}\uFFFD]+/gu, ' ').replace(/ {2,}/g, ' ').trim() : '');

export const AVISO_FECHA =
  'Confirmá la fecha de notificación con la constancia del diligenciamiento antes de agendar: la IA puede leer mal una fecha.';

/** Donde la app no tiene cargada la reglamentación (la Ciudad y la vía administrativa), no cita ninguna. */
export const AVISO_ELECTRONICA_DE_OTRA =
  'Notificación electrónica: la app no tiene cargada la regla que fija cuándo se tiene por notificada. Verificala antes de tomar esta fecha.';

export const AVISO_COMUN =
  'Si el plazo es común a varias partes, corre desde la última notificación (Ley 147, art. 168).';

/**
 * Valida la lectura de la IA: la fecha tiene que existir y no ser futura, y la
 * regla tiene que estar entre las cargadas. Lo que no cierra se descarta y se
 * avisa; nunca se completa por las nuestras.
 */
export function interpretarLectura(ia: LecturaIA, hoy: string): LecturaCedula {
  const avisos: string[] = [];
  if (ia.es_notificacion === false) {
    avisos.push('El documento no parece una cédula o constancia de notificación. Revisalo.');
  }

  let fechaNotificacion = fechaValida(ia.fecha_notificacion);
  if (txt(ia.fecha_notificacion) && !fechaNotificacion) {
    avisos.push(`La fecha de notificación leída («${txt(ia.fecha_notificacion)}») no es válida. Cargala a mano.`);
  }
  if (fechaNotificacion && fechaNotificacion > hoy) {
    avisos.push('La fecha de notificación leída es posterior a hoy. Cargala a mano.');
    fechaNotificacion = null;
  }
  let fechaDisponible = ia.medio === 'electronica' ? fechaValida(ia.fecha_disponible) : null;
  if (fechaDisponible && fechaDisponible > hoy) fechaDisponible = null;
  const fechaEmision = fechaValida(ia.fecha_emision);
  if (!fechaNotificacion && !fechaDisponible) {
    avisos.push(
      ia.medio === 'electronica'
        ? 'La cédula no dice qué día quedó disponible. Fijate en el sistema y poné la fecha abajo.'
        : 'La cédula no tiene escrito el día de entrega. Poné abajo el día en que la recibiste.',
    );
  }
  if (/sin efecto\b.{0,40}\bnotificaci[oó]n/i.test(txt(ia.que_se_notifica))) {
    avisos.push('Deja sin efecto una notificación anterior. Si ya la agendaste, revisá ese vencimiento.');
  }

  const regla = REGLAS.find((r) => r.id === ia.regla_id) ?? null;
  const otra = regla ? null : buscarPlazo(ia.regla_id);
  const reglaDeOtra = otra ? { id: otra.regla.id, titulo: otra.regla.titulo, regimenId: otra.regimen.id } : null;
  // Si el plazo es de una justicia y la cédula de otra, algo se leyó mal: manda la cédula.
  const leida = ia.jurisdiccion && tienePlazos(ia.jurisdiccion) ? ia.jurisdiccion : null;
  const jurisdiccion = leida ?? otra?.regimen.jurisdiccion ?? (regla ? 'tdf' : null);

  const datos = [
    { etiqueta: 'Tribunal u organismo', valor: txt(ia.tribunal) },
    { etiqueta: 'Carátula', valor: txt(ia.caratula) },
    { etiqueta: 'Expediente', valor: txt(ia.numero_expediente) },
    { etiqueta: 'Destinatario', valor: txt(ia.destinatario) },
  ].filter((d) => d.valor);

  return {
    fechaNotificacion,
    fechaDisponible,
    fechaEmision,
    jurisdiccion,
    regla,
    reglaDeOtra,
    fuero: regla?.fuero ?? (reglaDeOtra ? 'civil' : null),
    electronica: ia.medio === 'electronica',
    datos,
    expediente: { caratula: txt(ia.caratula), numero: txt(ia.numero_expediente), organismo: txt(ia.tribunal) },
    queSeNotifica: txt(ia.que_se_notifica),
    plazoEnDocumento: txt(ia.plazo_en_documento),
    porQueRegla: regla || reglaDeOtra ? txt(ia.por_que_regla) : '',
    fragmentos: Array.isArray(ia.fragmentos) ? ia.fragmentos.map(txt).filter(Boolean).slice(0, 6) : [],
    destinatario: txt(ia.destinatario).replace(/\s*\([^)]*\)/g, '').trim(),
    archivos: [],
    avisos: [...avisos, ...(fechaNotificacion || fechaDisponible ? [AVISO_FECHA] : []), AVISO_COMUN],
    plazos: conLosQueFaltan(leerPlazos(ia.plazos), [ia.que_se_notifica, ia.plazo_en_documento, ...(Array.isArray(ia.fragmentos) ? ia.fragmentos : [])].map(txt)),
    observaciones: txt(ia.observaciones),
  };
}

/**
 * La cédula que no dice ningún plazo: está en la resolución que la acompaña.
 * `aparte`: falta leerla. `ninguno`: se leyó con otros archivos y tampoco está.
 * Si se propuso uno por el tipo de notificación, igual se avisa cuando la
 * resolución viene enlazada: puede fijar otros.
 */
export function plazoQueFalta(l: LecturaCedula, leidos: number): 'aparte' | 'ninguno' | null {
  if (l.plazos.length > 0 || l.plazoEnDocumento) return null;
  const propuesto = !!(l.regla || l.reglaDeOtra);
  if (leidos > 1) return propuesto ? null : 'ninguno';
  return propuesto && !l.archivos.some((a) => a.clase === 'resolucion') ? null : 'aparte';
}

const TABLA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** ArrayBuffer → base64, sin depender de Buffer ni de btoa (React Native). */
export function aBase64(buffer: ArrayBuffer): string {
  const b = new Uint8Array(buffer);
  let s = '';
  let i = 0;
  for (; i + 2 < b.length; i += 3) {
    const n = (b[i] << 16) | (b[i + 1] << 8) | b[i + 2];
    s += TABLA[(n >> 18) & 63] + TABLA[(n >> 12) & 63] + TABLA[(n >> 6) & 63] + TABLA[n & 63];
  }
  const resto = b.length - i;
  if (resto === 1) {
    const n = b[i] << 16;
    s += TABLA[(n >> 18) & 63] + TABLA[(n >> 12) & 63] + '==';
  } else if (resto === 2) {
    const n = (b[i] << 16) | (b[i + 1] << 8);
    s += TABLA[(n >> 18) & 63] + TABLA[(n >> 12) & 63] + TABLA[(n >> 6) & 63] + '=';
  }
  return s;
}

const MIMES: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

/** Tipo del archivo que acepta el servidor, o null (por ejemplo HEIC). */
export function mimeDeCedula(nombre: string, mime: string | null): string | null {
  const m = (mime ?? '').toLowerCase();
  if (Object.values(MIMES).includes(m)) return m;
  const ext = nombre.toLowerCase().split('.').pop() ?? '';
  return MIMES[ext] ?? null;
}

export const MAX_BYTES_CEDULA = 10 * 1024 * 1024;

/** Los avisos que valen para el expediente: los que citan normas de Tierra del Fuego no van en otra provincia. */
export function avisosPara(avisos: string[], esDeTdf: boolean): string[] {
  return esDeTdf ? avisos : avisos.filter((a) => a !== AVISO_COMUN);
}
