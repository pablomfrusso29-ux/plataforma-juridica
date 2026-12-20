import { FunctionsHttpError } from '@supabase/supabase-js';

import { hoyISO, sumarDias } from './fechas';
import { supabase } from './supabase';
import type {
  DatosExpediente,
  Entrevista,
  Expediente,
  Movimiento,
  Nota,
  Parte,
  Vencimiento,
  VencimientoConExpediente,
  RolParte,
  TipoAudioEntrevista,
  TipoMovimiento,
} from './tipos';

function o<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

// --- Agenda (Hoy) -----------------------------------------------------------

/** Vencimientos pendientes hasta dentro de 7 días, incluidos los atrasados. */
export async function agendaPendiente(): Promise<VencimientoConExpediente[]> {
  const hasta = sumarDias(hoyISO(), 7);
  return o(
    await supabase
      .from('vencimientos')
      .select('*, expedientes(id, caratula, numero, organismo, tipo)')
      .eq('cumplido', false)
      .lte('fecha', hasta)
      .order('fecha', { ascending: true }),
  );
}

// --- Expedientes ------------------------------------------------------------

export async function listarExpedientes(estado: 'activo' | 'archivado'): Promise<Expediente[]> {
  return o(
    await supabase
      .from('expedientes')
      .select('*')
      .eq('estado', estado)
      .order('updated_at', { ascending: false }),
  );
}

export async function obtenerExpediente(id: string): Promise<Expediente | null> {
  return o(await supabase.from('expedientes').select('*').eq('id', id).maybeSingle());
}

export async function crearExpediente(datos: DatosExpediente): Promise<Expediente> {
  return o(await supabase.from('expedientes').insert(datos).select().single());
}

export async function actualizarExpediente(
  id: string,
  datos: Partial<DatosExpediente> & { estado?: Expediente['estado'] },
): Promise<void> {
  o(await supabase.from('expedientes').update(datos).eq('id', id).select('id'));
}

/** Borra el expediente, todo lo que cuelga de él y sus archivos (adjuntos y audios). */
export async function borrarExpediente(id: string): Promise<void> {
  const adjuntos = o(await supabase.from('adjuntos').select('storage_path').eq('expediente_id', id));
  if (adjuntos.length > 0) {
    const r = await supabase.storage.from('adjuntos').remove(adjuntos.map((a) => a.storage_path));
    if (r.error) throw new Error(r.error.message);
  }
  const audios = o(await supabase.from('entrevistas').select('storage_path').eq('expediente_id', id));
  if (audios.length > 0) {
    const r = await supabase.storage.from('entrevistas').remove(audios.map((a) => a.storage_path));
    if (r.error) throw new Error(r.error.message);
  }
  o(await supabase.from('expedientes').delete().eq('id', id).select('id'));
}

// --- Detalle del expediente -------------------------------------------------

export type DetalleExpediente = {
  partes: Parte[];
  movimientos: Movimiento[];
  notas: Nota[];
  vencimientos: Vencimiento[];
};

