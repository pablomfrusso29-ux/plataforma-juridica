import { FunctionsHttpError } from '@supabase/supabase-js';

import type { CasoParaAvisar } from './avisosCliente';
import type { CaducidadParaAviso, VencimientoParaAviso } from './avisos/plan';
import { leerCaratula } from './cedula/expediente';
import type { VencimientoPropuesto } from './cedula/flujo';
import { aBase64, interpretarLectura, MAX_BYTES_CEDULA, mimeDeCedula, type LecturaIA } from './cedula/lectura';
import { reglasParaLeer } from './cedula/provincias';
import { archivosDeLaCedula } from './kayen/enlace';
import type { MovimientoDeCaso } from './caso';
import type { ClienteDeLista } from './clientes';
import type { CambiosDelCuadro } from '../../supabase/functions/_shared/cuadro';
import type { CambiosDeLaHoja, HojaProblema } from './hoja-cliente';
import { etapaDelPaso, type Guia } from './etapas';
import { hoyISO, sumarDias } from './fechas';
import { juntar } from './juntar-problemas';
import { PREGUNTA_LIQUIDACION } from './liquidacion';
import { presentacionSugerida } from './escritos/bloques';
import { gastosParaLaDemanda } from './estimado';
import type { DatosDelEscrito } from './escritos/completar';
import { conDato, type DatosGuardados } from './escritos/datos-guardados';
import { copiasDe, juntarRepetidos, type VencimientoUnido } from './ficha-expediente';
import { conRecibido, papelesDelCaso, papelSegunElNombre } from './papeles-traidos';
import type { ParaAgendar } from './que-hacer';
import { documentosDelProblema } from './recorrido';
import type { AvisoPortal } from './portales/avisos';
import type { Jurisdiccion } from './portales/portales';
import { interpretarProveido, type ProveidoPropuesto } from './proveido/proveido';
import type { ProveidoIA } from '../../supabase/functions/_shared/proveido';
import { interpretarMovimiento, type MovimientoIA, type MovimientoPropuesto } from './kayen/movimiento';
import type { AcuerdoHonorarios, Cobro, RegistroTiempo } from './honorarios';
import type { CambioDePaso, EnSeguimiento, JuicioSeguido } from './seguimiento';
import { tienePlazos } from './plazos/jurisdicciones';
import { calcularCaducidad, valoresParaEscrito, type EstadoCaducidad, type TipoProceso } from './plazos/caducidad';
import { conPedidoSinIA } from './pedidoSinIA';
import { conTestigos } from '../../supabase/functions/_shared/preguntas';
import { sesionCerrada, supabase } from './supabase';
import { NOMBRE_ROL } from './tipos';
import type {
  AvisoCliente,
  Caso,
  Cliente,
  ClienteConCasos,
  DatosCaso,
  DatosCliente,
  DatosExpediente,
  EtapaCaso,
  ResultadoCaso,
  Consulta,
  CuadroProblema,
  DocumentoConsulta,
  EscritoProblema,
  LecturaDelEscrito,
  MensajeDialogo,
  Argumento,
  CampoSugerido,
  CargaRespuestas,
  FuenteProblema,
  PapelFuente,
  PedidoArgumentos,
  TextosArgumento,
  FuentePorVoces,
  MarcaDeFuente,
  VozDeProblema,
  VozPropuesta,
  DatosFuente,
  Fuente,
  FuenteEncontrada,
  MedioAviso,
  OrigenRespuesta,
  ModeloAnalisis,
  Problema,
  RespuestaProblema,
  Tarea,
  Entrevista,
  Expediente,
  Movimiento,
  Nota,
  Parte,
  PausaExpediente,
  Presentacion,
  SeguimientoVencimiento,
  Vencimiento,
  VencimientoConCaso,
  RolParte,
  TipoAudioEntrevista,
  TipoMovimiento,
} from './tipos';

function o<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

// --- Agenda (Hoy) -----------------------------------------------------------

/** Todos los vencimientos pendientes, incluidos los atrasados: para Hoy y el calendario. */
export async function agendaPendiente(): Promise<(VencimientoConCaso & Pick<VencimientoUnido, 'copias'>)[]> {
  const [filas, anotado] = await Promise.all([
    supabase
      .from('vencimientos')
      .select('*, casos(id, titulo, cliente_id, clientes(nombre)), expedientes(id, caratula, numero, organismo, tipo)')
      .eq('cumplido', false)
      .order('fecha', { ascending: true }),
    seguimientos(),
  ]);
  return juntarRepetidos(conSeguimiento(o<VencimientoConCaso[]>(filas), anotado));
}

/**
 * El seguimiento de esos vencimientos, o el de todos los pendientes. Null si la
 * base todavía no tiene la migración: la app sigue igual, sin esa parte.
 */
async function seguimientos(ids?: string[]): Promise<SeguimientoVencimiento[] | null> {
  if (ids?.length === 0) return [];
  const campos = 'id, vencimiento_id, estado, fecha, detalle, created_at';
  const r = ids
    ? await supabase.from('vencimiento_seguimiento').select(campos).in('vencimiento_id', ids)
    : await supabase.from('vencimiento_seguimiento').select(`${campos}, vencimientos!inner(cumplido)`).eq('vencimientos.cumplido', false);
  if (r.error?.code === 'PGRST205' || r.error?.code === '42P01') return null;
  return o<SeguimientoVencimiento[]>(r as { data: SeguimientoVencimiento[] | null; error: { message: string } | null });
}

const conSeguimiento = <T extends Vencimiento>(l: T[], s: SeguimientoVencimiento[] | null): T[] =>
  s ? l.map((v) => ({ ...v, seguimiento: s.filter((x) => x.vencimiento_id === v.id) })) : l;

export async function anotarSeguimiento(s: Pick<SeguimientoVencimiento, 'vencimiento_id' | 'estado' | 'fecha' | 'detalle'>) {
  o(await supabase.from('vencimiento_seguimiento').insert(s).select('id'));
}

export async function borrarSeguimiento(id: string) {
  o(await supabase.from('vencimiento_seguimiento').delete().eq('id', id).select('id'));
}

/** Vencimientos pendientes de hoy a 90 días, para los avisos y el calendario. */
export async function vencimientosParaAvisos(): Promise<VencimientoParaAviso[]> {
  const filas = o<VencimientoConCaso[]>(
    await supabase
      .from('vencimientos')
      .select('*, casos(id, titulo, cliente_id, clientes(nombre)), expedientes(id, caratula, numero, organismo, tipo)')
      .eq('cumplido', false)
      .gte('fecha', hoyISO())
      .lte('fecha', sumarDias(hoyISO(), 90))
      .order('fecha', { ascending: true }),
  );
  return juntarRepetidos(filas).map((v) => ({
    id: v.id,
    titulo: v.titulo,
    fecha: v.fecha,
    norma: v.norma,
    caso: v.casos?.titulo ?? null,
    cliente: v.casos?.clientes?.nombre ?? null,
  }));
}

export type TareaConCaso = Tarea & {
  casos: (Pick<Caso, 'id' | 'titulo' | 'cliente_id'> & { clientes: Pick<Cliente, 'nombre'> | null }) | null;
};

/** Lo pendiente de los casos abiertos: primero lo que tiene fecha, después lo más viejo. */
export async function tareasPendientes(): Promise<TareaConCaso[]> {
  return o(
    await supabase
      .from('tareas')
      .select('*, casos!inner(id, titulo, cliente_id, etapa, clientes(nombre))')
      .eq('hecha', false)
      .neq('casos.etapa', 'cerrado')
      .order('fecha', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true }),
  );
}

// --- Avisar al cliente ---------------------------------------------------------

/**
 * Los casos abiertos (o uno solo) con lo que hace falta para armar los avisos.
 * Nulo si la base todavía no tiene la migración de los avisos.
 */
export async function casosParaAvisar(casoId?: string): Promise<CasoParaAvisar[] | null> {
  let consulta = supabase
    .from('casos')
    .select(
      '*, clientes(nombre, tipo, telefono), ' +
        'expedientes(id, tipo, estado, jurisdiccion, movimientos(id, fecha, tipo, titulo, descripcion, created_at)), ' +
        'vencimientos(id, titulo, fecha, movimiento_id, norma, cumplido), ' +
        'problemas(titulo, hechos, pretension, documentos, problema_escritos(id, titulo, presentado_el, presentado_en)), ' +
        'escritos(id, titulo, presentado_el, presentado_en), avisos_cliente(*)',
    )
    .neq('etapa', 'cerrado');
  if (casoId) consulta = consulta.eq('id', casoId);
  const r = await consulta;
  if (r.error && sinAvisos(r.error)) return null;
  return o(r) as unknown as CasoParaAvisar[];
}

/** PostgREST no encuentra la tabla o la relación con ella. */
const sinAvisos = (e: { code?: string; message: string }) => ['PGRST200', 'PGRST205', '42P01'].includes(e.code ?? '') && e.message.includes('avisos_cliente');

/** Los avisos de un caso, del más nuevo al más viejo; nulo sin la migración. */
export async function avisosDelCaso(casoId: string): Promise<AvisoCliente[] | null> {
  const r = await supabase.from('avisos_cliente').select('*').eq('caso_id', casoId).order('created_at', { ascending: false });
  if (r.error && sinAvisos(r.error)) return null;
  return o(r);
}

export async function anotarAviso(a: Pick<AvisoCliente, 'caso_id' | 'clase' | 'hecho' | 'estado' | 'texto'>) {
  o(await supabase.from('avisos_cliente').insert(a).select('id'));
}

export async function borrarAviso(id: string) {
  o(await supabase.from('avisos_cliente').delete().eq('id', id).select('id'));
}

export async function guardarMedioDeAviso(casoId: string, medio_aviso: MedioAviso, medio_aviso_detalle: string | null) {
  o(await supabase.from('casos').update({ medio_aviso, medio_aviso_detalle }).eq('id', casoId).select('id'));
}

/** El caso de un problema, con lo que hace falta para saber cómo se le puede escribir al cliente. */
export async function casoParaPreguntar(casoId: string) {
  const r = await supabase.from('casos').select('*, clientes(nombre, tipo, telefono), problemas(titulo, hechos, pretension)').eq('id', casoId).single();
  return o(r) as unknown as Caso & {
    clientes: Pick<Cliente, 'nombre' | 'tipo' | 'telefono'> | null;
    problemas: Pick<Problema, 'titulo' | 'hechos' | 'pretension'>[];
  };
}

/** Los casos de un cliente y los problemas que todavía no son un caso, para saber si se le puede escribir. */
export async function paraContactar(clienteId: string) {
  const [casos, problemas] = await Promise.all([
    supabase.from('casos').select('*, problemas(titulo, hechos, pretension)').eq('cliente_id', clienteId),
    supabase
      .from('problemas')
      .select('titulo, hechos, pretension, consultas!inner(cliente_id)')
      .eq('consultas.cliente_id', clienteId)
      .is('caso_id', null)
      .neq('estado', 'descartado'),
  ]);
  type Datos = Pick<Problema, 'titulo' | 'hechos' | 'pretension'>;
  return { casos: o(casos) as unknown as (Caso & { problemas: Datos[] })[], sinCaso: o(problemas) as unknown as Datos[] };
}

/**
 * Lo mismo, de los clientes que están a la vista: hay que saberlo antes de que
 * toquen «WhatsApp». De un cliente que no se pidió devuelve null, no «sin cuidados».
 */
export async function paraContactarA(ids: string[]) {
  type Datos = Pick<Problema, 'titulo' | 'hechos' | 'pretension'>;
  const [casos, problemas] = await Promise.all([
    todas<Caso & { problemas: Datos[] }>((a, b) =>
      supabase.from('casos').select('*, problemas(titulo, hechos, pretension)').in('cliente_id', ids).order('id').range(a, b),
    ),
    todas<Datos & { consultas: { cliente_id: string } }>((a, b) =>
      supabase
        .from('problemas')
        .select('titulo, hechos, pretension, consultas!inner(cliente_id)')
        .in('consultas.cliente_id', ids)
        .is('caso_id', null)
        .neq('estado', 'descartado')
        .order('id')
        .range(a, b),
    ),
  ]);
  return {
    de: (clienteId: string) =>
      ids.includes(clienteId)
        ? { casos: casos.filter((c) => c.cliente_id === clienteId), sinCaso: problemas.filter((p) => p.consultas.cliente_id === clienteId) }
        : null,
  };
}

/** Guarda en la audiencia qué pasó, solo si no decía nada. */
export async function completarAudiencia(movimientoId: string, descripcion: string) {
  const r = await supabase.from('movimientos').update({ descripcion }).eq('id', movimientoId).is('descripcion', null).select('id');
  if (r.error) throw new Error(r.error.message);
}

// --- Clientes ---------------------------------------------------------------

export async function listarClientes(): Promise<ClienteConCasos[]> {
  return o(
    await supabase
      .from('clientes')
      .select('*, casos(id, titulo, etapa, expedientes(numero, caratula))')
      .order('nombre'),
  ) as unknown as ClienteConCasos[];
}

/** Cada cliente con lo pendiente y lo último de sus casos, para ordenarlos por urgencia. */
function consultaClientesConPendientes() {
  return supabase
    .from('clientes')
    .select(
      '*, casos(id, titulo, etapa, tipo, paso, pasos_hechos, fecha_inicio, materia, contraparte, resultado, fecha_cierre, ' +
        'expedientes(id, tipo, numero, caratula, movimientos(fecha, titulo)), vencimientos(titulo, fecha, norma), ' +
        'tareas(titulo, fecha, created_at), notas(created_at), entrevistas(titulo, fecha_entrevista)), ' +
        'consultas(id, titulo, fecha, created_at, analisis_estado, caso_id, contratos(estado, representa:datos->>representa), ' +
        'problemas(id, estado, caso_id, camino, tablero_estado, documentos, documentos_recibidos, problema_escritos(presentado_el)))',
    )
    .eq('casos.vencimientos.cumplido', false)
    .eq('casos.tareas.hecha', false)
    .order('fecha', { referencedTable: 'consultas', ascending: false });
}

export async function clientesConPendientes(): Promise<ClienteDeLista[]> {
  // De cada expediente alcanza el último movimiento: con cientos de casos, traerlos todos hace lenta la lista.
  return todas<ClienteDeLista>((a, b) =>
    consultaClientesConPendientes()
      .order('fecha', { referencedTable: 'casos.expedientes.movimientos', ascending: false })
      .limit(1, { referencedTable: 'casos.expedientes.movimientos' })
      .order('nombre')
      .order('id')
      .range(a, b),
  );
}

export async function clienteConPendientes(id: string): Promise<ClienteDeLista | null> {
  return o(await consultaClientesConPendientes().eq('id', id).maybeSingle()) as unknown as ClienteDeLista | null;
}

export async function obtenerCliente(id: string): Promise<Cliente | null> {
  return o(await supabase.from('clientes').select('*').eq('id', id).maybeSingle());
}

export async function crearCliente(datos: DatosCliente): Promise<Cliente> {
  return o(await supabase.from('clientes').insert(datos).select().single());
}

