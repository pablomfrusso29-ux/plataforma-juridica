// «Falta este» contra la base: buscar en la Biblioteca, subir y leer el PDF,
// sumarlo al análisis o anotarlo como pendiente de conseguir.

import { FunctionsHttpError } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

import type { LecturaDeFuente } from '../../supabase/functions/_shared/fuente-propia';

import { todasLasNormas } from './biblioteca';
import type { ArchivoCompartido } from './compartido';
import { useCopiaDelFallo, type CopiaDelFallo } from './copiaFallo';
import { nombreSeguro } from './datos';
import { CCYC, expedienteEn, type ClaseFaltante, type Faltante, type Hallada, type NormaElegible, type PosicionFaltante } from './faltaEste';
import { buscarFallos } from './fallos';
import { formatoCorto } from './fechas';
import { supabase } from './supabase';
import type { FuenteProblema } from './tipos';

const DEPOSITO = 'mis-fuentes';
const MAX_BYTES = 20 * 1024 * 1024;

/** Null si la base todavía no tiene la migración: el botón no aparece. */
export async function listarFaltantes(problemaId: string): Promise<Faltante[] | null> {
  const r = await supabase
    .from('analisis_faltantes')
    .select('id, problema_id, reclamo, clase, posicion, estado, problema_fuente_id, titulo, organismo, fecha, identificador, nota')
    .eq('problema_id', problemaId)
    .order('created_at');
  return r.error ? null : (r.data as Faltante[]);
}

const miId = async () => {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('La sesión se cerró. Volvé a ingresar.');
  return data.session.user.id;
};

const comoFallo = (f: { id: string; caratula: string; tribunal: string; fecha: string }, extracto: string | null, pagina: number | null): Hallada => ({
  via: 'biblioteca',
  fuente_tipo: 'fallo',
  fuente_id: f.id,
  titulo: f.caratula,
  detalle: [f.tribunal, formatoCorto(f.fecha)].join(' · '),
  extracto,
  pagina,
});

/** Por carátula, expediente o palabras: los de la Biblioteca y los que el abogado ya había subido. */
export async function buscarFalloFaltante(texto: string): Promise<Hallada[]> {
  const q = texto.trim();
  const patron = (t: string) => `%${t.replace(/[%_\\]/g, '\\$&')}%`;
  const expediente = expedienteEn(q);
  const [porTexto, porExpediente, propias] = await Promise.all([
    buscarFallos(q, null, null),
    expediente ? supabase.from('fallos_prueba').select('id, caratula, tribunal, fecha').ilike('expediente', patron(expediente)).limit(10) : null,
    supabase
      .from('fuentes')
      .select('id, titulo, organismo, fecha')
      .eq('user_id', await miId())
      .eq('tipo', 'fallo')
      .ilike(expediente ? 'identificador' : 'titulo', patron(expediente ?? q))
      .limit(10),
  ]);
  const error = porExpediente?.error ?? propias.error;
  if (error) throw new Error(error.message);
  const deExpediente = (porExpediente?.data ?? []) as Parameters<typeof comoFallo>[0][];
  return [
    ...(propias.data as { id: string; titulo: string; organismo: string | null; fecha: string | null }[]).map((f): Hallada => ({
      via: 'propia',
      fuente_tipo: 'propia',
      fuente_id: f.id,
      titulo: f.titulo,
      detalle: [f.organismo, formatoCorto(f.fecha), 'En «Mis fuentes»'].filter(Boolean).join(' · '),
      extracto: null,
      pagina: null,
    })),
    ...deExpediente.map((f) => comoFallo(f, null, null)),
    ...porTexto.filter((f) => !deExpediente.some((x) => x.id === f.id)).map((f) => comoFallo(f, f.extracto, f.pagina)),
  ].slice(0, 20);
}

let normas: Promise<NormaElegible[]> | null = null;
/** La lista de leyes para elegir. Se pide una vez. */
export function normasParaElegir(): Promise<NormaElegible[]> {
  normas ??= todasLasNormas<NormaElegible>('id, titulo, ambito').catch((e) => {
    normas = null;
    throw e;
  });
  return normas;
}