export async function detalleExpediente(id: string): Promise<DetalleExpediente> {
  const [partes, movimientos, notas, vencimientos] = await Promise.all([
    supabase.from('partes').select('*').eq('expediente_id', id).order('created_at'),
    supabase
      .from('movimientos')
      .select('*, adjuntos(*)')
      .eq('expediente_id', id)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('notas')
      .select('*')
      .eq('expediente_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('vencimientos')
      .select('*')
      .eq('expediente_id', id)
      .order('cumplido')
      .order('fecha'),
  ]);
  return {
    partes: o(partes),
    movimientos: o(movimientos),
    notas: o(notas),
    vencimientos: o(vencimientos),
  };
}

export async function agregarParte(p: {
  expediente_id: string;
  nombre: string;
  rol: RolParte;
  es_cliente: boolean;
  detalle: string | null;
}) {
  o(await supabase.from('partes').insert(p).select('id'));
}

export async function borrarParte(id: string) {
  o(await supabase.from('partes').delete().eq('id', id).select('id'));
}

export async function agregarMovimiento(m: {
  expediente_id: string;
  fecha: string;
  tipo: TipoMovimiento;
  titulo: string;
  descripcion: string | null;
}): Promise<Movimiento> {
  const mov = o<Movimiento>(await supabase.from('movimientos').insert(m).select().single());
  // Que el expediente suba en la lista de "recientes".
  await supabase.from('expedientes').update({ updated_at: new Date().toISOString() }).eq('id', m.expediente_id);
  return mov;
}

export async function borrarMovimiento(mov: Movimiento) {
  const rutas = (mov.adjuntos ?? []).map((a) => a.storage_path);
  if (rutas.length > 0) {
    const r = await supabase.storage.from('adjuntos').remove(rutas);
    if (r.error) throw new Error(r.error.message);
  }
  o(await supabase.from('movimientos').delete().eq('id', mov.id).select('id'));
}

export async function agregarNota(expediente_id: string, texto: string) {
  o(await supabase.from('notas').insert({ expediente_id, texto }).select('id'));
}

export async function borrarNota(id: string) {
  o(await supabase.from('notas').delete().eq('id', id).select('id'));
}

export async function agregarVencimiento(v: {
  expediente_id: string;
  titulo: string;
  fecha: string;
  movimiento_id?: string | null;
}) {
  o(await supabase.from('vencimientos').insert({ ...v, origen: 'manual' }).select('id'));
}

/** Vencimiento calculado por el motor de plazos: la base exige la norma. */
export async function agregarVencimientoCalculado(v: {
  expediente_id: string;
  titulo: string;
  fecha: string;
  plazo_dias: number;
  tipo_dias: 'habiles_judiciales' | 'habiles_administrativos';
  norma: string;
}) {
  o(await supabase.from('vencimientos').insert({ ...v, origen: 'calculado' }).select('id'));
}

export async function marcarVencimiento(id: string, cumplido: boolean) {
  o(await supabase.from('vencimientos').update({ cumplido }).eq('id', id).select('id'));
}

export async function borrarVencimiento(id: string) {
  o(await supabase.from('vencimientos').delete().eq('id', id).select('id'));
}

// --- Adjuntos ---------------------------------------------------------------

function nombreSeguro(nombre: string) {
  return nombre.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-120);
}

export async function subirAdjunto(args: {
  userId: string;
  expedienteId: string;
  movimientoId: string;
  uri: string;
  nombre: string;
  mime: string | null;
}) {
  const ruta = `${args.userId}/${args.expedienteId}/${Date.now()}-${nombreSeguro(args.nombre)}`;
  const cuerpo = await (await fetch(args.uri)).arrayBuffer();
  const subida = await supabase.storage.from('adjuntos').upload(ruta, cuerpo, {
    contentType: args.mime ?? 'application/octet-stream',
  });
  if (subida.error) throw new Error(subida.error.message);
  const r = await supabase
    .from('adjuntos')
    .insert({
      expediente_id: args.expedienteId,
      movimiento_id: args.movimientoId,
      storage_path: ruta,
      nombre: args.nombre,
      mime: args.mime,
      tamano_bytes: cuerpo.byteLength,
    })
    .select('id');
  if (r.error) {
    // No dejar archivos huérfanos si falla el registro.
    await supabase.storage.from('adjuntos').remove([ruta]);
    throw new Error(r.error.message);
  }
}

/** Enlace temporal (10 minutos) para abrir un adjunto privado. */
export async function enlaceAdjunto(ruta: string): Promise<string> {
  const r = await supabase.storage.from('adjuntos').createSignedUrl(ruta, 600);
  if (r.error) throw new Error(r.error.message);
  return r.data.signedUrl;
}

// --- Entrevistas ------------------------------------------------------------

/** Tamaño máximo de audio: 50 MB (límite del bucket en el plan gratuito de Supabase). */
export const MAX_BYTES_AUDIO = 50 * 1024 * 1024;

const COLUMNAS_LISTA =
  'id, expediente_id, titulo, fecha_entrevista, tipo_audio, consentimiento_cliente, consentimiento_fecha, ' +
  'consentimiento_registrado_at, storage_path, nombre_archivo, mime, tamano_bytes, duracion_segundos, estado, ' +
  'error_mensaje, transcripcion, proveedor, modelo, transcripcion_iniciada_at, transcripta_at, apuntes, resumen, ' +
  'resumen_estado, resumen_error, resumen_modelo, resumen_iniciado_at, resumido_at, created_at';

export async function listarEntrevistas(expedienteId: string): Promise<Entrevista[]> {
  return o(
    await supabase
      .from('entrevistas')
      .select(COLUMNAS_LISTA)
      .eq('expediente_id', expedienteId)
      .order('fecha_entrevista', { ascending: false })
      .order('created_at', { ascending: false }),
  ) as unknown as Entrevista[];
}

export async function obtenerEntrevista(id: string): Promise<Entrevista | null> {
  return o(await supabase.from('entrevistas').select('*').eq('id', id).maybeSingle());
}