export async function actualizarCliente(id: string, datos: Partial<DatosCliente>): Promise<void> {
  o(await supabase.from('clientes').update(datos).eq('id', id).select('id'));
}

/** Borra el cliente con todos sus casos, expedientes y archivos. */
export async function borrarCliente(id: string): Promise<void> {
  const casos = o(await supabase.from('casos').select('id').eq('cliente_id', id));
  await borrarArchivosDeCasos(casos.map((c) => c.id));
  const consultas = o(await supabase.from('consultas').select('id').eq('cliente_id', id));
  await borrarAudiosDeConsultas(consultas.map((c) => c.id));
  o(await supabase.from('clientes').delete().eq('id', id).select('id'));
}

// --- Casos ------------------------------------------------------------------

export type CasoConCliente = Caso & { clientes: Pick<Cliente, 'id' | 'nombre' | 'tipo'> | null };

export async function listarCasosDeCliente(clienteId: string): Promise<(Caso & { expedientes: Pick<Expediente, 'id' | 'numero'>[] })[]> {
  return o(
    await supabase
      .from('casos')
      .select('*, expedientes(id, numero)')
      .eq('cliente_id', clienteId)
      .order('updated_at', { ascending: false }),
  ) as unknown as (Caso & { expedientes: Pick<Expediente, 'id' | 'numero'>[] })[];
}

/** Casos abiertos de todos los clientes, para elegir dónde agendar. */
export async function listarCasosAbiertos(): Promise<CasoConCliente[]> {
  return o(
    await supabase
      .from('casos')
      .select('*, clientes(id, nombre, tipo)')
      .neq('etapa', 'cerrado')
      .order('updated_at', { ascending: false }),
  ) as unknown as CasoConCliente[];
}

export async function obtenerCaso(id: string): Promise<CasoConCliente | null> {
  return o(await supabase.from('casos').select('*, clientes(id, nombre, tipo)').eq('id', id).maybeSingle()) as unknown as CasoConCliente | null;
}

export async function crearCaso(datos: DatosCaso & { etapa?: EtapaCaso } & Partial<Guia>): Promise<Caso> {
  return o(await supabase.from('casos').insert(datos).select().single());
}

export async function actualizarCaso(id: string, datos: Partial<DatosCaso>): Promise<void> {
  o(await supabase.from('casos').update(datos).eq('id', id).select('id'));
}

/** Pasa el caso a otro paso o a otro tipo; la etapa general lo acompaña. Si estaba cerrado, lo reabre. */
export async function guardarGuia(id: string, guia: Guia): Promise<void> {
  await cambiarEtapa(id, etapaDelPaso(guia.paso), undefined, guia);
}

/** Cambia la etapa. Al cerrar se guarda el resultado; al reabrir se borra. */
export async function cambiarEtapa(
  id: string,
  etapa: EtapaCaso,
  cierre?: { resultado: ResultadoCaso; detalle: string | null; fecha: string },
  guia?: Guia,
): Promise<void> {
  const estabaCerrado = o<{ etapa: EtapaCaso }>(await supabase.from('casos').select('etapa').eq('id', id).single()).etapa === 'cerrado';
  const datos: Partial<Caso> =
    etapa === 'cerrado'
      ? { etapa, resultado: cierre?.resultado ?? null, resultado_detalle: cierre?.detalle ?? null, fecha_cierre: cierre?.fecha ?? hoyISO() }
      : { etapa, resultado: null, resultado_detalle: null, fecha_cierre: null };
  o(await supabase.from('casos').update({ ...datos, ...guia }).eq('id', id).select('id'));
  // Los expedientes se archivan al cerrar y se reactivan al reabrir. Entre etapas
  // abiertas no se tocan: el abogado pudo haber archivado uno a mano.
  if (etapa !== 'cerrado' && !estabaCerrado) return;
  o(
    await supabase
      .from('expedientes')
      .update({ estado: etapa === 'cerrado' ? 'archivado' : 'activo' })
      .eq('caso_id', id)
      .select('id'),
  );
}

export type DetalleCaso = {
  expedientes: Expediente[];
  notas: Nota[];
  vencimientos: Vencimiento[];
  tareas: Tarea[];
  /** El problema de la consulta del que nació el caso, con su análisis y fuentes. */
  problema: Problema | null;
  entrevistas: Entrevista[];
  /** Movimientos de todos sus expedientes, con los archivos adjuntos. */
  movimientos: MovimientoDeCaso[];
  /** PDF y fotos cargados para el análisis. */
  documentos: DocumentoConsulta[];
  /** Proyectos redactados desde el tablero (sin el texto). */
  proyectos: EscritoProblema[];
  /** Fuentes y argumentos del tablero, para el avance del análisis (las fuentes, sin sus textos). */
  citas: FuenteProblema[];
  argumentos: Argumento[];
  /** Escritos armados con los modelos desde un expediente (sin el cuerpo). */
  escritos: Pick<Escrito, 'id' | 'expediente_id' | 'modelo' | 'titulo' | 'updated_at' | 'presentado_el' | 'presentado_en'>[];
  /** Lo que se le avisó al cliente; nulo si la base no tiene la migración. */
  avisos: AvisoCliente[] | null;
};

export async function detalleCaso(id: string): Promise<DetalleCaso> {
  const [expedientes, notas, vencimientos, tareas, problemas, movimientos, escritos] = await Promise.all([
    supabase.from('expedientes').select('*').eq('caso_id', id).order('created_at'),
    supabase.from('notas').select('*').eq('caso_id', id).order('created_at', { ascending: false }),
    supabase.from('vencimientos').select('*').eq('caso_id', id).order('cumplido').order('fecha'),
    supabase.from('tareas').select('*').eq('caso_id', id).order('hecha').order('created_at'),
    supabase.from('problemas').select('*').eq('caso_id', id).limit(1),
    supabase
      .from('movimientos')
      .select('*, adjuntos(*), expedientes!inner(caso_id)')
      .eq('expedientes.caso_id', id)
      .order('fecha', { ascending: false }),
    supabase
      .from('escritos')
      .select('id, expediente_id, modelo, titulo, updated_at, presentado_el, presentado_en')
      .eq('caso_id', id)
      .order('updated_at', { ascending: false }),
  ]);
  const caso = o<{ consulta_id: string | null } | null>(
    await supabase.from('casos').select('consulta_id').eq('id', id).maybeSingle(),
  );
  const problema = (o(problemas) as Problema[])[0] ?? null;
  const consultaId = caso?.consulta_id ?? problema?.consulta_id;
  const [entrevistas, documentos, proyectos, citas, argumentos, avisos] = await Promise.all([
    listarEntrevistas({ casoId: id, consultaId: caso?.consulta_id }),
    consultaId ? listarDocumentos(consultaId) : [],
    problema ? listarProyectos([problema.id]) : [],
    problema ? listarCitas(problema.id) : [],
    problema ? listarArgumentos([problema.id]) : [],
    avisosDelCaso(id),
  ]);
  return {
    expedientes: o(expedientes),
    notas: o(notas),
    vencimientos: o(vencimientos),
    tareas: o(tareas),
    problema,
    entrevistas,
    movimientos: o(movimientos) as unknown as MovimientoDeCaso[],
    documentos,
    proyectos,
    citas: conArgumentos(citas, argumentos),
    argumentos: argumentos ?? [],
    escritos: o(escritos),
    avisos,
  };
}

async function listarCitas(problemaId: string): Promise<FuenteProblema[]> {
  const r = await supabase
    .from('problema_fuentes')
    .select('id, problema_id, clase, titulo, fecha, url, fuente_id, jerarquia, orden, posicion, decision, cotejada_el')
    .eq('problema_id', problemaId);
  // Sin la migración del cotejo no hay avance para mostrar.
  return r.error ? [] : (r.data as unknown as FuenteProblema[]);
}

/** Borra el caso con sus expedientes, entrevistas y archivos. */
export async function borrarCaso(id: string): Promise<void> {
  await borrarArchivosDeCasos([id]);
  o(await supabase.from('casos').delete().eq('id', id).select('id'));
}

async function borrarArchivosDeCasos(casoIds: string[]) {
  if (casoIds.length === 0) return;
  const exps = o(await supabase.from('expedientes').select('id').in('caso_id', casoIds));
  if (exps.length > 0) {
    const adjuntos = o(await supabase.from('adjuntos').select('storage_path').in('expediente_id', exps.map((e) => e.id)));
    if (adjuntos.length > 0) {
      const r = await supabase.storage.from('adjuntos').remove(adjuntos.map((a) => a.storage_path));
      if (r.error) throw new Error(r.error.message);
    }
  }
  const audios = o(await supabase.from('entrevistas').select('storage_path').in('caso_id', casoIds));
  if (audios.length > 0) {
    const r = await supabase.storage.from('entrevistas').remove(audios.map((a) => a.storage_path));
    if (r.error) throw new Error(r.error.message);
  }
}

async function borrarAudiosDeConsultas(consultaIds: string[]) {
  if (consultaIds.length === 0) return;
  const audios = o(await supabase.from('entrevistas').select('storage_path').in('consulta_id', consultaIds));
  if (audios.length > 0) {
    const r = await supabase.storage.from('entrevistas').remove(audios.map((a) => a.storage_path));
    if (r.error) throw new Error(r.error.message);
  }
}

// --- Tareas -------------------------------------------------------------------

export async function agregarTarea(caso_id: string, titulo: string) {
  o(await supabase.from('tareas').insert({ caso_id, titulo }).select('id'));
}

export async function marcarTarea(id: string, hecha: boolean) {
  o(await supabase.from('tareas').update({ hecha }).eq('id', id).select('id'));
}

export async function borrarTarea(id: string) {
  o(await supabase.from('tareas').delete().eq('id', id).select('id'));
}

// --- Consultas ----------------------------------------------------------------

export async function obtenerConsulta(id: string): Promise<Consulta | null> {
  return o(await supabase.from('consultas').select('*').eq('id', id).maybeSingle());
}

export async function crearConsulta(datos: { cliente_id: string; titulo: string; fecha: string; relato: string | null }) {
  return o<Consulta>(await supabase.from('consultas').insert(datos).select().single());
}

export async function actualizarConsulta(id: string, datos: Partial<Pick<Consulta, 'titulo' | 'fecha' | 'relato' | 'jurisdiccion'>>) {
  o(await supabase.from('consultas').update(datos).eq('id', id).select('id'));
}

/** Borra la consulta con sus audios y problemas. Los casos que nacieron de ella quedan. */
export async function borrarConsulta(id: string) {
  await borrarAudiosDeConsultas([id]);
  o(await supabase.from('consultas').delete().eq('id', id).select('id'));
}

export async function listarProblemas(consultaId: string): Promise<Problema[]> {
  const problemas = o(await supabase.from('problemas').select('*').eq('consulta_id', consultaId).order('orden')) as Problema[];
  return conTestigos(problemas.map(conPedidoSinIA));
}

/** Pide al servidor que analice la consulta y proponga los problemas jurídicos. */
export async function analizarConsulta(consultaId: string) {
  await llamarServidor({ consulta_id: consultaId, accion: 'analizar' }, 'analizar-consulta');
}

/** Guarda qué preguntas de «Falta saber» ya se averiguaron. */
export async function guardarAveriguadas(problemaId: string, preguntas: string[]) {
  o(await supabase.from('problemas').update({ preguntas_averiguadas: preguntas }).eq('id', problemaId).select('id'));
}

/** Guarda qué documentos de los que había que pedir ya llegaron. */
export async function guardarDocumentosRecibidos(problemaId: string, documentos: string[]) {
  o(await supabase.from('problemas').update({ documentos_recibidos: documentos }).eq('id', problemaId).select('id'));
}

/** Corrige lo que la IA entendió del problema. */
export async function corregirProblema(id: string, d: Pick<Problema, 'titulo' | 'hechos' | 'pretension' | 'contraparte'>) {
  o(await supabase.from('problemas').update(d).eq('id', id).select('id'));
}

/** Pasa al primero lo que tenían los demás, con sus respuestas, y saca a los demás. */
export async function juntarProblemas(ps: Problema[], respuestas: RespuestaProblema[]): Promise<void> {
  const [uno, ...otros] = ps;
  const ids = otros.map((x) => x.id);
  const suyas = respuestas.filter((r) => ids.includes(r.problema_id));
  o(await supabase.from('problemas').update(juntar(ps)).eq('id', uno.id).select('id'));
  if (suyas.length > 0) {
    await guardarRespuestas(uno.id, suyas.map(({ pregunta, respuesta, origen, sin_dato, pasaje, ubicacion, duda }) => ({ pregunta, respuesta, origen, sin_dato, pasaje, ubicacion, duda })));
  }
  o(await supabase.from('problemas').update({ estado: 'descartado' }).in('id', ids).select('id'));
}

/** Guarda qué opción eligió el abogado en los pasos que eran una decisión. */
export async function guardarDecisiones(problemaId: string, decisiones: Record<string, string>) {
  o(await supabase.from('problemas').update({ decisiones }).eq('id', problemaId).select('id'));
}

