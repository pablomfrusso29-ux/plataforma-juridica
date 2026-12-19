import { hoyISO, sumarDias } from './fechas';
import { supabase } from './supabase';
import type {
  DatosExpediente,
  Expediente,
  Movimiento,
  Nota,
  Parte,
  Vencimiento,
  VencimientoConExpediente,
  RolParte,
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

/** Borra el expediente, todo lo que cuelga de él y sus archivos. */
export async function borrarExpediente(id: string): Promise<void> {
  const adjuntos = o(await supabase.from('adjuntos').select('storage_path').eq('expediente_id', id));
  if (adjuntos.length > 0) {
    const r = await supabase.storage.from('adjuntos').remove(adjuntos.map((a) => a.storage_path));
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