const MIME_POR_EXTENSION: Record<string, string> = {
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  webm: 'audio/webm',
  flac: 'audio/flac',
  amr: 'audio/amr',
  '3gp': 'audio/3gpp',
};

/** Tipo de audio a partir del que informa el sistema o de la extensión del archivo. */
export function mimeDeAudio(nombre: string, mime: string | null): string | null {
  if (mime?.startsWith('audio/')) return mime;
  const ext = nombre.split('.').pop()?.toLowerCase() ?? '';
  return MIME_POR_EXTENSION[ext] ?? null;
}

/**
 * Sube el audio, registra la entrevista con el consentimiento del cliente y
 * pide la transcripción al servidor. Devuelve el id de la entrevista aunque
 * el pedido de transcripción falle (se puede reintentar desde la ficha).
 */
export async function subirEntrevista(args: {
  userId: string;
  expedienteId: string;
  uri: string;
  nombre: string;
  mime: string;
  titulo: string;
  fechaEntrevista: string;
  tipoAudio: TipoAudioEntrevista;
  consentimientoFecha: string;
}): Promise<{ id: string; errorTranscripcion: string | null }> {
  const ruta = `${args.userId}/${args.expedienteId}/${Date.now()}-${nombreSeguro(args.nombre)}`;
  const cuerpo = await (await fetch(args.uri)).arrayBuffer();
  if (cuerpo.byteLength > MAX_BYTES_AUDIO) {
    throw new Error('El audio pesa más de 50 MB. Probá exportarlo en m4a o mp3 con menor calidad.');
  }
  const subida = await supabase.storage.from('entrevistas').upload(ruta, cuerpo, { contentType: args.mime });
  if (subida.error) throw new Error(subida.error.message);
  const r = await supabase
    .from('entrevistas')
    .insert({
      expediente_id: args.expedienteId,
      titulo: args.titulo,
      fecha_entrevista: args.fechaEntrevista,
      tipo_audio: args.tipoAudio,
      consentimiento_cliente: true,
      consentimiento_fecha: args.consentimientoFecha,
      storage_path: ruta,
      nombre_archivo: args.nombre,
      mime: args.mime,
      tamano_bytes: cuerpo.byteLength,
    })
    .select('id')
    .single();
  if (r.error) {
    await supabase.storage.from('entrevistas').remove([ruta]);
    throw new Error(r.error.message);
  }
  let errorTranscripcion: string | null = null;
  try {
    await transcribirEntrevista(r.data.id);
  } catch (e) {
    errorTranscripcion = e instanceof Error ? e.message : String(e);
  }
  return { id: r.data.id, errorTranscripcion };
}

/** Pide al servidor que transcriba (o reintente) una entrevista. */
export async function transcribirEntrevista(id: string): Promise<void> {
  await llamarServidor({ entrevista_id: id });
}

/** Pide al servidor que (re)genere el resumen con IA de una entrevista ya transcripta. */
export async function resumirEntrevista(id: string): Promise<void> {
  await llamarServidor({ entrevista_id: id, accion: 'resumir' });
}

async function llamarServidor(body: Record<string, string>): Promise<void> {
  const { error } = await supabase.functions.invoke('transcribir-entrevista', { body });
  if (!error) return;
  if (error instanceof FunctionsHttpError) {
    try {
      const cuerpo = await error.context.json();
      if (cuerpo?.error) throw new Error(cuerpo.error);
    } catch (e) {
      if (e instanceof Error && e.message) throw e;
    }
  }
  throw new Error('No se pudo comunicar con el servidor. Revisá la conexión y probá de nuevo.');
}

export async function guardarEntrevista(
  id: string,
  datos: Partial<Pick<Entrevista, 'titulo' | 'fecha_entrevista' | 'apuntes' | 'transcripcion' | 'resumen'>>,
) {
  o(await supabase.from('entrevistas').update(datos).eq('id', id).select('id'));
}

/** Borra la entrevista y su audio. */
export async function borrarEntrevista(e: Pick<Entrevista, 'id' | 'storage_path'>) {
  const r = await supabase.storage.from('entrevistas').remove([e.storage_path]);
  if (r.error) throw new Error(r.error.message);
  o(await supabase.from('entrevistas').delete().eq('id', e.id).select('id'));
}

/** Enlace temporal (10 minutos) para escuchar el audio privado. */
export async function enlaceAudio(ruta: string): Promise<string> {
  const r = await supabase.storage.from('entrevistas').createSignedUrl(ruta, 600);
  if (r.error) throw new Error(r.error.message);
  return r.data.signedUrl;
}