/** Acepta el problema: crea el caso con su etapa y su primera tarea. Devuelve el id del caso. */
export async function aceptarProblema(problemaId: string): Promise<string> {
  const { data, error } = await supabase.rpc('aceptar_problema', { p_problema_id: problemaId });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function cambiarEstadoProblema(id: string, estado: 'propuesto' | 'descartado') {
  o(await supabase.from('problemas').update({ estado }).eq('id', id).select('id'));
}

/**
 * Guarda una fuente encontrada en la biblioteca del abogado (sin marcarla como
 * cotejada). Si ya hay una con el mismo enlace, no la duplica.
 */
export async function guardarEnBiblioteca(f: FuenteEncontrada) {
  const ya = o(await supabase.from('fuentes').select('id').eq('url', f.url).limit(1));
  if (ya.length > 0) return;
  o(
    await supabase
      .from('fuentes')
      .insert({ tipo: f.tipo, titulo: f.cita, url: f.url, sumario: f.sumario, voces: f.voces })
      .select('id'),
  );
}

// --- Analizar un caso y Tablero de análisis ----------------------------------

export type DatosTablero = {
  consulta: Consulta;
  cliente: Pick<Cliente, 'id' | 'nombre' | 'telefono'> | null;
  problemas: Problema[];
  fuentes: FuenteProblema[];
  voces: VozDeProblema[];
  /** Proyectos de escritos redactados desde el tablero (sin el texto). */
  escritos: EscritoProblema[];
  /** Matriz de argumentos; null si la base todavía no tiene la migración. */
  argumentos: Argumento[] | null;
  /** Respuestas a «Falta saber»; null si la base todavía no tiene la migración. */
  respuestas: RespuestaProblema[] | null;
  /** Textos y audios con respuestas que falta repartir o revisar. */
  cargas: CargaRespuestas[];
  /** El cuadro de cada demanda por contestar; null si la base todavía no tiene la migración. */
  cuadros: CuadroProblema[] | null;
  /** La hoja para el cliente de cada problema; null si la base todavía no tiene la migración. */
  hojas: HojaProblema[] | null;
  /** Vencimientos ya agendados en los casos de estos problemas. */
  agendados: { caso_id: string; titulo: string; fecha: string; plazo_dias: number | null }[];
  /** Las pendientes de los casos ya abiertos: no se suman dos veces. */
  tareas: { caso_id: string; titulo: string }[];
};

export async function obtenerTablero(consultaId: string): Promise<DatosTablero | null> {
  const consulta = o<(Consulta & { clientes: Pick<Cliente, 'id' | 'nombre' | 'telefono'> | null }) | null>(
    await supabase.from('consultas').select('*, clientes(id, nombre, telefono)').eq('id', consultaId).maybeSingle(),
  );
  if (!consulta) return null;
  const problemas = await listarProblemas(consultaId);
  const ids = problemas.map((p) => p.id);
  if (ids.length === 0) return { consulta, cliente: consulta.clientes, problemas, fuentes: [], voces: [], escritos: [], argumentos: null, respuestas: null, cargas: [], cuadros: null, hojas: null, agendados: [], tareas: [] };
  const casoIds = [...new Set(problemas.flatMap((p) => (p.caso_id ? [p.caso_id] : [])))];
  const [fuentes, voces, escritos, argumentos, respuestas, cargas, cuadros, hojas, agendados, tareas] = await Promise.all([
    supabase.from('problema_fuentes').select('*').in('problema_id', ids).order('orden'),
    supabase.from('problema_voces').select('problema_id, voz_id, origen, voces(id, nombre)').in('problema_id', ids),
    listarProyectos(ids),
    listarArgumentos(ids),
    listarRespuestas(ids),
    listarCargas(ids),
    listarCuadros(ids),
    listarHojas(ids),
    casoIds.length ? supabase.from('vencimientos').select('caso_id, titulo, fecha, plazo_dias').in('caso_id', casoIds) : null,
    casoIds.length ? supabase.from('tareas').select('caso_id, titulo').eq('hecha', false).in('caso_id', casoIds) : null,
  ]);
  return {
    consulta,
    cliente: consulta.clientes,
    problemas,
    fuentes: conArgumentos(o(fuentes) as FuenteProblema[], argumentos),
    // Si la tabla de voces todavía no está, el tablero sigue sin voces.
    voces: voces.error ? [] : (voces.data as unknown as VozDeProblema[]),
    escritos,
    argumentos,
    respuestas,
    cargas,
    cuadros,
    hojas,
    agendados: agendados ? o(agendados) : [],
    tareas: tareas ? o(tareas) : [],
  };
}

// --- Respuestas a «Falta saber» -------------------------------------------------

/** Null si la base todavía no tiene la migración. */
export async function listarRespuestas(problemaIds: string[]): Promise<RespuestaProblema[] | null> {
  const r = await supabase
    .from('problema_respuestas')
    .select('id, problema_id, pregunta, respuesta, origen, sin_dato, pasaje, ubicacion, duda, usada_el')
    .in('problema_id', problemaIds)
    .order('created_at');
  return r.error ? null : (r.data as unknown as RespuestaProblema[]);
}

async function listarCuadros(problemaIds: string[]): Promise<CuadroProblema[] | null> {
  const r = await supabase.from('problema_cuadros').select('problema_id, documentos, estado, error, iniciado_at, hecho_at, cuadro, cambios').in('problema_id', problemaIds);
  return r.error ? null : (r.data as unknown as CuadroProblema[]);
}

async function listarHojas(problemaIds: string[]): Promise<HojaProblema[] | null> {
  const r = await supabase.from('problema_hojas').select('problema_id, estado, error, iniciado_at, hecho_at, huella, hoja, cambios').in('problema_id', problemaIds);
  return r.error ? null : (r.data as unknown as HojaProblema[]);
}

/** Arma la hoja para el cliente con el análisis ya hecho. Usa la IA. */
export async function pedirHoja(p: Pick<Problema, 'id' | 'documentos'>) {
  await llamarServidor({ problema_id: p.id, ...(p.documentos && { documentos: p.documentos }) }, 'hoja-cliente');
}

export async function guardarCambiosDeLaHoja(problemaId: string, cambios: CambiosDeLaHoja) {
  o(await supabase.from('problema_hojas').update({ cambios }).eq('problema_id', problemaId).select('problema_id'));
}

/** Arma de cero el cuadro de la demanda. Usa la IA. */
export async function pedirCuadro(problemaId: string, documentos: string[]) {
  await llamarServidor({ problema_id: problemaId, documentos }, 'cuadro-demanda');
}

export async function guardarCambiosDelCuadro(problemaId: string, cambios: CambiosDelCuadro) {
  o(await supabase.from('problema_cuadros').update({ cambios }).eq('problema_id', problemaId).select('problema_id'));
}

// --- Diálogo con la IA ----------------------------------------------------------------

/** Los mensajes sobre un escrito o, sin escrito, sobre el análisis. Null si la base no tiene la migración. */
export async function listarDialogo(problemaId: string, escritoId: string | null): Promise<MensajeDialogo[] | null> {
  let q = supabase
    .from('problema_dialogo')
    .select('id, pedido, punto, estado, error, respuesta, contradicciones, alcance, cambios, decisiones, respuestas_ids, fallos, modelo, tokens_entrada, tokens_salida, created_at')
    .eq('problema_id', problemaId);
  q = escritoId ? q.eq('escrito_id', escritoId) : q.is('escrito_id', null);
  const r = await q.order('created_at').order('id');
  if (r.error?.code === 'PGRST205' || r.error?.code === '42P01') return null;
  if (r.error) throw new Error(r.error.message);
  return r.data as unknown as MensajeDialogo[];
}

/** Le manda un mensaje a la IA. Contesta en el servidor: después se consulta listarDialogo. */
export async function hablarConLaIA(d: { problemaId: string; escritoId: string | null; pedido: string; punto?: { linea: number; citadas: string[] } | null }) {
  await llamarServidor(
    { accion: 'hablar', problema_id: d.problemaId, pedido: d.pedido, ...(d.escritoId ? { escrito_id: d.escritoId } : {}), ...(d.punto ? { linea: d.punto.linea, citadas: d.punto.citadas } : {}) },
    'dialogar',
  );
}

/** Hace o deshace en el análisis un cambio que propuso la IA. No gasta. */
export async function cambiarEnElAnalisis(dialogoId: string, indice: number, deshacer: boolean) {
  await llamarServidor({ accion: deshacer ? 'deshacer' : 'aplicar', dialogo_id: dialogoId, indice }, 'dialogar');
}

/** Qué hizo el abogado con cada cambio propuesto. */
export async function guardarDecisionesDelDialogo(id: string, decisiones: MensajeDialogo['decisiones']) {
  o(await supabase.from('problema_dialogo').update({ decisiones }).eq('id', id).select('id'));
}

// --- Lectura crítica del escrito --------------------------------------------------------

/** Las lecturas de un escrito, de la más nueva a la más vieja. Null si la base no tiene la migración. */
export async function listarLecturas(escritoId: string): Promise<LecturaDelEscrito[] | null> {
  const r = await supabase
    .from('escrito_lecturas')
    .select('id, estado, error, resumen, puntos, decisiones, modelo, tokens_entrada, tokens_salida, created_at')
    .eq('escrito_id', escritoId)
    .order('created_at', { ascending: false })
    .limit(5);
  if (r.error?.code === 'PGRST205' || r.error?.code === '42P01') return null;
  if (r.error) throw new Error(r.error.message);
  return r.data as unknown as LecturaDelEscrito[];
}

/** La hace el servidor: después se consulta listarLecturas. */
export const pedirLecturaCritica = (escritoId: string, avisos: string[]) => llamarServidor({ escrito_id: escritoId, avisos }, 'lectura-critica');

/** Qué hizo el abogado con cada punto. */
export async function guardarDecisionesDeLectura(id: string, decisiones: LecturaDelEscrito['decisiones']) {
  o(await supabase.from('escrito_lecturas').update({ decisiones }).eq('id', id).select('id'));
}

async function listarCargas(problemaIds: string[]): Promise<CargaRespuestas[]> {
  const r = await supabase
    .from('problema_cargas')
    .select(
      'id, problema_id, entrevista_id, documento_id, estado, error, items, iniciado_at, entrevistas(estado, error_mensaje), ' +
        'consulta_documentos(nombre, estado, paginas_total, por_leer, sin_leer)',
    )
    .in('problema_id', problemaIds)
    .neq('estado', 'revisada')
    .order('created_at');
  return r.error ? [] : (r.data as unknown as CargaRespuestas[]);
}

export type RespuestaNueva = Pick<RespuestaProblema, 'pregunta' | 'respuesta' | 'origen'> &
  Partial<Pick<RespuestaProblema, 'sin_dato' | 'pasaje' | 'ubicacion' | 'duda'>>;

/** Guarda las respuestas (reemplaza la que ya hubiera) y, si salieron de una carga, la da por revisada. */
export async function guardarRespuestas(problemaId: string, respuestas: RespuestaNueva[], cargaId?: string) {
  const { error } = await supabase.rpc('guardar_respuestas', {
    p_problema_id: problemaId,
    p_respuestas: respuestas,
    p_carga_id: cargaId ?? null,
  });
  if (error) throw new Error(error.message);
}

/** Corrige un dato suelto; el pasaje y la duda eran del texto anterior. */
export async function corregirRespuesta(id: string, datos: Pick<RespuestaProblema, 'respuesta' | 'origen'>) {
  o(await supabase.from('problema_respuestas').update({ ...datos, pasaje: null, ubicacion: null, duda: null }).eq('id', id).select('id'));
}

/** Anota, o saca, lo que hay que mirar de una respuesta. Si mientras tanto la cambiaron, no toca nada. */
export async function anotarDuda(problemaId: string, d: { pregunta: string; respuesta: string }, duda: string | null) {
  const { error } = await supabase
    .from('problema_respuestas')
    .update({ duda: duda?.slice(0, 500) || null })
    .eq('problema_id', problemaId)
    .eq('pregunta', d.pregunta)
    .eq('respuesta', d.respuesta.trim());
  if (error) throw new Error(error.message);
}

export type ControlDeRespuesta = {
  contesta: boolean;
  /** La pregunta a la que parece corresponder. */
  otra: string | null;
  /** Qué papel dice otra cosa. */
  choca: string | null;
};

/** Si lo escrito contesta la pregunta y coincide con los papeles. Null si no se pudo controlar: se sigue igual. */
export async function controlarRespuesta(problemaId: string, d: { pregunta: string; respuesta: string }): Promise<ControlDeRespuesta | null> {
  const { data, error } = await supabase.functions.invoke('analizar-consulta', { body: { problema_id: problemaId, ...d, accion: 'controlar_respuesta' } });
  return error ? null : ((data?.control as ControlDeRespuesta | null) ?? null);
}

export async function borrarRespuesta(id: string) {
  o(await supabase.from('problema_respuestas').delete().eq('id', id).select('id'));
}

/** Deja un texto, un audio o un documento para repartir entre las preguntas. Devuelve su id. */
export async function crearCarga(datos: {
  problema_id: string;
  origen: OrigenRespuesta;
  preguntas: string[];
  texto?: string;
  entrevista_id?: string;
  documento_id?: string;
}): Promise<string> {
  return o<{ id: string }>(await supabase.from('problema_cargas').insert(datos).select('id').single()).id;
}

/** Hace el próximo paso de una carga: transcribir el audio o repartir lo que dice. */
export async function impulsarCarga(c: Pick<CargaRespuestas, 'id' | 'problema_id' | 'entrevista_id' | 'entrevistas'>) {
  if (c.entrevista_id && c.entrevistas?.estado !== 'lista') await transcribirEntrevista(c.entrevista_id, false);
  else await llamarServidor({ problema_id: c.problema_id, carga_id: c.id, accion: 'repartir' }, 'analizar-consulta');
}

/** Pide que la IA elija qué puede contestar el cliente y cómo preguntárselo. Queda en el problema. */
export async function prepararPreguntasAlCliente(problemaId: string, preguntas: string[]) {
  await llamarServidor({ problema_id: problemaId, preguntas, accion: 'preguntas_cliente' }, 'analizar-consulta');
}

/** El mensaje que se le mandó al cliente: queda esperando la respuesta. */
export async function guardarMensajeAlCliente(problemaId: string, mensaje: string) {
  o(await supabase.from('problemas').update({ mensaje_cliente: mensaje, mensaje_cliente_at: new Date().toISOString() }).eq('id', problemaId).select('id'));
}

/** Ya contestó, o no se espera más. El mensaje queda, para entender lo que contestó por número. */
export async function dejarDeEsperarAlCliente(problemaId: string) {
  o(await supabase.from('problemas').update({ mensaje_cliente_at: null }).eq('id', problemaId).select('id'));
}

/** Descarta lo que se encontró en una carga. El audio o el documento, si había, queda en la consulta. */
export async function descartarCarga(id: string) {
  o(await supabase.from('problema_cargas').update({ estado: 'revisada' }).eq('id', id).select('id'));
}

/** Proyectos de escritos redactados desde el tablero, sin el texto. */
async function listarProyectos(problemaIds: string[]): Promise<EscritoProblema[]> {
  const r = await supabase
    .from('problema_escritos')
    .select('id, user_id, problema_id, tipo, titulo, lado, paso, indicaciones, estado, error, iniciado_at, redactado_at, editado_at, created_at, modelo, presentado_el, presentado_en')
    .in('problema_id', problemaIds)
    .order('created_at', { ascending: false });
  // Sin la migración de redacción, todo sigue sin escritos.
  return r.error ? [] : (r.data as unknown as EscritoProblema[]);
}

/**
 * Pide al servidor que redacte el proyecto de un escrito (consume IA).
 * Devuelve el id del escrito; el texto llega cuando el servidor termina.
 */
export async function pedirRedaccion(datos: {
  problemaId: string;
  tipo: string;
  lado: 'particular' | 'administracion';
  paso?: string | null;
  indicaciones?: string | null;
  argumentos?: PedidoArgumentos | null;
  /** La cuenta que hizo la app, para que el escrito la copie. */
  liquidacion?: string | null;
  /** Si se piden dos demandas juntas: la segunda aprovecha lo que ya leyó la primera. */
  tanda?: 'primera' | 'segunda';
}): Promise<string> {
  // Con argumentos elegidos a mano, el pedido va a la función anterior.
  const { data, error } = await supabase.functions.invoke(datos.argumentos ? 'analizar-consulta' : 'redactar-escrito', {
    body: {
      accion: 'redactar',
      problema_id: datos.problemaId,
      tipo: datos.tipo,
      lado: datos.lado,
      paso: datos.paso ?? null,
      indicaciones: datos.indicaciones ?? null,
      argumentos: datos.argumentos ?? null,
      liquidacion: datos.liquidacion ?? null,
      tanda: datos.tanda,
    },
  });
  if (error) {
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
  const id = (data as { escrito_id?: string } | null)?.escrito_id;
  if (!id) throw new Error('El servidor no devolvió el escrito.');
  return id;
}

/** Las fechas, los montos y los horarios que la IA encuentra en el caso. La cuenta la hace la app. */
export async function leerDatosLiquidacion(problemaId: string, accion: 'datos_liquidacion' | 'datos_escenarios' | 'datos_estimado' = 'datos_liquidacion'): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.functions.invoke('redactar-escrito', { body: { accion, problema_id: problemaId } });
  if (error || !data?.datos) throw new Error('La IA no pudo leer los datos del caso. Cargalos acá abajo.');
  return data.datos as Record<string, unknown>;
}

export async function obtenerEscritoProblema(id: string): Promise<EscritoProblema | null> {
  return o(await supabase.from('problema_escritos').select('*').eq('id', id).maybeSingle()) as EscritoProblema | null;
}

export async function guardarEscritoProblema(id: string, datos: { titulo?: string; texto: string }) {
  o(
    await supabase
      .from('problema_escritos')
      .update({ ...datos, editado_at: new Date().toISOString() })
      .eq('id', id)
      .select('id'),
  );
}

/** No cuenta como corrección del texto: no toca `editado_at`. */
export async function guardarAvisosResueltos(id: string, avisos_resueltos: NonNullable<EscritoProblema['avisos_resueltos']>) {
  o(await supabase.from('problema_escritos').update({ avisos_resueltos }).eq('id', id).select('id'));
}

export async function borrarEscritoProblema(id: string) {
  o(await supabase.from('problema_escritos').delete().eq('id', id).select('id'));
}

/**
 * Pide al servidor que arme (o rearme) el tablero de un problema. Con
 * `soloElegidas` en true la IA lee solo las fuentes que eligió el abogado; en
 * false busca todo; sin indicar, retoma lo que haya quedado a medias, con el
 * modelo con que empezó.
 */
export async function pedirTablero(problemaId: string, soloElegidas?: boolean, modelo?: ModeloAnalisis) {
  await llamarServidor(
    {
      problema_id: problemaId,
      accion: 'tablero',
      ...(soloElegidas === undefined ? {} : { solo_elegidas: soloElegidas }),
      ...(modelo === undefined ? {} : { modelo }),
    },
    'analizar-consulta',
  );
}

/**
 * Revisa la conclusión con las respuestas nuevas, sin rehacer el análisis. Lo
 * que cambió queda en `cambios`. Si falla, todo sigue como estaba.
 */
export async function actualizarConclusion(problemaId: string) {
  await llamarServidor({ problema_id: problemaId, accion: 'actualizar' }, 'analizar-consulta');
}

// --- Buscar por voces (sin IA) ------------------------------------------------------

/** Define un problema a mano y devuelve su id. */
export async function crearProblemaSinIA(d: { consultaId: string; titulo: string; materia: string; hechos: string; pretension: string }): Promise<string> {
  return o(
    await supabase.rpc('crear_problema_sin_ia', {
      p_consulta_id: d.consultaId,
      p_titulo: d.titulo,
      p_materia: d.materia,
      p_hechos: d.hechos,
      p_pretension: d.pretension,
    }),
  ) as string;
}

export async function vocesPropuestas(problemaId: string): Promise<VozPropuesta[]> {
  return o(await supabase.rpc('voces_del_problema', { p_problema_id: problemaId })) as VozPropuesta[];
}

/** Guarda las voces tildadas y trae lo vinculado a ellas. */
export async function buscarPorVoces(problemaId: string, voces: number[]): Promise<FuentePorVoces[]> {
  o(await supabase.rpc('guardar_voces_del_problema', { p_problema_id: problemaId, p_voces: voces }));
  return o(await supabase.rpc('fuentes_por_voces', { p_problema_id: problemaId, p_voces: voces })) as FuentePorVoces[];
}

/** Suma la fuente al caso, cambia su marca o, con null, la quita. */
export async function marcarFuentePorVoces(
  problemaId: string,
  f: Pick<FuentePorVoces, 'fuente_tipo' | 'fuente_id'>,
  marca: MarcaDeFuente | null,
) {
  o(
    await supabase.rpc('marcar_fuente_por_voces', {
      p_problema_id: problemaId,
      p_tipo: f.fuente_tipo,
      p_fuente_id: f.fuente_id,
      p_marca: marca,
    }),
  );
}

async function listarArgumentos(problemaIds: string[]): Promise<Argumento[] | null> {
  const r = await supabase
    .from('problema_argumentos')
    .select('id, problema_id, orden, titulo, fundamento, objecion, respuesta, sugeridos, argumento_fuentes(fuente_id, papel)')
    .in('problema_id', problemaIds)
    .order('orden')
    .order('created_at');
  return r.error ? null : (r.data as unknown as Argumento[]);
}

function conArgumentos(fuentes: FuenteProblema[], argumentos: Argumento[] | null): FuenteProblema[] {
  const usadas = new Set((argumentos ?? []).flatMap((a) => a.argumento_fuentes.map((x) => x.fuente_id)));
  return fuentes.map((f) => (usadas.has(f.id) ? { ...f, en_argumento: true } : f));
}

/** Al descartar una fuente, también sale de los argumentos. */
export async function decidirFuente(f: Pick<FuenteProblema, 'id' | 'en_argumento'>, decision: FuenteProblema['decision']) {
  if (decision === 'descartada' && f.en_argumento) {
    o(await supabase.from('argumento_fuentes').delete().eq('fuente_id', f.id).select('fuente_id'));
  }
  o(await supabase.from('problema_fuentes').update({ decision }).eq('id', f.id).select('id'));
}

/**
 * Marca o desmarca una cita cotejada (la fecha y quién la pone la base). Si la
 * fuente ya está en la biblioteca personal, también queda cotejada ahí.
 */
export async function cotejarFuente(f: Pick<FuenteProblema, 'id' | 'url'>, cotejada: boolean) {
  const cotejada_el = cotejada ? new Date().toISOString() : null;
  o(await supabase.from('problema_fuentes').update({ cotejada_el }).eq('id', f.id).select('id'));
  if (cotejada && f.url) o(await supabase.from('fuentes').update({ verificada: true }).eq('url', f.url).select('id'));
}

/** Agrega argumentos al final de la matriz y devuelve sus ids. */
export async function crearArgumentos(problemaId: string, textos: Partial<TextosArgumento>[], desde: number): Promise<string[]> {
  // Todas las columnas en cada fila: PostgREST pone null, y no el valor por defecto, en las que falten.
  const filas = textos.map((t, i) => ({
    problema_id: problemaId,
    orden: desde + i,
    titulo: t.titulo ?? '',
    fundamento: t.fundamento ?? '',
    objecion: t.objecion ?? '',
    respuesta: t.respuesta ?? '',
  }));
  return (o(await supabase.from('problema_argumentos').insert(filas).select('id')) as { id: string }[]).map((x) => x.id);
}

export async function guardarArgumento(id: string, cambios: Partial<TextosArgumento>) {
  const r = o(await supabase.from('problema_argumentos').update(cambios).eq('id', id).select('id')) as { id: string }[];
  if (r.length === 0) throw new Error('El argumento ya no existe.');
}

/** Pide a la IA el título y el fundamento que les faltan. No usa el cupo ni pisa lo escrito. */
export async function proponerArgumentos(problemaId: string, ids: string[]) {
  await llamarServidor({ problema_id: problemaId, argumentos: ids, accion: 'proponer_argumentos' }, 'analizar-consulta');
}

/** Da por bueno lo que propuso la IA; `quedan` es lo que falta revisar. */
export async function aprobarSugeridos(id: string, quedan: CampoSugerido[]) {
  o(await supabase.from('problema_argumentos').update({ sugeridos: quedan }).eq('id', id).select('id'));
}

export async function borrarArgumento(id: string) {
  o(await supabase.from('problema_argumentos').delete().eq('id', id).select('id'));
}

export async function agregarFuenteAlArgumento(argumentoId: string, fuenteId: string, papel: PapelFuente) {
  o(await supabase.from('argumento_fuentes').insert({ argumento_id: argumentoId, fuente_id: fuenteId, papel }).select('fuente_id'));
}

export async function quitarFuenteDelArgumento(argumentoId: string, fuenteId: string) {
  o(await supabase.from('argumento_fuentes').delete().eq('argumento_id', argumentoId).eq('fuente_id', fuenteId).select('fuente_id'));
}

/** Acepta el problema vinculándolo a un caso que ya existe. */
export async function vincularProblemaACaso(problemaId: string, casoId: string) {
  o(await supabase.from('problemas').update({ estado: 'aceptado', caso_id: casoId }).eq('id', problemaId).select('id'));
}

export async function guardarInforme(consultaId: string, informe: string | null) {
  o(
    await supabase
      .from('consultas')
      .update({ informe, informe_at: informe ? new Date().toISOString() : null })
      .eq('id', consultaId)
      .select('id'),
  );
}

/** Crea una consulta para analizar (opcionalmente sobre un caso existente). */
export async function crearConsultaParaAnalizar(datos: {
  cliente_id: string;
  caso_id: string | null;
  titulo: string;
  relato: string | null;
}): Promise<Consulta> {
  return o<Consulta>(
    await supabase
      .from('consultas')
      .insert({ ...datos, fecha: hoyISO() })
      .select()
      .single(),
  );
}

/** El análisis de un caso: el del último problema que se validó en él o, si no hay, el último que se empezó ahí. */
export async function consultaDelCaso(casoId: string): Promise<{ id: string; relato: string | null } | null> {
  const [problemas, propias] = await Promise.all([
    supabase.from('problemas').select('consultas(id, relato)').eq('caso_id', casoId).eq('estado', 'aceptado').order('created_at', { ascending: false }).limit(1),
    supabase.from('consultas').select('id, relato').eq('caso_id', casoId).order('created_at', { ascending: false }).limit(1),
  ]);
  type Una = { id: string; relato: string | null };
  return (o(problemas) as unknown as { consultas: Una | null }[])[0]?.consultas ?? (o(propias) as Una[])[0] ?? null;
}

/** El caso recién abierto que todavía no tiene relato, audios, documentos ni análisis. */
export async function consultaSinEmpezar(clienteId: string, casoId: string | null, titulo: string): Promise<string | null> {
  const q = supabase
    .from('consultas')
    .select('id, entrevistas(id), consulta_documentos(id)')
    .eq('cliente_id', clienteId)
    .eq('titulo', titulo)
    .is('relato', null)
    .is('analisis_estado', null);
  const r = await (casoId ? q.eq('caso_id', casoId) : q.is('caso_id', null));
  const lista = o(r) as unknown as { id: string; entrevistas: unknown[]; consulta_documentos: unknown[] }[];
  return lista.find((c) => c.entrevistas.length === 0 && c.consulta_documentos.length === 0)?.id ?? null;
}

export type EntrevistaDeCliente = Pick<
  Entrevista,
  'id' | 'titulo' | 'fecha_entrevista' | 'tipo_audio' | 'estado' | 'transcripcion' | 'resumen' | 'apuntes'
>;

/** Entrevistas ya transcriptas del cliente, de sus casos y de sus consultas. */
export async function entrevistasDeCliente(clienteId: string): Promise<EntrevistaDeCliente[]> {
  const [casos, consultas] = await Promise.all([
    supabase.from('casos').select('id').eq('cliente_id', clienteId),
    supabase.from('consultas').select('id').eq('cliente_id', clienteId),
  ]);
  const filtros = [
    ...(o(casos) as { id: string }[]).map((c) => `caso_id.eq.${c.id}`),
    ...(o(consultas) as { id: string }[]).map((c) => `consulta_id.eq.${c.id}`),
  ];
  if (filtros.length === 0) return [];
  return o(
    await supabase
      .from('entrevistas')
      .select('id, titulo, fecha_entrevista, tipo_audio, estado, transcripcion, resumen, apuntes')
      .or(filtros.join(','))
      .eq('estado', 'lista')
      .order('fecha_entrevista', { ascending: false })
      .limit(30),
  ) as unknown as EntrevistaDeCliente[];
}

export const MAX_BYTES_DOCUMENTO = 20 * 1024 * 1024;
export const MIMES_DOCUMENTO = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export async function listarDocumentos(consultaId: string): Promise<DocumentoConsulta[]> {
  return o(
    await supabase
      .from('consulta_documentos')
      .select('id, consulta_id, nombre, mime, storage_path, estado, error, paginas_total, por_leer, sin_leer, ilegibles, created_at')
      .eq('consulta_id', consultaId)
      .order('created_at'),
  );
}

/** Sube un PDF o una foto a la consulta; el texto lo extrae el servidor al analizar. Devuelve su id. */
export async function subirDocumento(args: {
  userId: string;
  consultaId: string;
  uri: string;
  nombre: string;
  mime: string;
  /** No buscar por el nombre si es uno de los que había que pedir. */
  sinTildar?: boolean;
  /** El papel de la lista que quedó tildado. */
  onTildado?: (papel: string) => void;
}): Promise<string> {
  const cuerpo = await (await fetch(args.uri)).arrayBuffer();
  if (cuerpo.byteLength > MAX_BYTES_DOCUMENTO) throw new Error('El documento pesa más de 20 MB.');
  const ruta = `${args.userId}/${args.consultaId}/${Date.now()}-${nombreSeguro(args.nombre)}`;
  const subida = await supabase.storage.from('documentos').upload(ruta, cuerpo, { contentType: args.mime });
  if (subida.error) throw new Error(subida.error.message);
  const r = await supabase
    .from('consulta_documentos')
    .insert({ consulta_id: args.consultaId, nombre: args.nombre, mime: args.mime, storage_path: ruta })
    .select('id')
    .single();
  if (r.error) {
    await supabase.storage.from('documentos').remove([ruta]);
    throw new Error(r.error.message);
  }
  // El papel ya está guardado: si esto falla, queda para tildarlo a mano.
  if (!args.sinTildar) await tildarPorElNombre(args.consultaId, args.nombre, args.onTildado).catch(() => undefined);
  return r.data.id;
}

/** Si el archivo es claramente uno de los que había que pedir, lo da por recibido. */
async function tildarPorElNombre(consultaId: string, nombre: string, avisar?: (papel: string) => void) {
  const problemas = o<Pick<Problema, 'id' | 'documentos' | 'documentos_recibidos'>[]>(
    await supabase.from('problemas').select('id, documentos, documentos_recibidos').eq('consulta_id', consultaId).neq('estado', 'descartado'),
  );
  const papel = papelSegunElNombre(nombre, papelesDelCaso(problemas).faltan);
  if (!papel) return;
  for (const p of problemas.filter((x) => documentosDelProblema(x.documentos).aPedir.includes(papel))) await guardarDocumentosRecibidos(p.id, conRecibido(p, papel, true));
  avisar?.(papel);
}

/** Enlace temporal (10 minutos) para abrir un documento privado. */
export async function enlaceDocumento(ruta: string): Promise<string> {
  const r = await supabase.storage.from('documentos').createSignedUrl(ruta, 600);
  if (r.error) throw new Error(r.error.message);
  return r.data.signedUrl;
}

export async function borrarDocumento(d: Pick<DocumentoConsulta, 'id' | 'storage_path'>) {
  await supabase.storage.from('documentos').remove([d.storage_path]);
  o(await supabase.from('consulta_documentos').delete().eq('id', d.id).select('id'));
}

/**
 * Agrega una fuente del tablero a un caso (caso_fuentes). La biblioteca
 * personal guarda una copia con su enlace; si ya estaba, se reusa. Devuelve
 * false si ya estaba vinculada.
 */
export async function agregarFuenteAlCaso(f: FuenteProblema, casoId: string): Promise<boolean> {
  let fuenteId: string | undefined = f.origen === 'propia' ? (f.fuente_id ?? undefined) : undefined;
  if (!fuenteId) {
    if (!f.url || !f.enlace_publico) {
      throw new Error('Esta fuente no tiene enlace público: copiá la cita y agregala a mano al caso.');
    }
    const ya = o(await supabase.from('fuentes').select('id').eq('url', f.url).limit(1)) as { id: string }[];
    fuenteId = ya[0]?.id;
    if (!fuenteId) {
      const tipo = f.clase === 'Normativa' ? 'norma' : f.clase === 'Fallos' ? 'fallo' : f.clase === 'Precedentes' ? 'dictamen' : 'doctrina';
      const nueva = o(
        await supabase
          .from('fuentes')
          .insert({
            tipo,
            titulo: f.cita,
            organismo: f.organo,
            fecha: f.fecha,
            url: f.url,
            sumario: f.regla,
            voces: [],
            verificada: !!f.cotejada_el,
          })
          .select('id')
          .single(),
      ) as { id: string };
      fuenteId = nueva.id;
    }
  }
  const v = await supabase.from('caso_fuentes').insert({ caso_id: casoId, fuente_id: fuenteId, nota: f.por_que });
  if (v.error) {
    if (v.error.code === '23505') return false;
    throw new Error(v.error.message);
  }
  return true;
}

// --- Biblioteca jurídica ----------------------------------------------------

export type CasoDeFuente = {
  id: string;
  nota: string | null;
  casos: { id: string; titulo: string; cliente_id: string; clientes: { nombre: string } | null } | null;
};

export type FuenteConCasos = Fuente & { caso_fuentes: CasoDeFuente[] };

export async function listarFuentes(): Promise<FuenteConCasos[]> {
  return o(
    await supabase
      .from('fuentes')
      .select('*, caso_fuentes(id, nota, casos(id, titulo, cliente_id, clientes(nombre)))')
      .order('updated_at', { ascending: false }),
  ) as unknown as FuenteConCasos[];
}

export async function obtenerFuente(id: string): Promise<FuenteConCasos | null> {
  return o(
    await supabase
      .from('fuentes')
      .select('*, caso_fuentes(id, nota, casos(id, titulo, cliente_id, clientes(nombre)))')
      .eq('id', id)
      .maybeSingle(),
  ) as unknown as FuenteConCasos | null;
}

export async function crearFuente(datos: DatosFuente): Promise<Fuente> {
  return o(await supabase.from('fuentes').insert(datos).select().single());
}

export async function actualizarFuente(id: string, datos: Partial<DatosFuente> & { verificada?: boolean }) {
  o(await supabase.from('fuentes').update(datos).eq('id', id).select('id'));
}

export async function borrarFuente(id: string, archivo?: string | null) {
  // Primero el PDF: si eso falla, la fuente sigue y se puede volver a intentar.
  if (archivo) {
    const r = await supabase.storage.from('mis-fuentes').remove([archivo]);
    if (r.error) throw new Error(r.error.message);
  }
  o(await supabase.from('fuentes').delete().eq('id', id).select('id'));
}

export async function vincularFuente(fuente_id: string, caso_id: string, nota: string | null) {
  o(await supabase.from('caso_fuentes').insert({ fuente_id, caso_id, nota }).select('id'));
}

export async function desvincularFuente(casoFuenteId: string) {
  o(await supabase.from('caso_fuentes').delete().eq('id', casoFuenteId).select('id'));
}

export type FuenteDeCaso = { id: string; nota: string | null; fuentes: Fuente | null };

export async function fuentesDeCaso(casoId: string): Promise<FuenteDeCaso[]> {
  return o(
    await supabase.from('caso_fuentes').select('id, nota, fuentes(*)').eq('caso_id', casoId).order('created_at'),
  ) as unknown as FuenteDeCaso[];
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

/** Lo que ya se sabe del caso, para proponer los datos de un expediente nuevo. */
export async function datosParaExpediente(casoId: string) {
  const [caso, problema] = await Promise.all([
    obtenerCaso(casoId),
    // Con «*», la consulta trae su jurisdicción si la base ya la tiene.
    supabase.from('problemas').select('camino, consultas(*)').eq('caso_id', casoId).limit(1).maybeSingle(),
  ]);
  return { caso, problema: o(problema) as (Pick<Problema, 'camino'> & { consultas: Pick<Consulta, 'jurisdiccion'> | null }) | null };
}

export async function crearExpediente(casoId: string, datos: DatosExpediente): Promise<Expediente> {
  const exp = o<Expediente>(await supabase.from('expedientes').insert({ ...datos, caso_id: casoId }).select().single());
  // Un caso sin tipo que estaba en consulta, negociación o mediación pasa a juicio o trámite.
  // Con tipo, el paso lo mueve el abogado.
  await supabase.from('casos').update({ etapa: 'tramite' }).eq('id', casoId).is('tipo', null).in('etapa', ['consulta', 'intimacion', 'negociacion', 'mediacion']);
  return exp;
}

export async function actualizarExpediente(
  id: string,
  datos: Partial<DatosExpediente & CambioDePaso & Pick<Expediente, 'estado' | 'tipo_proceso' | 'ejecucion_sentencia' | 'instancia' | 'promovio' | 'prueba_admitida_el'>>,
): Promise<void> {
  const r = await supabase.from('expedientes').update(datos).eq('id', id).select('id');
  if (r.error?.code === 'PGRST204') throw new Error('Esto todavía no se puede guardar: falta sumar estos campos a la base.');
  if (o(r).length === 0) throw new Error('No se guardó: el expediente ya no está o no tenés permiso.');
}

/** Borra el expediente con sus partes, movimientos, adjuntos y vencimientos. Las notas y entrevistas quedan en el caso. */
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
  vencimientos: Vencimiento[];
  pausas: PausaExpediente[];
};

export async function detalleExpediente(id: string): Promise<DetalleExpediente> {
  const [partes, movimientos, vencimientos, pausas] = await Promise.all([
    supabase.from('partes').select('*').eq('expediente_id', id).order('created_at'),
    supabase
      .from('movimientos')
      .select('*, adjuntos(*)')
      .eq('expediente_id', id)
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('vencimientos')
      .select('*')
      .eq('expediente_id', id)
      .order('cumplido')
      .order('fecha'),
    supabase.from('expediente_pausas').select('*').eq('expediente_id', id).order('desde', { ascending: false }),
  ]);
  const plazos = o<Vencimiento[]>(vencimientos);
  return {
    partes: o(partes),
    movimientos: o(movimientos),
    vencimientos: conSeguimiento(plazos, await seguimientos(plazos.map((v) => v.id))),
    pausas: o(pausas),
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
  impulsa: boolean | null;
}): Promise<Movimiento> {
  const mov = o<Movimiento>(await supabase.from('movimientos').insert(m).select().single());
  // Que el expediente suba en la lista de "recientes".
  await supabase.from('expedientes').update({ updated_at: new Date().toISOString() }).eq('id', m.expediente_id);
  return mov;
}

/** Movimiento con su archivo. Si el archivo no sube, borra el movimiento para no dejarlo a medias. */
export async function agregarMovimientoConArchivo(
  m: Parameters<typeof agregarMovimiento>[0],
  archivo: ArchivoAdjunto | null,
  userId: string,
): Promise<void> {
  const mov = await agregarMovimiento(m);
  if (!archivo) return;
  try {
    await subirAdjunto({
      userId,
      expedienteId: m.expediente_id,
      movimientoId: mov.id,
      uri: archivo.uri,
      nombre: archivo.name,
      mime: archivo.mimeType,
    });
  } catch (e) {
    await borrarMovimiento(mov).catch(() => undefined);
    throw e;
  }
}

export async function borrarMovimiento(mov: Movimiento) {
  const rutas = (mov.adjuntos ?? []).map((a) => a.storage_path);
  if (rutas.length > 0) {
    const r = await supabase.storage.from('adjuntos').remove(rutas);
    if (r.error) throw new Error(r.error.message);
  }
  o(await supabase.from('movimientos').delete().eq('id', mov.id).select('id'));
}

export async function marcarImpulso(id: string, impulsa: boolean) {
  o(await supabase.from('movimientos').update({ impulsa }).eq('id', id).select('id'));
}

// --- Caducidad de instancia ---------------------------------------------------

export async function agregarPausa(p: Omit<PausaExpediente, 'id'>) {
  o(await supabase.from('expediente_pausas').insert(p).select('id'));
}

export async function terminarPausa(id: string, hasta: string) {
  o(await supabase.from('expediente_pausas').update({ hasta }).eq('id', id).select('id'));
}

export async function borrarPausa(id: string) {
  o(await supabase.from('expediente_pausas').delete().eq('id', id).select('id'));
}

/** Un juicio en trámite con lo necesario para calcular su caducidad. */
export type JuicioEnTramite = Pick<
  Expediente,
  'id' | 'caratula' | 'numero' | 'organismo' | 'jurisdiccion' | 'tipo_proceso' | 'ejecucion_sentencia' | 'instancia' | 'promovio' | 'rol_cliente' | 'fecha_inicio' | 'prueba_admitida_el' | 'importacion_id'
> & {
  movimientos: Pick<Movimiento, 'id' | 'fecha' | 'titulo' | 'impulsa'>[];
  expediente_pausas: PausaExpediente[];
  casos: Pick<Caso, 'id' | 'titulo' | 'cliente_id'> & { clientes: Pick<Cliente, 'nombre'> | null };
};

export type JuicioConCaducidad = { juicio: JuicioEnTramite; estado: EstadoCaducidad };

/** Los juicios activos (o solo los de un caso) con el estado de su caducidad, si la app tiene las reglas de esa jurisdicción. */
export async function caducidades(casoId?: string): Promise<JuicioConCaducidad[]> {
  // De a mil, que es lo que da la base por pedido: con una planilla importada se pueden pasar.
  const juicios = await todas<JuicioEnTramite>((a, b) => {
    const consulta = supabase
      .from('expedientes')
      // Con «*», las columnas nuevas vienen cuando la base las tiene.
      .select('*, movimientos(id, fecha, titulo, impulsa), expediente_pausas(*), casos!inner(id, titulo, cliente_id, etapa, clientes(nombre))')
      .eq('tipo', 'judicial')
      .neq('jurisdiccion', 'otra')
      .eq('estado', 'activo')
      .neq('casos.etapa', 'cerrado');
    return (casoId ? consulta.eq('caso_id', casoId) : consulta).order('id').range(a, b);
  });
  const hoy = hoyISO();
  return juicios.flatMap((juicio) => {
    const estado = estadoDeCaducidad(juicio, juicio.expediente_pausas, hoy);
    return estado ? [{ juicio, estado }] : [];
  });
}

/** Nulo si la app no tiene las reglas de esa jurisdicción. */
export function estadoDeCaducidad(
  e: Pick<Expediente, 'jurisdiccion' | 'tipo_proceso' | 'ejecucion_sentencia' | 'instancia' | 'promovio' | 'rol_cliente' | 'fecha_inicio' | 'prueba_admitida_el' | 'importacion_id'> & {
    movimientos: Pick<Movimiento, 'id' | 'fecha' | 'titulo' | 'impulsa'>[];
  },
  pausas: PausaExpediente[],
  hoy: string,
): EstadoCaducidad | null {
  const { jurisdiccion } = e;
  return tienePlazos(jurisdiccion) ? calcularCaducidad({ ...e, jurisdiccion, pausas }, hoy) : null;
}

/** La vista «Expedientes»: todos los juicios activos (o uno solo), con lo que hace falta para seguirlos. */
export async function juiciosEnSeguimiento(expedienteId?: string): Promise<EnSeguimiento[]> {
  const juicios = await todas<JuicioSeguido>((a, b) => {
    const consulta = supabase
      .from('expedientes')
      .select(
        '*, movimientos(id, fecha, titulo, tipo, impulsa), expediente_pausas(*), vencimientos(id, titulo, fecha, cumplido), ' +
          'casos!inner(*, clientes(nombre, tipo, telefono, email), problemas(titulo, hechos, pretension))',
      )
      .eq('tipo', 'judicial')
      .eq('estado', 'activo')
      .neq('casos.etapa', 'cerrado');
    return (expedienteId ? consulta.eq('id', expedienteId) : consulta).order('id').range(a, b);
  });
  const hoy = hoyISO();
  return juicios.map((juicio) => ({ juicio, estado: estadoDeCaducidad(juicio, juicio.expediente_pausas, hoy) }));
}

/** Para los avisos del teléfono y el calendario: los juicios con el plazo corriendo. */
export function caducidadesParaAvisos(lista: JuicioConCaducidad[]): CaducidadParaAviso[] {
  return lista.flatMap(({ juicio, estado }) =>
    estado.clase === 'corre' && !estado.vencida
      ? [
          {
            id: juicio.id,
            lado: estado.lado,
            fecha: estado.lado === 'impulsar' ? estado.ultimoHabil : estado.pedirDesde,
            dudas: estado.sinConfirmar.length > 0,
            norma: estado.fuente.norma,
            caso: juicio.casos.titulo,
            cliente: juicio.casos.clientes?.nombre ?? null,
          },
        ]
      : [],
  );
}

/** Lo que el escrito de impulso y el pedido de caducidad toman del cálculo. */
export async function datosDeCaducidad(expedienteId: string): Promise<Record<string, string>> {
  const [expediente, { movimientos, pausas }] = await Promise.all([obtenerExpediente(expedienteId), detalleExpediente(expedienteId)]);
  if (!expediente) return {};
  const e = estadoDeCaducidad({ ...expediente, movimientos }, pausas, hoyISO());
  return e?.clase === 'corre' ? valoresParaEscrito(e) : {};
}

export async function agregarNota(caso_id: string, texto: string) {
  o(await supabase.from('notas').insert({ caso_id, texto }).select('id'));
}

export async function borrarNota(id: string) {
  o(await supabase.from('notas').delete().eq('id', id).select('id'));
}

export async function agregarVencimiento(v: {
  caso_id: string;
  expediente_id?: string | null;
  titulo: string;
  fecha: string;
  movimiento_id?: string | null;
}) {
  o(await supabase.from('vencimientos').insert({ ...v, origen: 'manual' }).select('id'));
}

export type VencimientoCalculado = {
  titulo: string;
  fecha: string;
  plazo_dias: number;
  tipo_dias: 'habiles_judiciales' | 'habiles_administrativos' | 'corridos';
  norma: string;
};

/** Vencimiento calculado por el motor de plazos: la base exige la norma. */
export async function agregarVencimientoCalculado(v: VencimientoCalculado & { caso_id: string; expediente_id?: string | null; cuenta_desde: string }) {
  await conCuentaDesde(v, (x) => supabase.from('vencimientos').insert({ ...x, origen: 'calculado' }).select('id'));
}

/** Guarda desde cuándo corre el plazo. Si la base todavía no tiene esa columna, guarda el resto. */
async function conCuentaDesde<T extends { cuenta_desde?: string | null }>(
  v: T,
  guardar: (x: T | Omit<T, 'cuenta_desde'>) => PromiseLike<{ data: { id: string }[] | null; error: { message: string; code?: string } | null }>,
) {
  let r = await guardar(v);
  if (r.error?.code === 'PGRST204' && r.error.message.includes('cuenta_desde')) {
    const { cuenta_desde: _sinColumna, ...resto } = v;
    r = await guardar(resto);
  }
  if (o(r).length === 0) throw new Error('No se guardó: el vencimiento ya no está o no tenés permiso.');
}

export type VencimientoAbierto = Vencimiento & {
  casos: VencimientoConCaso['casos'];
  expedientes: Pick<Expediente, 'id' | 'caratula' | 'numero' | 'organismo' | 'tipo' | 'tipo_proceso' | 'fuero' | 'jurisdiccion'> | null;
  movimientos: Pick<Movimiento, 'fecha' | 'titulo'> | null;
};

/** Un vencimiento con lo que hace falta para mostrar de dónde sale. */
export async function obtenerVencimiento(id: string): Promise<VencimientoAbierto | null> {
  const [v, anotado] = await Promise.all([
    supabase
      .from('vencimientos')
      .select(
        '*, casos(id, titulo, cliente_id, clientes(nombre)), expedientes(id, caratula, numero, organismo, tipo, tipo_proceso, fuero, jurisdiccion), movimientos(fecha, titulo)',
      )
      .eq('id', id)
      .maybeSingle(),
    seguimientos([id]),
  ]);
  const abierto = o<VencimientoAbierto | null>(v);
  return abierto && conSeguimiento([abierto], anotado)[0];
}

/** Corrige la fecha a mano, o el plazo y desde cuándo corre. */
export async function corregirVencimiento(
  id: string,
  cambios: { fecha: string; cuenta_desde?: string | null } | (Omit<VencimientoCalculado, 'titulo'> & { cuenta_desde: string; origen: 'calculado' }),
) {
  await conCuentaDesde(cambios, (x) => supabase.from('vencimientos').update(x).eq('id', id).select('id'));
}

/** Todo lo cargado, para ubicar a qué expediente, caso y cliente corresponde una cédula. */
export async function expedientesYCasos() {
  const [expedientes, casos, clientes] = await Promise.all([
    supabase.from('expedientes').select('id, caso_id, caratula, numero, estado, tipo, tipo_proceso, fuero, organismo, jurisdiccion, rol_cliente').order('updated_at', { ascending: false }),
    supabase.from('casos').select('id, cliente_id, titulo, etapa').order('updated_at', { ascending: false }),
    supabase.from('clientes').select('id, nombre').order('nombre'),
  ]);
  return {
    expedientes: o(expedientes) as Pick<
      Expediente,
      'id' | 'caso_id' | 'caratula' | 'numero' | 'estado' | 'tipo' | 'tipo_proceso' | 'fuero' | 'organismo' | 'jurisdiccion' | 'rol_cliente'
    >[],
    casos: o(casos) as Pick<Caso, 'id' | 'cliente_id' | 'titulo' | 'etapa'>[],
    clientes: o(clientes) as Pick<Cliente, 'id' | 'nombre'>[],
  };
}

type ExpedienteDeCedula = Pick<Expediente, 'caratula' | 'numero' | 'organismo' | 'tipo' | 'rol_cliente' | 'jurisdiccion'>;
type CasoDeCedula = Pick<Caso, 'titulo' | 'contraparte'> & {
  /** Id del cliente, o los datos de uno nuevo. */
  cliente: string | Pick<Cliente, 'nombre' | 'tipo'>;
};

/** Id del expediente, o los datos de uno nuevo con su caso (id o datos). */
export type DestinoDeCedula = string | { expediente: ExpedienteDeCedula; caso: string | CasoDeCedula };
export type CedulaCargada = { cliente_id: string; caso_id: string; expediente_id: string };

function parametrosDeDestino(destino: DestinoDeCedula) {
  if (typeof destino === 'string') return { p_expediente: destino };
  const { expediente, caso } = destino;
  if (typeof caso === 'string') return { p_expediente_nuevo: expediente, p_caso: caso };
  const { cliente, ...p_caso_nuevo } = caso;
  return {
    p_expediente_nuevo: expediente,
    p_caso_nuevo,
    ...(typeof cliente === 'string' ? { p_cliente: cliente } : { p_cliente_nuevo: cliente }),
  };
}

/** «Llegó una cédula»: la notificación, sus vencimientos y las tareas, de una vez. Todo o nada. */
export async function agendarCedula(c: {
  fecha: string;
  titulo: string;
  descripcion: string | null;
  /** `desde`: desde qué día corre, si no es el de esta notificación. */
  vencimientos: (VencimientoPropuesto & { desde?: string | null })[];
  tareas: { titulo: string; fecha: string }[];
  /** Completan el expediente si no los tenía. */
  fuero: string | null;
  tipo_proceso: TipoProceso | null;
  destino: DestinoDeCedula;
}): Promise<CedulaCargada> {
  const guardada = o(
    await supabase.rpc('agendar_cedula', {
      p_fecha: c.fecha,
      p_titulo: c.titulo,
      p_descripcion: c.descripcion,
      p_vencimientos: c.vencimientos.map(({ desde: _aparte, ...v }) => v),
      p_tareas: c.tareas,
      p_fuero: c.fuero,
      p_tipo_proceso: c.tipo_proceso,
      ...parametrosDeDestino(c.destino),
    }),
  ) as CedulaCargada;
  // Los que corren desde otro día, para mostrar bien la cuenta al abrirlos. Si no se puede guardar, la fecha queda igual.
  for (const v of c.vencimientos.filter((x) => x.desde && x.desde !== c.fecha)) {
    await supabase
      .from('vencimientos')
      .update({ cuenta_desde: v.desde })
      .eq('expediente_id', guardada.expediente_id)
      .eq('titulo', v.titulo)
      .eq('fecha', v.fecha)
      .is('cuenta_desde', null);
  }
  return guardada;
}

/** Los plazos confirmados de un proveído: entran todos o ninguno. */
export async function agregarVencimientos(
  donde: { caso_id: string; expediente_id: string; movimiento_id: string },
  vencimientos: (VencimientoPropuesto & { desde: string | null })[],
) {
  if (!vencimientos.length) return;
  const filas = vencimientos.map(({ desde, ...v }) => ({ ...v, ...donde, origen: v.plazo_dias ? 'calculado' : 'manual', cuenta_desde: desde }));
  let r = await supabase.from('vencimientos').insert(filas).select('id');
  // La base puede no tener todavía esa columna.
  if (r.error?.code === 'PGRST204' && r.error.message.includes('cuenta_desde')) {
    r = await supabase.from('vencimientos').insert(filas.map(({ cuenta_desde: _sinColumna, ...v }) => v)).select('id');
  }
  o(r);
}

export async function agregarTareas(caso_id: string, tareas: { titulo: string; fecha: string }[]) {
  if (tareas.length) o(await supabase.from('tareas').insert(tareas.map((t) => ({ ...t, caso_id }))).select('id'));
}

/** Agenda el plazo del problema en su caso, una sola vez; con null deja anotado que ya estaba. */
export async function agendarPlazoDelProblema(
  problemaId: string,
  v: ParaAgendar | null,
  desde?: { caso_id: string; cuenta_desde: string } | null,
  deFondo?: { casoId: string; fondo: ParaAgendar[] },
) {
  // Los de fondo van primero: si algo falla, el problema sigue sin marcar y se reintenta; los que ya entraron no se repiten.
  for (const { titulo, fecha, calculado, cuenta_desde } of deFondo?.fondo ?? []) {
    await conCuentaDesde({ caso_id: deFondo!.casoId, titulo, fecha, norma: calculado?.norma ?? null, cuenta_desde }, (x) =>
      supabase.from('vencimientos').insert({ ...x, origen: 'calculado' }).select('id'),
    );
  }
  o(
    await supabase.rpc('agendar_plazo_problema', {
      p_problema_id: problemaId,
      ...(v ? { p_titulo: v.titulo, p_fecha: v.fecha } : {}),
      ...(v?.calculado
        ? { p_plazo_dias: v.calculado.plazo_dias, p_tipo_dias: v.calculado.tipo_dias, p_norma: v.calculado.norma }
        : {}),
    }),
  );
  // Desde cuándo corre, para mostrar la cuenta al abrirlo. Si no se puede guardar, el vencimiento queda igual.
  if (v?.calculado && desde) {
    await supabase
      .from('vencimientos')
      .update({ cuenta_desde: desde.cuenta_desde })
      .eq('caso_id', desde.caso_id)
      .eq('titulo', v.titulo)
      .eq('fecha', v.fecha)
      .is('cuenta_desde', null);
  }
}

/**
 * Un plazo del expediente que también anotó el análisis es una sola tarea: se
 * marcan los dos, para que no quede uno pendiente.
 */
export async function marcarVencimiento(id: string, cumplido: boolean) {
  const v = await obtenerVencimiento(id);
  const copias = v ? copiasDe(v, await vencimientosDelCaso(v.caso_id)) : [];
  o(await supabase.from('vencimientos').update({ cumplido }).in('id', [id, ...copias.map((c) => c.id)]).select('id'));
}

/** Todos los del caso, también los que no son de un expediente. */
export async function vencimientosDelCaso(casoId: string): Promise<Vencimiento[]> {
  return o(await supabase.from('vencimientos').select('*').eq('caso_id', casoId).order('fecha')) as Vencimiento[];
}

export async function borrarVencimiento(id: string) {
  o(await supabase.from('vencimientos').delete().eq('id', id).select('id'));
}

// --- Adjuntos ---------------------------------------------------------------

export type ArchivoAdjunto = { uri: string; name: string; mimeType: string | null; size: number | null };

export function nombreSeguro(nombre: string) {
  return nombre.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-120);
}

