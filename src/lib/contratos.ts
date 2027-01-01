// Lo que mandó el cliente y la revisión de su contrato: la tabla `contratos` y
// la función revisar-contrato. Los tipos y las reglas están en _shared/contrato.ts.
import type { CambiosDelContrato, DatosDelContrato, Lectura, Revision } from '../../supabase/functions/_shared/contrato';
import { MIME_WORD } from '../../supabase/functions/_shared/word';

import { actualizarConsulta, llamarServidor, listarDocumentos, listarEntrevistas, MAX_BYTES_AUDIO, MAX_BYTES_DOCUMENTO, mimeDeAudio, subirDocumento, subirEntrevista } from './datos';
import { consultaVacia } from './empezar-caso';
import { hoyISO } from './fechas';
import { supabase } from './supabase';

export type Contrato = {
  consulta_id: string;
  estado: 'leyendo' | 'leido' | 'revisando' | 'listo' | 'error';
  error: string | null;
  iniciado_at: string;
  lectura: Lectura | null;
  datos: DatosDelContrato | null;
  revision: Revision | null;
  cambios: CambiosDelContrato;
};

export async function obtenerContrato(consultaId: string) {
  const [q, documentos, audios] = await Promise.all([
    supabase.from('consultas').select('id, titulo, relato, clientes(id, nombre, telefono), contratos(consulta_id, estado, error, iniciado_at, lectura, datos, revision, cambios)').eq('id', consultaId).maybeSingle(),
    listarDocumentos(consultaId),
    listarEntrevistas({ consultaId }),
  ]);
  if (q.error) throw new Error(q.error.message);
  if (!q.data) return null;
  const { clientes, contratos, ...consulta } = q.data as unknown as {
    id: string;
    titulo: string;
    relato: string | null;
    clientes: { id: string; nombre: string; telefono: string | null };
    contratos: Contrato | null;
  };
  return { consulta, cliente: clientes, contrato: contratos, documentos, audios };
}

/** El servidor corta a los 400 segundos: pasado esto ya no va a contestar. */
export const seCorto = (c: Pick<Contrato, 'estado' | 'iniciado_at'>, ahora = Date.now()) => (c.estado === 'leyendo' || c.estado === 'revisando') && ahora - Date.parse(c.iniciado_at) > 7.5 * 60_000;

export const leerLoQueMando = (consultaId: string) => llamarServidor({ consulta_id: consultaId, accion: 'leer' }, 'revisar-contrato');

export async function revisarContrato(consultaId: string, d: DatosDelContrato) {
  await llamarServidor({ consulta_id: consultaId, accion: 'revisar', ...d }, 'revisar-contrato');
  await actualizarConsulta(consultaId, { titulo: d.tipo ? `Contrato: ${d.tipo}` : 'Contrato para revisar' });
}

export async function guardarCambiosDelContrato(consultaId: string, cambios: CambiosDelContrato) {
  const r = await supabase.from('contratos').update({ cambios }).eq('consulta_id', consultaId).select('consulta_id');
  if (r.error || !r.data.length) throw new Error(r.error?.message ?? 'No se pudo guardar.');
}

/** Lo cargado queda en la consulta: el recorrido del caso lo encuentra ahí. */
export async function seguirComoCaso(consultaId: string) {
  const r = await supabase.from('contratos').delete().eq('consulta_id', consultaId);
  if (r.error) throw new Error(r.error.message);
}

// --- Los archivos que mandó ----------------------------------------------------------

export type ArchivoDelCliente = { uri: string; nombre: string; mime: string; clase: 'audio' | 'papel' };

const MIME_DE_PAPEL: Record<string, string> = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', docx: MIME_WORD };

/** Lo que se puede elegir. Los .doc también, para explicar qué hacer con ellos. */
export const TIPOS_DE_PAPEL = ['application/pdf', 'image/jpeg', 'image/png', MIME_WORD, 'application/msword'];

/** El archivo listo para subir, o por qué no se puede. */
export function clasificarArchivo(a: { uri: string; name: string; mimeType?: string | null; size?: number | null }): ArchivoDelCliente | string {
  const mime = (a.mimeType ?? '').toLowerCase();
  const extension = a.name.toLowerCase().split('.').pop() ?? '';
  const papel = Object.values(MIME_DE_PAPEL).includes(mime) ? mime : MIME_DE_PAPEL[extension];
  if (papel) return (a.size ?? 0) > MAX_BYTES_DOCUMENTO ? `«${a.name}» pesa más de 20 MB.` : { uri: a.uri, nombre: a.name, mime: papel, clase: 'papel' };
  if (extension === 'doc' || mime === 'application/msword') return `«${a.name}» es un Word de una versión vieja. Abrilo, guardalo como .docx y subilo.`;
  const audio = mimeDeAudio(a.name, mime || null);
  if (audio) return (a.size ?? 0) > MAX_BYTES_AUDIO ? `«${a.name}» pesa más de 50 MB.` : { uri: a.uri, nombre: a.name, mime: audio, clase: 'audio' };
  return `«${a.name}»: se pueden cargar audios, PDF, Word y fotos en JPG o PNG.`;
}

/**
 * Sube lo que mandó y pide que se lea. `avance` avisa cada archivo que ya
 * subió, para no repetirlo si después algo falla.
 */
export async function cargarLoQueMando(d: {
  userId: string;
  clienteId: string;
  consultaId: string | null;
  archivos: ArchivoDelCliente[];
  mensaje: string;
  avance: (consultaId: string, subido: ArchivoDelCliente | null) => void;
}): Promise<string> {
  const id = d.consultaId ?? (await consultaVacia(d.clienteId));
  d.avance(id, null);
  const { userId } = d;
  if (d.mensaje.trim()) {
    const r = await supabase.from('consultas').select('relato').eq('id', id).single();
    if (r.error) throw new Error(r.error.message);
    const antes = r.data.relato?.trim() ?? '';
    if (!antes.includes(d.mensaje.trim())) await actualizarConsulta(id, { relato: [antes, d.mensaje.trim()].filter(Boolean).join('\n\n') });
  }
  const hoy = hoyISO();
  for (const a of d.archivos) {
    if (a.clase === 'papel') await subirDocumento({ userId, consultaId: id, uri: a.uri, nombre: a.nombre, mime: a.mime });
    else {
      await subirEntrevista({ userId, consultaId: id, uri: a.uri, nombre: a.nombre, mime: a.mime, titulo: 'Audio del cliente', fechaEntrevista: hoy, tipoAudio: 'audio_cliente', consentimientoFecha: hoy, conResumen: false });
    }
    d.avance(id, a);
  }
  await leerLoQueMando(id);
  return id;
}
