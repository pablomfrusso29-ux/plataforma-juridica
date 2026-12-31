// Lectura de cédulas: lo que devuelve la función del servidor «leer-cedula» y
// cómo se pasa al calculador de plazos. Sin dependencias de Supabase para
// poder probarlo con node.

import { aISO, desdeISO } from '../plazos/fechas';
import { REGLAS, type Fuero, type Regla } from '../plazos/reglas';

export type MedioNotificacion = 'cedula_papel' | 'electronica' | 'otro' | 'no_se_sabe';

/** Respuesta cruda de la IA (ver supabase/functions/leer-cedula). */
export type LecturaIA = {
  es_notificacion: boolean;
  medio: MedioNotificacion;
  fecha_notificacion: string;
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
};

/** Lo que usa «Llegó una cédula»: validado contra las reglas y el calendario. */
export type LecturaCedula = {
  fechaNotificacion: string | null;
  fechaEmision: string | null;
  regla: Regla | null;
  fuero: Fuero | null;
  electronica: boolean;
  datos: { etiqueta: string; valor: string }[];
  /** Lo mismo que `datos`, para crear o encontrar el expediente. */
  expediente: { caratula: string; numero: string; organismo: string };
  queSeNotifica: string;
  plazoEnDocumento: string;
  porQueRegla: string;
  fragmentos: string[];
  avisos: string[];
};

/**
 * Reglas que se mandan al servidor para que la IA elija una (no calcula nada).
 * Los plazos de la Administración para resolver no nacen de una cédula.
 */
export function reglasParaLeer(): { id: string; fuero: Fuero; titulo: string; desde: string }[] {
  return REGLAS.filter((r) => !r.obligado).map((r) => ({ id: r.id, fuero: r.fuero, titulo: r.titulo, desde: r.desde }));
}

function fechaValida(v: string | undefined | null): string | null {
  const t = (v ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  return aISO(desdeISO(t)) === t ? t : null;
}

const txt = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export const AVISO_FECHA =
  'Confirmá la fecha de notificación con la constancia del diligenciamiento antes de agendar: la IA puede leer mal una fecha.';

export const AVISO_ELECTRONICA =
  'Notificación electrónica: el momento en que se tiene por notificada lo fija la reglamentación del Superior Tribunal de Justicia de Tierra del Fuego, que la app todavía no tiene cargada. Verificalo antes de tomar esta fecha.';

/** Fuera de Tierra del Fuego: la app no tiene cargada la reglamentación, así que no cita ninguna. */
export const AVISO_ELECTRONICA_DE_OTRA =
  'Notificación electrónica: la app no tiene cargada la regla de esa provincia que fija cuándo se tiene por notificada. Verificala antes de tomar esta fecha.';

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
  if (!fechaNotificacion) avisos.push('No se pudo leer la fecha de notificación.');
  const fechaEmision = fechaValida(ia.fecha_emision);

  const regla = REGLAS.find((r) => r.id === ia.regla_id) ?? null;
  if (!regla) avisos.push('Ningún plazo cargado encaja con seguridad. Elegilo vos o usá «Otro plazo».');

  if (ia.medio === 'electronica') avisos.push(AVISO_ELECTRONICA);
  if (txt(ia.observaciones)) avisos.push(`Observaciones de la lectura: ${txt(ia.observaciones)}`);

  const datos = [
    { etiqueta: 'Tribunal u organismo', valor: txt(ia.tribunal) },
    { etiqueta: 'Carátula', valor: txt(ia.caratula) },
    { etiqueta: 'Expediente', valor: txt(ia.numero_expediente) },
    { etiqueta: 'Destinatario', valor: txt(ia.destinatario) },
  ].filter((d) => d.valor);

  return {
    fechaNotificacion,
    fechaEmision,
    regla,
    fuero: regla?.fuero ?? null,
    electronica: ia.medio === 'electronica',
    datos,
    expediente: { caratula: txt(ia.caratula), numero: txt(ia.numero_expediente), organismo: txt(ia.tribunal) },
    queSeNotifica: txt(ia.que_se_notifica),
    plazoEnDocumento: txt(ia.plazo_en_documento),
    porQueRegla: regla ? txt(ia.por_que_regla) : '',
    fragmentos: Array.isArray(ia.fragmentos) ? ia.fragmentos.map(txt).filter(Boolean).slice(0, 6) : [],
    avisos: [...avisos, AVISO_FECHA, AVISO_COMUN],
  };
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
  return esDeTdf ? avisos : avisos.filter((a) => a !== AVISO_ELECTRONICA && a !== AVISO_COMUN);
}