/** Sube un archivo a la carpeta del expediente, sin registrarlo todavía. */
async function subirArchivoDeExpediente(args: { userId: string; expedienteId: string; uri: string; nombre: string; mime: string | null }) {
  const ruta = `${args.userId}/${args.expedienteId}/${Date.now()}-${nombreSeguro(args.nombre)}`;
  const cuerpo = await (await fetch(args.uri)).arrayBuffer();
  const subida = await supabase.storage.from('adjuntos').upload(ruta, cuerpo, {
    contentType: args.mime ?? 'application/octet-stream',
  });
  if (subida.error) throw new Error(subida.error.message);
  return { storage_path: ruta, nombre: args.nombre, mime: args.mime, tamano_bytes: cuerpo.byteLength };
}

export async function subirAdjunto(args: {
  userId: string;
  expedienteId: string;
  movimientoId: string;
  uri: string;
  nombre: string;
  mime: string | null;
}) {
  const archivo = await subirArchivoDeExpediente(args);
  const r = await supabase
    .from('adjuntos')
    .insert({ expediente_id: args.expedienteId, movimiento_id: args.movimientoId, ...archivo })
    .select('id');
  if (r.error) {
    // No dejar archivos huérfanos si falla el registro.
    await supabase.storage.from('adjuntos').remove([archivo.storage_path]);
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
  'id, caso_id, consulta_id, expediente_id, titulo, fecha_entrevista, tipo_audio, consentimiento_cliente, consentimiento_fecha, ' +
  'consentimiento_registrado_at, storage_path, nombre_archivo, mime, tamano_bytes, duracion_segundos, estado, ' +
  'error_mensaje, transcripcion, proveedor, modelo, transcripcion_iniciada_at, transcripta_at, apuntes, resumen, ' +
  'resumen_estado, resumen_error, resumen_modelo, resumen_iniciado_at, resumido_at, created_at';

/** Audios de un caso (y de la consulta de la que nació) o de una consulta. */
export async function listarEntrevistas(de: { casoId?: string; consultaId?: string | null }): Promise<Entrevista[]> {
  const filtros = [de.casoId && `caso_id.eq.${de.casoId}`, de.consultaId && `consulta_id.eq.${de.consultaId}`].filter(Boolean);
  if (filtros.length === 0) return [];
  return o(
    await supabase
      .from('entrevistas')
      .select(COLUMNAS_LISTA)
      .or(filtros.join(','))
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
  /** Un caso o una consulta (uno de los dos). */
  casoId?: string;
  consultaId?: string;
  uri: string;
  nombre: string;
  mime: string;
  titulo: string;
  fechaEntrevista: string;
  tipoAudio: TipoAudioEntrevista;
  consentimientoFecha: string;
  /** False para no gastar en el resumen cuando el audio se usa para otra cosa. */
  conResumen?: boolean;
}): Promise<{ id: string; errorTranscripcion: string | null }> {
  const carpeta = args.casoId ?? args.consultaId;
  if (!carpeta) throw new Error('Falta el caso o la consulta.');
  const ruta = `${args.userId}/${carpeta}/${Date.now()}-${nombreSeguro(args.nombre)}`;
  const cuerpo = await (await fetch(args.uri)).arrayBuffer();
  if (cuerpo.byteLength > MAX_BYTES_AUDIO) {
    throw new Error('El audio pesa más de 50 MB. Probá exportarlo en m4a o mp3 con menor calidad.');
  }
  const subida = await supabase.storage.from('entrevistas').upload(ruta, cuerpo, { contentType: args.mime });
  if (subida.error) throw new Error(subida.error.message);
  const r = await supabase
    .from('entrevistas')
    .insert({
      caso_id: args.casoId ?? null,
      consulta_id: args.consultaId ?? null,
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
    await transcribirEntrevista(r.data.id, args.conResumen);
  } catch (e) {
    errorTranscripcion = e instanceof Error ? e.message : String(e);
  }
  return { id: r.data.id, errorTranscripcion };
}

/** Pide al servidor que transcriba (o reintente) una entrevista. */
export async function transcribirEntrevista(id: string, conResumen = true): Promise<void> {
  await llamarServidor({ entrevista_id: id, resumir: conResumen });
}

/** Pide al servidor que (re)genere el resumen con IA de una entrevista ya transcripta. */
export async function resumirEntrevista(id: string): Promise<void> {
  await llamarServidor({ entrevista_id: id, accion: 'resumir' });
}

export async function llamarServidor(body: Record<string, string | number | boolean | string[]>, funcion = 'transcribir-entrevista'): Promise<void> {
  const { error } = await supabase.functions.invoke(funcion, { body });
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

// --- Honorarios y tiempo ----------------------------------------------------

export type DatosHonorarios = {
  acuerdos: AcuerdoHonorarios[];
  registros: RegistroTiempo[];
  cobros: Cobro[];
  fechasConsultas: string[];
};

/** Todo lo de honorarios de un cliente (para el resumen y el detalle). */
export async function honorariosDeCliente(clienteId: string): Promise<DatosHonorarios> {
  const [acuerdos, registros, cobros, consultas] = await Promise.all([
    supabase.from('acuerdos_honorarios').select('*').eq('cliente_id', clienteId).order('desde', { ascending: false }),
    supabase.from('registros_tiempo').select('*').eq('cliente_id', clienteId).order('fecha', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('cobros').select('*').eq('cliente_id', clienteId).order('fecha', { ascending: false }),
    supabase.from('consultas').select('fecha').eq('cliente_id', clienteId),
  ]);
  return {
    acuerdos: o<AcuerdoHonorarios[]>(acuerdos),
    registros: o<RegistroTiempo[]>(registros),
    cobros: o<Cobro[]>(cobros),
    fechasConsultas: o<{ fecha: string }[]>(consultas).map((c) => c.fecha),
  };
}

/** De a mil, que es lo máximo que devuelve la base por vez: un saldo con cobros de menos estaría mal. */
export async function todas<T>(pagina: (desde: number, hasta: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const filas: T[] = [];
  for (;;) {
    const r = await pagina(filas.length, filas.length + 999);
    if (r.error) throw new Error(r.error.message);
    const nuevas = (r.data ?? []) as T[];
    filas.push(...nuevas);
    if (nuevas.length < 1000) return filas;
  }
}

/** Lo que hace falta para decir cómo paga cada cliente. A la secretaría la base no le devuelve nada. */
export async function honorariosDeTodos(mes: string): Promise<Pick<DatosHonorarios, 'acuerdos' | 'cobros' | 'registros'>> {
  const [acuerdos, cobros, registros] = await Promise.all([
    todas<AcuerdoHonorarios>((a, b) => supabase.from('acuerdos_honorarios').select('*').order('id').range(a, b)),
    todas<Cobro>((a, b) => supabase.from('cobros').select('*').order('id').range(a, b)),
    todas<RegistroTiempo>((a, b) => supabase.from('registros_tiempo').select('*').gte('fecha', `${mes}-01`).order('id').range(a, b)),
  ]);
  return { acuerdos, cobros, registros };
}

export type DatosAcuerdo = Pick<
  AcuerdoHonorarios,
  'cliente_id' | 'caso_id' | 'modalidad' | 'moneda' | 'monto' | 'cuotas' | 'horas_incluidas' | 'consultas_incluidas' | 'porcentaje' | 'desde' | 'hasta' | 'notas'
>;

export async function crearAcuerdo(datos: DatosAcuerdo) {
  o(await supabase.from('acuerdos_honorarios').insert(datos).select('id'));
}

export async function terminarAcuerdo(id: string, hasta: string) {
  o(await supabase.from('acuerdos_honorarios').update({ hasta }).eq('id', id).select('id'));
}

export async function borrarAcuerdo(id: string) {
  o(await supabase.from('acuerdos_honorarios').delete().eq('id', id).select('id'));
}

/** El cronómetro en marcha del abogado, si hay uno (de cualquier cliente). */
export async function cronometroEnMarcha(): Promise<(RegistroTiempo & { clientes: { nombre: string } | null }) | null> {
  const filas = o<(RegistroTiempo & { clientes: { nombre: string } | null })[]>(
    await supabase.from('registros_tiempo').select('*, clientes(nombre)').eq('origen', 'cronometro').is('fin', null).limit(1),
  );
  return filas[0] ?? null;
}

export async function iniciarCronometro(args: { cliente_id: string; caso_id?: string | null; descripcion?: string | null }) {
  const enMarcha = await cronometroEnMarcha();
  if (enMarcha) {
    throw new Error(`Ya hay un cronómetro en marcha${enMarcha.clientes ? ` para ${enMarcha.clientes.nombre}` : ''}. Paralo primero.`);
  }
  o(
    await supabase
      .from('registros_tiempo')
      .insert({ ...args, origen: 'cronometro', inicio: new Date().toISOString(), fecha: hoyISO() })
      .select('id'),
  );
}

export async function pararCronometro(id: string) {
  // Los minutos los calcula la base con el inicio y el fin.
  o(await supabase.from('registros_tiempo').update({ fin: new Date().toISOString() }).eq('id', id).select('id'));
}

export async function cargarTiempo(args: {
  cliente_id: string;
  caso_id?: string | null;
  fecha: string;
  minutos: number;
  descripcion: string | null;
}) {
  o(await supabase.from('registros_tiempo').insert({ ...args, origen: 'manual' }).select('id'));
}

export async function corregirTiempo(id: string, minutos: number) {
  o(await supabase.from('registros_tiempo').update({ minutos }).eq('id', id).select('id'));
}

export async function borrarTiempo(id: string) {
  o(await supabase.from('registros_tiempo').delete().eq('id', id).select('id'));
}

export async function registrarCobro(args: Pick<Cobro, 'cliente_id' | 'caso_id' | 'acuerdo_id' | 'fecha' | 'monto' | 'moneda' | 'concepto' | 'medio'>) {
  o(await supabase.from('cobros').insert(args).select('id'));
}

export async function borrarCobro(id: string) {
  o(await supabase.from('cobros').delete().eq('id', id).select('id'));
}

export async function minutosEstimados(userId: string): Promise<{ minutos_por_analisis: number; minutos_por_busqueda: number } | null> {
  // Con estudio, también se ven los perfiles de los colegas: se filtra el propio.
  return o(await supabase.from('perfiles').select('minutos_por_analisis, minutos_por_busqueda').eq('id', userId).maybeSingle());
}

export async function guardarMinutosEstimados(userId: string, datos: { minutos_por_analisis: number; minutos_por_busqueda: number }) {
  o(await supabase.from('perfiles').update(datos).eq('id', userId).select('id'));
}

// --- Cédulas ----------------------------------------------------------------

/**
 * Manda una cédula (PDF o fotos) al servidor para que la IA lea los datos. El
 * primer archivo es la cédula; los demás, sus otras hojas o lo que acompaña. No se guardan. Devuelve la lectura ya validada contra las reglas.
 * `provincias`: donde trabaja el abogado, para que se lean sus plazos y no los de todas.
 */
export async function leerCedula(archivos: ArchivoAdjunto[], provincias: string[], senal?: AbortSignal) {
  const abiertos = await abrirParaLeer(archivos);
  const { lectura } = await pedirLectura<{ lectura: LecturaIA }>(abiertos, { reglas: reglasParaLeer(provincias), provincias }, senal);
  return { ...interpretarLectura(lectura, hoyISO()), archivos: archivosDeLaCedula(abiertos[0].buffer) };
}

/** Manda un PDF del expediente para que la IA proponga el movimiento. No guarda nada. */
export async function leerMovimiento(archivo: ArchivoAdjunto, numero: string | null): Promise<MovimientoPropuesto> {
  const { movimiento } = await pedirLectura<{ movimiento?: MovimientoIA }>(await abrirParaLeer([archivo]), { modo: 'movimiento' });
  if (!movimiento) throw new Error('El servidor todavía no sabe leer estos documentos.');
  return interpretarMovimiento(movimiento, hoyISO(), numero);
}

/** Manda el texto de un proveído para que la IA proponga el movimiento y el próximo paso. No guarda nada. */
export async function leerProveido(expedienteId: string, texto: string, reglas: ReturnType<typeof reglasParaLeer>): Promise<ProveidoPropuesto> {
  const { data, error } = await supabase.functions.invoke('leer-proveido', { body: { expediente_id: expedienteId, texto, reglas } });
  if (error instanceof FunctionsHttpError) {
    const cuerpo = await error.context.json().catch(() => null);
    throw new Error(cuerpo?.error ?? 'No se pudo leer el texto. Probá de nuevo o completá los datos a mano.');
  }
  if (error || !data?.lectura) throw new Error('No se pudo comunicar con el servidor. Revisá la conexión y probá de nuevo.');
  return interpretarProveido(data.lectura as ProveidoIA, texto, hoyISO());
}

/** Un poco más que lo que espera el servidor (150 segundos). */
const ESPERA_LECTURA = 155_000;

type Abierto = { buffer: ArrayBuffer; mime: string };

/** Abre los archivos y controla el tipo y el tamaño, que se cuenta sobre todos juntos. */
async function abrirParaLeer(archivos: ArchivoAdjunto[]): Promise<Abierto[]> {
  const muyGrande = archivos.length > 1 ? 'Los archivos juntos superan los 10 MB.' : 'El archivo supera los 10 MB.';
  if (archivos.reduce((n, a) => n + (a.size ?? 0), 0) > MAX_BYTES_CEDULA) throw new Error(muyGrande);
  const abiertos: Abierto[] = [];
  for (const a of archivos) {
    const mime = mimeDeCedula(a.name, a.mimeType);
    if (!mime) throw new Error('Subí un PDF o una foto JPG, PNG o WEBP.');
    abiertos.push({ buffer: await (await fetch(a.uri)).arrayBuffer(), mime });
  }
  if (abiertos.reduce((n, a) => n + a.buffer.byteLength, 0) > MAX_BYTES_CEDULA) throw new Error(muyGrande);
  return abiertos;
}

async function pedirLectura<T>(abiertos: Abierto[], extra: Record<string, unknown>, senal?: AbortSignal): Promise<T> {
  const [primero, ...adjuntos] = abiertos.map((a) => ({ archivo_base64: aBase64(a.buffer), mime: a.mime }));
  // Antes de subir el archivo: si la sesión se cerró en otro lado, la app vuelve al ingreso.
  if (await sesionCerrada()) throw new Error('Tu sesión se cerró. Volvé a ingresar.');
  const { data, error } = await supabase.functions.invoke('leer-cedula', {
    body: { ...primero, ...(adjuntos.length ? { adjuntos } : {}), ...extra },
    timeout: ESPERA_LECTURA,
    signal: senal,
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const cuerpo = await error.context.json().catch(() => null);
      if (cuerpo?.error) throw new Error(cuerpo.error);
    }
    if (error.context?.name === 'AbortError' || error.context?.status === 504) {
      throw new Error('La lectura tardó demasiado. Probá de nuevo o completá los datos a mano.');
    }
    throw new Error('No se pudo comunicar con el servidor. Revisá la conexión y probá de nuevo.');
  }
  return data as T;
}

// --- Escritos ---------------------------------------------------------------

/** Lo del abogado que se completa solo en los escritos. */
export type MisDatos = {
  nombre: string | null;
  matricula: string | null;
  domicilio_constituido: string | null;
  domicilio_electronico: string | null;
};

export async function misDatos(userId: string): Promise<MisDatos> {
  // Con estudio, también se ven los perfiles de los colegas: se filtra el propio.
  return (
    o(
      await supabase
        .from('perfiles')
        .select('nombre, matricula, domicilio_constituido, domicilio_electronico')
        .eq('id', userId)
        .maybeSingle(),
    ) ?? { nombre: null, matricula: null, domicilio_constituido: null, domicilio_electronico: null }
  );
}

export async function guardarMisDatos(userId: string, datos: MisDatos) {
  o(await supabase.from('perfiles').update(datos).eq('id', userId).select('id'));
}

/** La provincia donde trabaja el abogado: con ella nacen sus casos nuevos. */
export async function miJurisdiccion(userId: string): Promise<Jurisdiccion> {
  const r = o(await supabase.from('perfiles').select('jurisdiccion').eq('id', userId).maybeSingle()) as { jurisdiccion: Jurisdiccion } | null;
  return r?.jurisdiccion ?? 'tdf';
}

export async function guardarMiJurisdiccion(userId: string, jurisdiccion: Jurisdiccion) {
  o(await supabase.from('perfiles').update({ jurisdiccion }).eq('id', userId).select('id'));
}

/** El último expediente del caso de la consulta: su provincia manda sobre la elegida en la entrevista. Null si no hay. */
export async function expedienteDelCaso(casoIds: string[]): Promise<Pick<Expediente, 'jurisdiccion' | 'fecha_inicio' | 'tipo'> | null> {
  if (casoIds.length === 0) return null;
  return o(
    await supabase.from('expedientes').select('jurisdiccion, fecha_inicio, tipo').in('caso_id', casoIds).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ) as Pick<Expediente, 'jurisdiccion' | 'fecha_inicio' | 'tipo'> | null;
}

/** Los datos de la liquidación laboral que ya se cargaron para un problema. */
export async function liquidacionGuardada(problemaId: string): Promise<string | null> {
  const r = o(await supabase.from('problema_respuestas').select('respuesta').eq('problema_id', problemaId).eq('pregunta', PREGUNTA_LIQUIDACION).limit(1).maybeSingle()) as { respuesta: string } | null;
  return r?.respuesta ?? null;
}

/** Lo que se completó en los escritos del problema. Sin la migración, nada. */
export async function datosGuardados(problemaId: string): Promise<DatosGuardados> {
  return (await leerGuardados(problemaId)) ?? {};
}

/** null si no se pudo leer: ahí no hay que escribir, porque borraría lo anterior. */
async function leerGuardados(problemaId: string): Promise<DatosGuardados | null> {
  const { data, error } = await supabase.from('problemas').select('datos_escritos').eq('id', problemaId).maybeSingle();
  return error || !data ? null : ((data.datos_escritos as DatosGuardados | null) ?? {});
}

/** Guarda un dato completado para los otros escritos y devuelve todos. Se lee antes para no pisar lo que se cargó en otra pantalla. */
export async function guardarDatoDelEscrito(problemaId: string, pendiente: string, valor: string): Promise<DatosGuardados> {
  const antes = await leerGuardados(problemaId);
  const datos = conDato(antes ?? {}, pendiente, valor);
  if (!antes) return datos;
  const { error } = await supabase.from('problemas').update({ datos_escritos: datos }).eq('id', problemaId);
  // El escrito ya quedó completo: si esto falla, a lo sumo se vuelve a pedir en el próximo.
  if (error) console.warn('datos_escritos', error.message);
  return datos;
}

/** Lo que ya está cargado y puede ir en un escrito del caso. No sale del dispositivo hacia la IA. */
export async function datosParaCompletar(clienteId: string, casoId: string | null, userId: string): Promise<DatosDelEscrito> {
  const [cliente, expedientes, yo] = await Promise.all([
    supabase.from('clientes').select('nombre, documento, domicilio').eq('id', clienteId).maybeSingle(),
    casoId ? supabase.from('expedientes').select('caratula, numero, organismo, tipo, rol_cliente').eq('caso_id', casoId) : null,
    misDatos(userId),
  ]);
  const c = o(cliente) as Pick<Cliente, 'nombre' | 'documento' | 'domicilio'> | null;
  const exps = (expedientes ? o(expedientes) : []) as Pick<Expediente, 'caratula' | 'numero' | 'organismo' | 'tipo' | 'rol_cliente'>[];
  // Con más de un expediente no se sabe a cuál va el escrito.
  const exp = exps.length === 1 ? exps[0] : null;
  return {
    cliente: c?.nombre,
    documento: c?.documento,
    domicilio_real: c?.domicilio,
    caratula: exp?.caratula,
    numero: exp?.numero,
    juzgado: exp?.tipo === 'judicial' ? exp.organismo : null,
    organismo: exp?.organismo,
    rol_cliente: exp?.rol_cliente ? `parte ${NOMBRE_ROL[exp.rol_cliente].toLowerCase()}` : null,
    letrado: yo.nombre,
    matricula: yo.matricula,
    domicilio_constituido: yo.domicilio_constituido,
    domicilio_electronico: yo.domicilio_electronico,
  };
}

/** Guarda un escrito armado con una plantilla, sin IA, junto con los proyectos del análisis. */
export async function crearDesdePlantilla(e: {
  problema_id: string;
  tipo: string;
  titulo: string;
  lado: 'particular' | 'administracion';
  paso: string | null;
  texto: string;
}): Promise<string> {
  return o<{ id: string }>(await supabase.from('problema_escritos').insert({ ...e, estado: 'listo' }).select('id').single()).id;
}

export type Escrito = {
  id: string;
  caso_id: string;
  expediente_id: string | null;
  modelo: string;
  titulo: string;
  sumilla: string;
  cuerpo: string;
  valores: Record<string, string>;
  updated_at: string;
} & Presentacion;

export async function listarEscritos(expedienteId: string): Promise<Escrito[]> {
  return o(
    await supabase.from('escritos').select('*').eq('expediente_id', expedienteId).order('updated_at', { ascending: false }),
  );
}

export type EscritosDeLaFicha = {
  /** El último problema validado del caso; `listo` si ya está su análisis. */
  analisis: { problemaId: string; consultaId: string; listo: boolean } | null;
  /** La última contestación de demanda redactada con el análisis. */
  contestacion: (Pick<EscritoProblema, 'id' | 'problema_id' | 'estado' | 'presentado_el'> & { consultaId: string }) | null;
  /** Los armados desde el expediente, del más nuevo al más viejo (sin el texto). */
  escritos: Pick<Escrito, 'id' | 'modelo' | 'titulo' | 'presentado_el'>[];
};

/** Qué hay hecho para cumplir el próximo vencimiento del expediente. */
export async function escritosDeLaFicha(casoId: string, expedienteId: string): Promise<EscritosDeLaFicha> {
  const [problemas, escritos] = await Promise.all([
    supabase.from('problemas').select('id, consulta_id, tablero_estado').eq('caso_id', casoId).eq('estado', 'aceptado').order('created_at', { ascending: false }),
    supabase.from('escritos').select('id, modelo, titulo, presentado_el').eq('expediente_id', expedienteId).order('updated_at', { ascending: false }),
  ]);
  const suyos = o(problemas) as Pick<Problema, 'id' | 'consulta_id' | 'tablero_estado'>[];
  const elegido = suyos.find((p) => p.tablero_estado === 'listo') ?? suyos[0];
  const hecha = suyos.length ? (await listarProyectos(suyos.map((p) => p.id))).find((e) => e.tipo === 'contestacion-demanda' && e.estado !== 'error') : undefined;
  return {
    analisis: elegido ? { problemaId: elegido.id, consultaId: elegido.consulta_id, listo: elegido.tablero_estado === 'listo' } : null,
    contestacion: hecha ? { ...hecha, consultaId: suyos.find((p) => p.id === hecha.problema_id)!.consulta_id } : null,
    escritos: o(escritos) as EscritosDeLaFicha['escritos'],
  };
}

export async function obtenerEscrito(id: string): Promise<Escrito | null> {
  return o(await supabase.from('escritos').select('*').eq('id', id).maybeSingle());
}

/** Lo que se completó en el último escrito de esos modelos en el caso; vacío si no hay. */
export async function datosDeOtroEscrito(casoId: string, modelos: string[]): Promise<Escrito['valores']> {
  const r = await supabase.from('escritos').select('valores').eq('caso_id', casoId).in('modelo', modelos).order('updated_at', { ascending: false }).limit(1).maybeSingle();
  return (o(r) as Pick<Escrito, 'valores'> | null)?.valores ?? {};
}

/** Los gastos de los hijos ya cargados por rubro en los montos o en las preguntas al cliente, para la demanda por bloques. */
export async function gastosCargadosDelCaso(casoId: string): Promise<Record<string, string>> {
  const r = await supabase.from('problema_respuestas').select('pregunta, respuesta, problemas!inner(caso_id)').eq('problemas.caso_id', casoId);
  return gastosParaLaDemanda(o(r) as unknown as Pick<RespuestaProblema, 'pregunta' | 'respuesta'>[]);
}

/** Con patrocinio o como apoderado, según los escritos anteriores del cliente. */
export async function presentacionHabitual(clienteId: string, expedienteId: string | null): Promise<string> {
  const r = await supabase
    .from('escritos')
    .select('expediente_id, presentado_el, presentacion:valores->>presentacion, casos!inner(cliente_id)')
    .eq('casos.cliente_id', clienteId)
    .not('valores->>presentacion', 'is', null)
    .order('created_at', { ascending: false })
    .limit(50);
  return presentacionSugerida(o(r) as unknown as Parameters<typeof presentacionSugerida>[0], expedienteId);
}

export async function guardarEscrito(
  datos: Pick<Escrito, 'caso_id' | 'expediente_id' | 'modelo' | 'titulo' | 'sumilla' | 'cuerpo' | 'valores'> & { id?: string },
): Promise<string> {
  const { id, ...resto } = datos;
  if (id) {
    o(await supabase.from('escritos').update(resto).eq('id', id).select('id'));
    return id;
  }
  return o<{ id: string }>(await supabase.from('escritos').insert(resto).select('id').single()).id;
}

export async function borrarEscrito(id: string) {
  o(await supabase.from('escritos').delete().eq('id', id).select('id'));
}

/** De dónde sale el escrito: redactado desde el análisis o armado con un modelo. */
export type OrigenEscrito = 'proyecto' | 'modelo';

export type DatosParaPresentar = {
  expedientes: Pick<Expediente, 'id' | 'numero' | 'caratula' | 'tipo'>[];
  /** Solo lo pendiente del caso. */
  vencimientos: Pick<Vencimiento, 'id' | 'titulo' | 'fecha'>[];
  tareas: Pick<Tarea, 'id' | 'titulo'>[];
};

export async function datosParaPresentar(casoId: string): Promise<DatosParaPresentar> {
  const [expedientes, vencimientos, tareas] = await Promise.all([
    supabase.from('expedientes').select('id, numero, caratula, tipo').eq('caso_id', casoId).order('created_at'),
    supabase.from('vencimientos').select('id, titulo, fecha').eq('caso_id', casoId).eq('cumplido', false).order('fecha'),
    supabase.from('tareas').select('id, titulo').eq('caso_id', casoId).eq('hecha', false).order('created_at'),
  ]);
  return { expedientes: o(expedientes), vencimientos: o(vencimientos), tareas: o(tareas) };
}

/**
 * Deja el escrito como presentado: suma el movimiento «Escrito propio» con la
 * constancia y cierra lo que se eligió. Sin expediente, la constancia queda en
 * los documentos del análisis. Si algo falla, no queda nada a medias.
 */
export async function presentarEscrito(p: {
  origen: OrigenEscrito;
  escritoId: string;
  userId: string;
  fecha: string;
  expedienteId: string | null;
  /** Para guardar la constancia cuando no hay expediente. */
  consultaId: string | null;
  impulsa: boolean | null;
  constancia: ArchivoAdjunto | null;
  vencimientos: string[];
  tareas: string[];
}): Promise<void> {
  let adjunto: { storage_path: string; nombre: string; mime: string | null; tamano_bytes: number } | null = null;
  let deshacer = async () => {};
  if (p.constancia && p.expedienteId) {
    const { uri, name, mimeType } = p.constancia;
    adjunto = await subirArchivoDeExpediente({ userId: p.userId, expedienteId: p.expedienteId, uri, nombre: name, mime: mimeType });
    const ruta = adjunto.storage_path;
    deshacer = async () => void (await supabase.storage.from('adjuntos').remove([ruta]));
  } else if (p.constancia && p.consultaId) {
    const { uri, name, mimeType } = p.constancia;
    const id = await subirDocumento({ userId: p.userId, consultaId: p.consultaId, uri, nombre: name, mime: mimeType ?? 'application/pdf', sinTildar: true });
    deshacer = async () => {
      const doc = o<Pick<DocumentoConsulta, 'id' | 'storage_path'>>(
        await supabase.from('consulta_documentos').select('id, storage_path').eq('id', id).single(),
      );
      await borrarDocumento(doc);
    };
  }
  const r = await supabase.rpc('presentar_escrito', {
    p_fecha: p.fecha,
    [p.origen === 'proyecto' ? 'p_proyecto' : 'p_escrito']: p.escritoId,
    p_expediente: p.expedienteId,
    p_impulsa: p.impulsa,
    p_adjunto: adjunto,
    p_vencimientos: p.vencimientos,
    p_tareas: p.tareas,
  });
  if (r.error) {
    await deshacer().catch(() => undefined);
    throw new Error(r.error.message);
  }
}

/** Quita la marca de presentado y borra el movimiento que se había cargado, con su constancia. */
export async function quitarPresentacion(origen: OrigenEscrito, escritoId: string, movimientoId: string | null) {
  if (movimientoId) {
    const mov = o<Movimiento | null>(await supabase.from('movimientos').select('*, adjuntos(*)').eq('id', movimientoId).maybeSingle());
    if (mov) await borrarMovimiento(mov);
  }
  o(
    await supabase
      .from(origen === 'proyecto' ? 'problema_escritos' : 'escritos')
      .update({ presentado_el: null, presentado_en: null })
      .eq('id', escritoId)
      .select('id'),
  );
}

/**
 * Datos comunes para completar un escrito: expediente, cliente y perfil del
 * abogado que lo arma. Lo que no está cargado queda vacío.
 */
export async function datosParaEscrito(expedienteId: string, userId: string): Promise<Record<string, string>> {
  const exp = o<Expediente>(await supabase.from('expedientes').select('*').eq('id', expedienteId).single());
  const [caso, partes, perfil] = await Promise.all([
    supabase.from('casos').select('clientes(nombre, documento, domicilio)').eq('id', exp.caso_id).maybeSingle(),
    supabase.from('partes').select('nombre, rol, es_cliente').eq('expediente_id', expedienteId),
    misDatos(userId),
  ]);
  const ficha = caso.data?.clientes as unknown as { nombre: string; documento: string | null; domicilio: string | null } | null;
  const cliente = ficha?.nombre ?? '';
  const parteCliente = (partes.data ?? []).find((p) => p.es_cliente);
  const rol = (parteCliente?.rol ?? exp.rol_cliente) as RolParte | null;
  // La otra parte, según la carátula: es quien demanda (o reconviene, si el cliente es la actora).
  const contraria = leerCaratula(exp.caratula).partes.find((p) => p.rol === (rol === 'actora' ? 'demandada' : 'actora'));
  return {
    actora: contraria?.nombre ?? '',
    otra_parte: contraria?.nombre ?? '',
    // La ficha puede tener un CUIT: donde se pide el DNI, no va.
    documento: /^\d{7,8}$/.test((ficha?.documento ?? '').replace(/\D/g, '')) ? ficha!.documento! : '',
    domicilio_real: ficha?.domicilio ?? '',
    organismo: exp.organismo ?? '',
    caratula: exp.caratula ?? '',
    numero: exp.numero ?? '',
    cliente: parteCliente?.nombre ?? cliente,
    rol_cliente: rol ? `parte ${NOMBRE_ROL[rol].toLowerCase()}` : '',
    letrado: perfil.nombre ?? '',
    matricula: perfil.matricula ?? '',
    domicilio: perfil.domicilio_constituido ?? '',
  };
}

/** Redacta con IA la aclaratoria o la reposición de un expediente (consume IA). No la guarda. */
export async function redactarRecurso(datos: {
  expediente_id: string;
  tipo: string;
  regla: string;
  resolucion: string;
  pedido: string;
  apelacion: boolean;
}): Promise<{ sumilla: string; cuerpo: string; avisos: string[] }> {
  const { data, error } = await supabase.functions.invoke('redactar-recurso', { body: datos });
  if (error instanceof FunctionsHttpError) {
    const cuerpo = await error.context.json().catch(() => null);
    throw new Error(cuerpo?.error ?? 'La IA no pudo redactar el escrito. Probá de nuevo.');
  }
  if (error || !data?.cuerpo) throw new Error('No se pudo comunicar con el servidor. Revisá la conexión y probá de nuevo.');
  return data;
}

// --- Cupo de IA -------------------------------------------------------------

export type CupoGrupo = { grupo: 'analisis' | 'cedula' | 'audio'; usado: number; limite: number | null; queda: number | null };

export type PlanIA = 'gratuito' | 'pago' | 'pruebas';

/** El plan vigente. Null si la base no tiene la migración de topes. */
export async function miPlan(): Promise<PlanIA | null> {
  const { data, error } = await supabase.rpc('mi_plan');
  return !error && (data === 'gratuito' || data === 'pago' || data === 'pruebas') ? data : null;
}

/** Uso del mes y cupo del plan (null = sin límite). Vacío si la base no tiene la migración. */
export async function miCupo(): Promise<CupoGrupo[]> {
  const { data, error } = await supabase.rpc('mi_cupo');
  if (error || !Array.isArray(data)) return [];
  return (data as CupoGrupo[]).map((f) => ({
    ...f,
    usado: Number(f.usado),
    limite: f.limite === null ? null : Number(f.limite),
    queda: f.queda === null ? null : Number(f.queda),
  }));
}

// --- Avisos por correo de los portales ----------------------------------------------

/** Dominio que recibe los avisos. Sin configurar, la app no los ofrece. */
export const DOMINIO_AVISOS = process.env.EXPO_PUBLIC_DOMINIO_AVISOS || null;

export async function misAvisosPortal(): Promise<AvisoPortal[]> {
  return o(
    await supabase.from('avisos_portal').select('id, portal, asunto, texto, recibido_el').order('recibido_el', { ascending: false }),
  );
}

/** La dirección a la que el abogado reenvía los avisos, o null si todavía no la pidió. */
export async function miDireccionDeAvisos(): Promise<string | null> {
  const buzon = o(await supabase.from('buzones_avisos').select('clave').maybeSingle()) as { clave: string } | null;
  return buzon ? `${buzon.clave}@${DOMINIO_AVISOS}` : null;
}

/** Crea la dirección, o la cambia: la anterior deja de recibir. */
export async function nuevaDireccionDeAvisos(): Promise<void> {
  o(await supabase.rpc('nuevo_buzon_avisos'));
}

/** Resuelto o descartado, el aviso se borra. */
export async function resolverAviso(id: string): Promise<void> {
  o(await supabase.from('avisos_portal').delete().eq('id', id).select('id'));
}
