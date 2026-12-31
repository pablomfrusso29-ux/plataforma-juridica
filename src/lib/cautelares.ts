// «Contestar la cautelar con IA»: la tabla `cautelares` y la función
// contestar-cautelar. Los tipos y las reglas están en _shared/cautelar.ts.
import type { CambiosDeCautelar, EscritoDeCautelar, LecturaDeCautelar, MapaDeCautelar } from '../../supabase/functions/_shared/cautelar';

import {
  consultaDelCaso,
  crearConsultaParaAnalizar,
  datosParaEscrito,
  detalleExpediente,
  enlaceAdjunto,
  guardarEscrito,
  listarDocumentos,
  llamarServidor,
  misDatos,
  MIMES_DOCUMENTO,
  obtenerExpediente,
  subirDocumento,
} from './datos';
import { CAMPOS_COMUNES, conEncabezado, MODELOS } from './escritos/modelos';
import { rellenar } from './escritos/rellenar';
import { supabase } from './supabase';
import type { Adjunto, Expediente } from './tipos';

export const MODELO_CAUTELAR = 'contesta-cautelar';

/** Dónde funciona: el servidor lo vuelve a controlar. En los demás queda la plantilla. */
export const conCautelarIA = (e: Pick<Expediente, 'tipo' | 'jurisdiccion' | 'rol_cliente'>) => e.tipo === 'judicial' && e.jurisdiccion === 'tdf' && e.rol_cliente !== 'actora';

export type Cautelar = {
  consulta_id: string;
  estado: 'leyendo' | 'leido' | 'analizando' | 'analizado' | 'redactando' | 'listo' | 'error';
  error: string | null;
  iniciado_at: string;
  lectura: LecturaDeCautelar | null;
  partes: string[] | null;
  notificado: string | null;
  mapa: MapaDeCautelar | null;
  fuentes: { cita: string }[] | null;
  cambios: CambiosDeCautelar;
  escrito: EscritoDeCautelar | null;
  escrito_id: string | null;
};

export async function obtenerCautelar(expedienteId: string, casoId: string) {
  const [expediente, detalle, fila] = await Promise.all([
    obtenerExpediente(expedienteId),
    detalleExpediente(expedienteId),
    supabase.from('cautelares').select('consulta_id, estado, error, iniciado_at, lectura, partes, notificado, mapa, fuentes, cambios, escrito, escrito_id').eq('expediente_id', expedienteId).maybeSingle(),
  ]);
  if (fila.error) throw new Error(fila.error.message);
  const cautelar = fila.data as Cautelar | null;
  const consultaId = cautelar?.consulta_id ?? (await consultaDelCaso(casoId))?.id ?? null;
  const documentos = consultaId ? await listarDocumentos(consultaId) : [];
  // Lo que ya está en el expediente no se vuelve a pedir: se ofrece para usarlo.
  const ya = new Set(documentos.map((d) => d.nombre));
  const adjuntos = detalle.movimientos.flatMap((m) => m.adjuntos ?? []).filter((a) => MIMES_DOCUMENTO.includes(a.mime ?? '') && !ya.has(a.nombre));
  return { expediente, vencimientos: detalle.vencimientos, cautelar, consultaId, documentos, adjuntos };
}

/** El servidor corta a los 400 segundos: pasado esto ya no va a contestar. */
export const seCorto = (c: Pick<Cautelar, 'estado' | 'iniciado_at'>, ahora = Date.now()) => trabajando(c) && ahora - Date.parse(c.iniciado_at) > 7.5 * 60_000;
export const trabajando = (c: Pick<Cautelar, 'estado'>) => ['leyendo', 'analizando', 'redactando'].includes(c.estado);

/** Los papeles van a la consulta del caso: cuando corran traslado de la demanda ya están ahí. */
export async function papelesDeLaCautelar(d: { clienteId: string; casoId: string; consultaId: string | null }): Promise<string> {
  return d.consultaId ?? (await crearConsultaParaAnalizar({ cliente_id: d.clienteId, caso_id: d.casoId, titulo: 'Contestar la medida cautelar', relato: null })).id;
}

/** Copia los que ya están en el expediente y pide que se lea todo. */
export async function leerPapeles(d: { userId: string; expedienteId: string; consultaId: string; adjuntos: Adjunto[] }) {
  for (const a of d.adjuntos) await subirDocumento({ userId: d.userId, consultaId: d.consultaId, uri: await enlaceAdjunto(a.storage_path), nombre: a.nombre, mime: a.mime! });
  await llamarServidor({ accion: 'leer', expediente_id: d.expedienteId, consulta_id: d.consultaId }, 'contestar-cautelar');
}

export async function analizarCautelar(d: { userId: string; expedienteId: string; partes: string[]; notificado: string | null }) {
  // Quién firma sale del perfil: la IA lo necesita para mirar si aparece en los papeles.
  const { nombre } = await misDatos(d.userId);
  await llamarServidor({ accion: 'analizar', expediente_id: d.expedienteId, partes: d.partes, notificado: d.notificado ?? '', firma: nombre ?? '' }, 'contestar-cautelar');
}

export const redactarCautelar = (expedienteId: string) => llamarServidor({ accion: 'redactar', expediente_id: expedienteId }, 'contestar-cautelar');

export async function guardarCambiosDeCautelar(expedienteId: string, cambios: CambiosDeCautelar) {
  const r = await supabase.from('cautelares').update({ cambios }).eq('expediente_id', expedienteId).select('expediente_id');
  if (r.error || !r.data.length) throw new Error(r.error?.message ?? 'No se pudo guardar.');
}

/** Guarda el escrito con los demás del expediente, con el encabezado y los datos ya cargados. Devuelve su id. */
export async function guardarEscritoDeCautelar(d: { userId: string; expediente: Expediente; cautelar: Cautelar }): Promise<string> {
  if (d.cautelar.escrito_id) return d.cautelar.escrito_id;
  const modelo = MODELOS.find((m) => m.id === MODELO_CAUTELAR)!;
  const escrito = d.cautelar.escrito!;
  const valores = await datosParaEscrito(d.expediente.id, d.userId);
  const armado = rellenar(conEncabezado(modelo, escrito), valores, Object.fromEntries(CAMPOS_COMUNES.map((c) => [c.clave, c.etiqueta])));
  const id = await guardarEscrito({
    caso_id: d.expediente.caso_id,
    expediente_id: d.expediente.id,
    modelo: modelo.id,
    titulo: modelo.titulo,
    sumilla: armado.sumilla,
    cuerpo: armado.cuerpo,
    valores: { ...valores, avisos_ia: escrito.avisos.map((a) => a.replace(/\s+/g, ' ')).join('\n') },
  });
  const r = await supabase.from('cautelares').update({ escrito_id: id }).eq('expediente_id', d.expediente.id);
  if (r.error) throw new Error(r.error.message);
  return id;
}