/** El artículo de esa ley con su texto, o null si no está cargado. */
export async function buscarArticuloFaltante(n: NormaElegible, numero: string): Promise<Hallada | null> {
  if (n.id === CCYC.id) {
    if (!/^\d+$/.test(numero)) return null;
    const r = await supabase.from('ccyc_articulos').select('articulo, epigrafe, texto').eq('articulo', Number(numero)).maybeSingle();
    if (r.error) throw new Error(r.error.message);
    if (!r.data) return null;
    const a = r.data as { articulo: number; epigrafe: string | null; texto: string };
    return { via: 'biblioteca', fuente_tipo: 'ccyc', fuente_id: String(a.articulo), titulo: `CCyC, art. ${a.articulo}${a.epigrafe ? `. ${a.epigrafe}` : ''}`, detalle: n.titulo, extracto: a.texto, pagina: null };
  }
  const r = await supabase
    .from('biblioteca_articulos')
    .select('id, numero, epigrafe, texto_vigente')
    .eq('norma_id', n.id)
    .ilike('numero', numero.replace(/[%_\\]/g, '\\$&'))
    .order('orden')
    .limit(1);
  if (r.error) throw new Error(r.error.message);
  const a = (r.data as { id: string; numero: string; epigrafe: string | null; texto_vigente: string | null }[])[0];
  if (!a) return null;
  return { via: 'biblioteca', fuente_tipo: 'articulo', fuente_id: a.id, titulo: `${n.titulo}, art. ${a.numero}${a.epigrafe ? `. ${a.epigrafe}` : ''}`, detalle: n.ambito ?? '', extracto: a.texto_vigente, pagina: null };
}

// --- El PDF propio ---------------------------------------------------------------

/** Sube el PDF a la carpeta privada de la cuenta. Devuelve su ruta. */
export async function subirPdf(a: ArchivoCompartido): Promise<string> {
  const cuerpo = await (await fetch(a.uri)).arrayBuffer();
  if (cuerpo.byteLength > MAX_BYTES) throw new Error('El PDF pesa más de 20 MB.');
  // El nombre o el tipo pueden mentir: un PDF empieza con %PDF.
  if (!new TextDecoder('latin1').decode(cuerpo.slice(0, 1024)).includes('%PDF')) throw new Error('Ese archivo no es un PDF.');
  const ruta = `${await miId()}/${Date.now()}-${nombreSeguro(a.name)}`;
  const r = await supabase.storage.from(DEPOSITO).upload(ruta, cuerpo, { contentType: 'application/pdf' });
  if (r.error) throw new Error(r.error.message);
  return ruta;
}

export const borrarPdf = (ruta: string) => supabase.storage.from(DEPOSITO).remove([ruta]);

export async function enlaceDelPdf(ruta: string): Promise<string> {
  const r = await supabase.storage.from(DEPOSITO).createSignedUrl(ruta, 600);
  if (r.error) throw new Error('No se pudo abrir el PDF. Lo ve solo la cuenta que lo subió.');
  return r.data.signedUrl;
}

/** La IA propone los datos de la cita. Si no puede, se completan a mano. */
export async function leerPdf(d: { archivo: string; clase: ClaseFaltante; problemaId: string; reclamo: string | null; articulo: string }): Promise<LecturaDeFuente> {
  const { data, error } = await supabase.functions.invoke('leer-fuente', {
    body: { archivo: d.archivo, clase: d.clase, problema_id: d.problemaId, reclamo: d.reclamo ?? '', articulo: d.articulo },
  });
  if (!error && data?.lectura) return data.lectura as LecturaDeFuente;
  const motivo = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
  throw new Error(motivo?.error ?? 'No se pudo leer el PDF. Completá los datos a mano.');
}

/** El PDF de una fuente de «Mis fuentes», si lo tiene y es de esta cuenta. */
export function usePdfPropio(f: Pick<FuenteProblema, 'origen' | 'fuente_id'>): CopiaDelFallo {
  const id = f.origen === 'propia' ? f.fuente_id : null;
  const [hallado, setHallado] = useState<{ id: string; archivo: string | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let vigente = true;
    supabase
      .from('fuentes')
      .select('archivo')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => vigente && setHallado({ id, archivo: (data as { archivo: string | null } | null)?.archivo ?? null }));
    return () => {
      vigente = false;
    };
  }, [id]);
  const mio = hallado && hallado.id === id ? hallado : null;
  const copia = useCopiaDelFallo(mio?.archivo ?? null, DEPOSITO);
  return { cargando: (!!id && !mio) || copia.cargando, url: copia.url };
}

// --- Sumar, anotar y quitar --------------------------------------------------------

export type ParaSumar = {
  /** Un pendiente que ahora se consiguió. */
  id?: string;
  clase: ClaseFaltante;
  posicion: PosicionFaltante;
  reclamo: string | null;
  nota: string;
} & (
  | Pick<Hallada, 'via' | 'fuente_tipo' | 'fuente_id' | 'pagina'>
  | { via: 'pdf'; archivo: string; titulo: string; organismo: string; fecha: string | null; identificador: string; regla: string; con_pasaje: boolean }
  /** Pendiente de conseguir: no se puede citar. */
  | { via: null; titulo: string; organismo: string; fecha: string | null; identificador: string }
);

export async function sumarFaltante(problemaId: string, d: ParaSumar) {
  const r = await supabase.rpc('sumar_faltante', { p_problema_id: problemaId, p_datos: d });
  if (r.error) throw new Error(r.error.message);
}

export async function quitarFaltante(id: string) {
  const r = await supabase.rpc('quitar_faltante', { p_id: id });
  if (r.error) throw new Error(r.error.message);
}
