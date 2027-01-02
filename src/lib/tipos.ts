import type { PlazoDeFondoGuardado } from '../../supabase/functions/_shared/plazos-de-fondo';
import type { CambiosDelCuadro, Cuadro } from '../../supabase/functions/_shared/cuadro';
import type { Alcance, Cambio } from '../../supabase/functions/_shared/dialogo';
import type { DecisionDePunto, PuntoCritico } from '../../supabase/functions/_shared/lectura-critica';
import type { Defensa } from '../../supabase/functions/_shared/defensas';
import type { ClaseGuardada } from '../../supabase/functions/_shared/preguntas';
import type { ReclamosDelProblema } from '../../supabase/functions/_shared/reclamos';
import type { Jurisdiccion } from './portales/portales';
import type { Instancia, MotivoPausa, Promotor, TipoProceso } from './plazos/caducidad';

// Tipos que reflejan las tablas de supabase/migrations.

export type TipoExpediente = 'judicial' | 'administrativo';
export type EstadoExpediente = 'activo' | 'archivado';
export type RolParte = 'actora' | 'demandada' | 'tercero' | 'recurrente' | 'organismo' | 'otro';
export type TipoMovimiento =
  | 'cedula'
  | 'providencia'
  | 'resolucion'
  | 'escrito_propio'
  | 'escrito_contraparte'
  | 'audiencia'
  | 'nota'
  | 'otro';

// --- Clientes y casos --------------------------------------------------------

export type TipoCliente = 'persona' | 'empresa';
export type EtapaCaso = 'consulta' | 'intimacion' | 'negociacion' | 'mediacion' | 'tramite' | 'cerrado';
/** De él dependen las etapas del caso (ver src/lib/etapas.ts). */
export type TipoCaso = 'consulta' | 'reclamo_pago' | 'sumario' | 'mixto' | 'juicio';
export type ResultadoCaso =
  | 'acuerdo'
  | 'acuerdo_mediacion'
  | 'sentencia'
  | 'resolucion_administrativa'
  | 'desistimiento'
  | 'sin_avance'
  | 'otro';

export type Cliente = {
  id: string;
  user_id: string;
  tipo: TipoCliente;
  nombre: string;
  documento: string | null;
  telefono: string | null;
  email: string | null;
  domicilio: string | null;
  contacto: string | null;
  observaciones: string | null;
  created_at: string;
  updated_at: string;
};

export type DatosCliente = Pick<
  Cliente,
  'tipo' | 'nombre' | 'documento' | 'telefono' | 'email' | 'domicilio' | 'contacto' | 'observaciones'
>;

export type Caso = {
  id: string;
  user_id: string;
  cliente_id: string;
  consulta_id: string | null;
  titulo: string;
  materia: string | null;
  contraparte: string | null;
  descripcion: string | null;
  /** Etapa general; con tipo, la acompaña el paso. */
  etapa: EtapaCaso;
  tipo: TipoCaso | null;
  /** El paso actual dentro del tipo; nulo si no tiene tipo. */
  paso: string | null;
  pasos_hechos: string[];
  resultado: ResultadoCaso | null;
  resultado_detalle: string | null;
  fecha_inicio: string;
  fecha_cierre: string | null;
  /** Cómo acordaron avisarle; nulo si no se eligió. Falta si la base no tiene la migración. */
  medio_aviso?: MedioAviso | null;
  /** El horario para llamar o el otro teléfono. */
  medio_aviso_detalle?: string | null;
  created_at: string;
  updated_at: string;
};

export type MedioAviso = 'whatsapp' | 'persona' | 'llamada' | 'otro';

/** Un aviso al cliente que el abogado confirmó, o que prefirió no mandar. */
export type AvisoCliente = {
  id: string;
  caso_id: string;
  clase: 'movimiento' | 'delicado' | 'sin_novedades' | 'respuesta';
  /** 'm-<movimiento>' o 'p-<escrito>'. */
  hecho: string | null;
  estado: 'mandado' | 'omitido';
  texto: string | null;
  created_at: string;
};

export type DatosCaso = Pick<Caso, 'cliente_id' | 'titulo' | 'materia' | 'contraparte' | 'descripcion' | 'fecha_inicio'>;

/** Cliente con el resumen de sus casos, para la lista. */
export type ClienteConCasos = Cliente & {
  casos: (Pick<Caso, 'id' | 'titulo' | 'etapa'> & { expedientes: Pick<Expediente, 'numero' | 'caratula'>[] })[];
};

export const NOMBRE_TIPO_CLIENTE: Record<TipoCliente, string> = {
  persona: 'Persona',
  empresa: 'Empresa',
};

/** Etapas en el orden en que suele avanzar un caso. */
export const NOMBRE_ETAPA: Record<EtapaCaso, string> = {
  consulta: 'Consulta',
  intimacion: 'Intimación',
  negociacion: 'Negociación',
  mediacion: 'Conciliación o mediación',
  tramite: 'Juicio o trámite',
  cerrado: 'Cerrado',
};

export const NOMBRE_RESULTADO: Record<ResultadoCaso, string> = {
  acuerdo: 'Acuerdo extrajudicial',
  acuerdo_mediacion: 'Acuerdo en mediación',
  sentencia: 'Sentencia',
  resolucion_administrativa: 'Resolución administrativa',
  desistimiento: 'Desistimiento',
  sin_avance: 'El cliente no siguió',
  otro: 'Otro',
};

// --- Expedientes ------------------------------------------------------------

export type EstadoPaso = 'analisis' | 'hacer' | 'cliente' | 'tercero' | 'juzgado' | 'hecho';

export type Expediente = {
  id: string;
  user_id: string;
  caso_id: string;
  caratula: string;
  numero: string | null;
  tipo: TipoExpediente;
  organismo: string | null;
  fuero: string | null;
  jurisdiccion: Jurisdiccion;
  rol_cliente: RolParte | null;
  estado: EstadoExpediente;
  /** Dirección del expediente en Kayen (solo judiciales). */
  enlace_kayen: string | null;
  /** Dirección en el portal oficial, si es de otra jurisdicción. */
  enlace_portal: string | null;
  fecha_inicio: string | null;
  /** Para la caducidad de instancia (solo judiciales). */
  tipo_proceso: TipoProceso | null;
  /** El abogado confirmó que se ejecuta una sentencia, diga lo que diga la carátula. No viene si la base todavía no tiene la migración. */
  ejecucion_sentencia?: boolean;
  instancia: Instancia;
  /** Quién inició lo que se tramita; nulo si surge del rol del cliente. */
  promovio: Promotor | null;
  /** Próximo paso (src/lib/seguimiento.ts). No vienen si la base todavía no tiene la migración. */
  paso?: string | null;
  paso_estado?: EstadoPaso | null;
  /** Quién tiene que responder, si es un tercero. */
  paso_de?: string | null;
  paso_reiteraciones?: number;
  paso_reiterado_el?: string | null;
  /** Mendoza: cuándo se admitió la prueba o se declaró de puro derecho. */
  prueba_admitida_el?: string | null;
  /** Si vino de una planilla. No viene si la base todavía no tiene la migración. */
  importacion_id?: string | null;
  created_at: string;
  updated_at: string;
};

/** Tiempo que no cuenta para la caducidad. */
export type PausaExpediente = {
  id: string;
  expediente_id: string;
  motivo: MotivoPausa;
  desde: string;
  /** Día en que se reanudó; nulo si sigue en pausa. */
  hasta: string | null;
};

export type DatosExpediente = Pick<
  Expediente,
  'caratula' | 'numero' | 'tipo' | 'organismo' | 'fuero' | 'rol_cliente' | 'fecha_inicio' | 'jurisdiccion' | 'enlace_kayen' | 'enlace_portal'
>;

export type Parte = {
  id: string;
  expediente_id: string;
  nombre: string;
  rol: RolParte;
  es_cliente: boolean;
  detalle: string | null;
};

export type Adjunto = {
  id: string;
  expediente_id: string;
  movimiento_id: string | null;
  storage_path: string;
  nombre: string;
  mime: string | null;
  tamano_bytes: number | null;
};

export type Movimiento = {
  id: string;
  expediente_id: string;
  fecha: string;
  tipo: TipoMovimiento;
  titulo: string;
  descripcion: string | null;
  /** Si impulsa el proceso, para la caducidad; nulo si el abogado no lo confirmó. */
  impulsa: boolean | null;
  adjuntos?: Adjunto[];
};

export type Nota = {
  id: string;
  caso_id: string;
  expediente_id: string | null;
  texto: string;
  created_at: string;
};

export type Vencimiento = {
  id: string;
  caso_id: string;
  expediente_id: string | null;
  movimiento_id: string | null;
  titulo: string;
  fecha: string;
  origen: 'manual' | 'calculado';
  plazo_dias: number | null;
  tipo_dias: 'habiles_judiciales' | 'habiles_administrativos' | 'corridos' | null;
  norma: string | null;
  cumplido: boolean;
  /** Desde qué día corre. No viene si la base todavía no tiene la migración. */
  cuenta_desde?: string | null;
  /** Pedido, reiterado, cumplido. No viene si no se pidió o si la base todavía no tiene la migración. */
  seguimiento?: SeguimientoVencimiento[];
};

export type SeguimientoVencimiento = {
  id: string;
  vencimiento_id: string;
  /** 'pendiente': se había marcado cumplido y se volvió atrás. */
  estado: 'pedido' | 'reiterado' | 'parcial' | 'cumplido' | 'pendiente';
  fecha: string;
  detalle: string | null;
  created_at: string;
};

export type VencimientoConCaso = Vencimiento & {
  casos: (Pick<Caso, 'id' | 'titulo' | 'cliente_id'> & { clientes: Pick<Cliente, 'nombre'> | null }) | null;
  expedientes: Pick<Expediente, 'id' | 'caratula' | 'numero' | 'organismo' | 'tipo'> | null;
};

export const NOMBRE_TIPO_EXPEDIENTE: Record<TipoExpediente, string> = {
  judicial: 'Judicial',
  administrativo: 'Administrativo',
};

export const NOMBRE_ROL: Record<RolParte, string> = {
  actora: 'Actora',
  demandada: 'Demandada',
  tercero: 'Tercero',
  recurrente: 'Recurrente',
  organismo: 'Organismo',
  otro: 'Otro',
};

export const NOMBRE_TIPO_MOVIMIENTO: Record<TipoMovimiento, string> = {
  cedula: 'Cédula',
  providencia: 'Providencia',
  resolucion: 'Resolución',
  escrito_propio: 'Escrito propio',
  escrito_contraparte: 'Escrito de la contraparte',
  audiencia: 'Audiencia',
  nota: 'Nota',
  otro: 'Otro',
};

export function opciones<T extends string>(nombres: Record<T, string>) {
  return (Object.keys(nombres) as T[]).map((valor) => ({ valor, etiqueta: nombres[valor] }));
}

// --- Entrevistas ------------------------------------------------------------

export type TipoAudioEntrevista = 'entrevista' | 'dictado' | 'audio_cliente';
export type EstadoEntrevista = 'pendiente' | 'transcribiendo' | 'lista' | 'error';

export type Segmento = { hablante: number; inicio: number; fin: number; texto: string };

export type Entrevista = {
  id: string;
  caso_id: string | null;
  consulta_id: string | null;
  expediente_id: string | null;
  titulo: string;
  fecha_entrevista: string;
  tipo_audio: TipoAudioEntrevista;
  consentimiento_cliente: boolean;
  consentimiento_fecha: string;
  consentimiento_registrado_at: string;
  storage_path: string;
  nombre_archivo: string;
  mime: string | null;
  tamano_bytes: number | null;
  duracion_segundos: number | null;
  estado: EstadoEntrevista;
  error_mensaje: string | null;
  transcripcion: string | null;
  segmentos?: Segmento[] | null;
  proveedor: string | null;
  modelo: string | null;
  transcripcion_iniciada_at: string | null;
  transcripta_at: string | null;
  apuntes: string | null;
  resumen: string | null;
  resumen_estado: 'generando' | 'listo' | 'error' | null;
  resumen_error: string | null;
  resumen_modelo: string | null;
  resumen_iniciado_at: string | null;
  resumido_at: string | null;
  created_at: string;
};

export const NOMBRE_TIPO_AUDIO: Record<TipoAudioEntrevista, string> = {
  audio_cliente: 'Audio del cliente (WhatsApp)',
  entrevista: 'Grabación de la entrevista',
  dictado: 'Resumen dictado por mí',
};

export const NOMBRE_ESTADO_ENTREVISTA: Record<EstadoEntrevista, string> = {
  pendiente: 'Sin transcribir',
  transcribiendo: 'Transcribiendo…',
  lista: 'Transcripta',
  error: 'Error',
};

// --- Consultas y problemas jurídicos ------------------------------------------

export type Consulta = {
  id: string;
  user_id: string;
  cliente_id: string;
  titulo: string;
  fecha: string;
  relato: string | null;
  analisis_estado: 'generando' | 'listo' | 'error' | null;
  analisis_error: string | null;
  analisis_resumen: string | null;
  analisis_modelo: string | null;
  analisis_iniciado_at: string | null;
  analizado_at: string | null;
  /** Caso existente sobre el que se abrió la consulta («Analizar un caso» desde un caso). */
  caso_id: string | null;
  /** Informe del tablero, editado por el abogado. */
  informe: string | null;
  informe_at: string | null;
  created_at: string;
  updated_at: string;
  /** Provincia del caso: con ella busca y razona la IA. Falta si la base no tiene la migración. */
  jurisdiccion?: Jurisdiccion;
  /** Cuándo cambió el relato por última vez. Falta si la base no tiene la migración. */
  relato_at?: string | null;
  /** Lo que dicen los papeles (ver _shared/papeles.ts). Falta si la base no tiene la migración. */
  datos_papeles?: unknown;
};

export type CaminoJuridico =
  | 'intimacion'
  | 'negociacion_contractual'
  | 'conciliacion'
  | 'accion_judicial'
  | 'contestacion_demanda'
  | 'tramite_administrativo'
  | 'otro';

export const NOMBRE_CAMINO: Record<CaminoJuridico, string> = {
  intimacion: 'Intimación fehaciente (carta documento)',
  negociacion_contractual: 'Negociación contractual',
  conciliacion: 'Pedido de conciliación',
  accion_judicial: 'Iniciar acción judicial',
  contestacion_demanda: 'Contestar demanda',
  tramite_administrativo: 'Trámite administrativo',
  otro: 'Otro',
};

// --- Biblioteca jurídica ----------------------------------------------------

export type TipoFuente = 'norma' | 'fallo' | 'dictamen' | 'doctrina' | 'otro';

export const NOMBRE_TIPO_FUENTE: Record<TipoFuente, string> = {
  norma: 'Norma',
  fallo: 'Fallo',
  dictamen: 'Dictamen',
  doctrina: 'Doctrina',
  otro: 'Otro',
};

export type Fuente = {
  id: string;
  user_id: string;
  tipo: TipoFuente;
  titulo: string;
  organismo: string | null;
  jurisdiccion: string | null;
  fecha: string | null;
  identificador: string | null;
  /** Null si lo que tiene es un PDF propio. */
  url: string | null;
  /** Ruta del PDF que subió el abogado. Falta si la base no tiene la migración. */
  archivo?: string | null;
  sumario: string | null;
  texto: string | null;
  voces: string[];
  verificada: boolean;
  /** Cuándo se cotejó. Falta si la base no tiene la migración, y es null si se cotejó antes. */
  verificada_el?: string | null;
  created_at: string;
  updated_at: string;
};

export type DatosFuente = Pick<
  Fuente,
  'tipo' | 'titulo' | 'organismo' | 'jurisdiccion' | 'fecha' | 'identificador' | 'url' | 'sumario' | 'texto' | 'voces'
>;

export type FuenteEncontrada = {
  tipo: 'norma' | 'fallo' | 'dictamen' | 'doctrina' | 'otro';
  cita: string;
  url: string;
  titulo_pagina: string;
  extracto: string | null;
  de_biblioteca: boolean;
  sumario: string;
  uso: 'a_favor' | 'en_contra' | 'contexto';
  voces: string[];
};

export const NOMBRE_USO: Record<FuenteEncontrada['uso'], string> = {
  a_favor: 'A favor',
  en_contra: 'En contra',
  contexto: 'Contexto',
};

export type Problema = {
  id: string;
  consulta_id: string;
  orden: number;
  titulo: string;
  hechos: string | null;
  pretension: string | null;
  camino: CaminoJuridico;
  por_que_camino: string | null;
  urgencia: 'alta' | 'media' | 'baja';
  plazos: string | null;
  documentos: string | null;
  preguntas: string | null;
  materia: string | null;
  contraparte: string | null;
  estado: 'propuesto' | 'aceptado' | 'descartado';
  caso_id: string | null;
  fuentes: FuenteEncontrada[];
  /** Preguntas ya averiguadas, por su texto. Falta si la base no tiene la migración. */
  preguntas_averiguadas?: string[];
  /** El abogado lo definió a mano. Falta si la base no tiene la migración. */
  sin_ia?: boolean;
  /** Documentos pedidos que ya llegaron, por su texto. Falta si la base no tiene la migración. */
  documentos_recibidos?: string[];
  /** Lo que se completó en los escritos, para no pedirlo otra vez. Va a la IA solo lo que elige `paraAjustar`. Falta si la base no tiene la migración. */
  datos_escritos?: Record<string, string>;
  fuentes_huecos: string | null;
  fuentes_estado: 'buscando' | 'listas' | 'error' | null;
  fuentes_error: string | null;
  fuentes_iniciado_at: string | null;
  fuentes_at: string | null;
  // Tablero de análisis (lo escribe solo el servidor).
  tablero_estado: EstadoTablero;
  tablero_error: string | null;
  tablero_iniciado_at: string | null;
  tablero_at: string | null;
  contraargumentos: { argumento: string; respuesta: string }[];
  /** Pasos con el escrito que llevan; los tableros viejos guardaban solo texto (ver pasosDeEstrategia). */
  estrategia: (string | PasoGuardado)[];
  /** Los reclamos que reúne y cómo se combinan. Null con uno solo o en los análisis viejos; falta si la base no tiene la migración. */
  reclamos?: ReclamosDelProblema | null;
  /** Qué opción eligió el abogado en cada paso que era una decisión (paso → opción). Falta si la base no tiene la migración. */
  decisiones?: Record<string, string>;
  /** Lado del cliente: el particular o la administración. */
  lado?: 'particular' | 'administracion' | null;
  riesgos: string[];
  plazo_sugerido: PlazoSugerido | null;
  escrito_sugerido: string | null;
  tablero_huecos: string | null;
  /** Qué cambió en el último análisis por las respuestas nuevas. Falta si la base no tiene la migración. */
  cambios?: CambioPorRespuesta[];
  /** Cómo preguntarle al cliente cada cosa que falta saber; texto null si no le toca a él. Falta si la base no tiene la migración. */
  preguntas_cliente?: { pregunta: string; texto: string | null }[];
  /** Quién contesta cada pregunta y si es clave (ver gruposDePreguntas). Falta si la base no tiene la migración. */
  clases_preguntas?: ClaseGuardada[];
  /** El último mensaje que se armó para el cliente. */
  mensaje_cliente?: string | null;
  /** Desde cuándo se espera su respuesta; null si ya se cargó. */
  mensaje_cliente_at?: string | null;
  /** Cuándo se agendó su plazo en el caso; null si falta. Falta si la base no tiene la migración. */
  plazo_agendado_at?: string | null;
};

/** De dónde salió una respuesta de «Falta saber». */
export type OrigenRespuesta = 'cliente' | 'documento' | 'organismo' | 'otra_persona';

export const NOMBRE_ORIGEN: Record<OrigenRespuesta, string> = {
  cliente: 'Cliente',
  documento: 'Documento',
  organismo: 'Organismo',
  otra_persona: 'Otra persona',
};

export type CambioPorRespuesta = { pregunta: string | null; respuesta: string; origen: OrigenRespuesta | null; cambio: string };

export type RespuestaProblema = {
  id: string;
  problema_id: string;
  /** Texto de la pregunta de «Falta saber»; null si es un dato que nadie había preguntado. */
  pregunta: string | null;
  respuesta: string;
  origen: OrigenRespuesta | null;
  /** Se intentó averiguar y no se pudo. */
  sin_dato: boolean;
  /** Lo que se dijo, copiado del audio, el texto o el documento, y en qué minuto o página. */
  pasaje: string | null;
  ubicacion: string | null;
  /** Lo que la respuesta no aclara: el análisis no lo da por hecho. */
  duda: string | null;
  /** Cuándo la tomó el análisis; null si todavía no la usó. */
  usada_el: string | null;
};

/** Un dato que el servidor encontró en un texto, un audio o un documento, antes de que lo confirme el abogado. */
export type ItemDeCarga = Pick<RespuestaProblema, 'pregunta' | 'respuesta' | 'pasaje' | 'ubicacion' | 'duda'> & {
  origen: OrigenRespuesta;
};

/** Un texto, un audio o un documento que el servidor reparte entre las preguntas. */
export type CargaRespuestas = {
  id: string;
  problema_id: string;
  entrevista_id: string | null;
  documento_id: string | null;
  estado: 'pendiente' | 'repartiendo' | 'lista' | 'error' | 'revisada';
  error: string | null;
  items: ItemDeCarga[];
  iniciado_at: string | null;
  entrevistas: Pick<Entrevista, 'estado' | 'error_mensaje'> | null;
  consulta_documentos: Pick<DocumentoConsulta, 'nombre' | 'estado' | 'paginas_total' | 'por_leer' | 'sin_leer'> | null;
};

/** Etapa del armado del tablero de un problema. */
export type EstadoTablero = 'voces' | 'biblioteca' | 'web' | 'armando' | 'estrategia' | 'listo' | 'error' | null;

/** Para cuándo es un paso de «Qué hacer». */
export type Cuando = 'ya' | 'proximos' | 'despues';

/** Uno de los caminos entre los que hay que elegir. */
export type OpcionDePaso = {
  titulo: string;
  /** Lo que hace falta para tomarlo (por ejemplo, un depósito). */
  requiere: string;
  a_favor: string;
  en_contra: string;
  /** El paso concreto si se elige este camino. */
  paso: string;
  detalle: string;
  /** Lo que hay que hacer, en orden. Los análisis viejos no lo traen. */
  pasos: string[];
  escrito: string | null;
};

/** Un mensaje del abogado a la IA sobre el análisis o sobre un escrito, con lo que contestó. */
export type MensajeDialogo = {
  id: string;
  pedido: string;
  /** El título del punto marcado, si habló de uno solo. */
  punto: string | null;
  estado: 'pensando' | 'listo' | 'error';
  error: string | null;
  respuesta: string | null;
  contradicciones: string[];
  alcance: Alcance | null;
  cambios: Cambio[];
  /** Por el lugar de cada cambio en la lista. Falta: todavía no decidió. */
  decisiones: Record<string, 'aceptado' | 'descartado'>;
  respuestas_ids: string[];
  /** Los que encontró en la Biblioteca y resuelven lo que se preguntó. `id` es la fuente del caso. */
  fallos: { id: string; cita: string; url: string | null; lado: 'a_favor' | 'en_contra'; por_que: string }[];
  modelo: string | null;
  tokens_entrada: number | null;
  tokens_salida: number | null;
  created_at: string;
};

/** Una lectura crítica del escrito (ver supabase/functions/_shared/lectura-critica.ts). */
export type LecturaDelEscrito = {
  id: string;
  estado: 'leyendo' | 'listo' | 'error';
  error: string | null;
  resumen: string | null;
  puntos: PuntoCritico[];
  /** Por el lugar de cada punto en la lista. Falta: todavía no decidió. */
  decisiones: Record<string, DecisionDePunto>;
  modelo: string | null;
  tokens_entrada: number | null;
  tokens_salida: number | null;
  created_at: string;
};

/** Un paso de la estrategia como lo guarda el servidor; los viejos solo traen paso y escrito. */
export type PasoGuardado = {
  paso: string;
  escrito: string | null;
  detalle?: string | null;
  cuando?: Cuando;
  /** Es el paso que cumple con el plazo de `plazo_sugerido`. */
  vence?: boolean;
  /** Depende de que elijan el abogado o el cliente. */
  decision?: boolean;
  opciones?: OpcionDePaso[];
  /** En una contestación, las defensas en capas. Los análisis viejos no las traen. */
  defensas?: Defensa[];
  /** Título de la opción de otro paso de la que depende este. */
  solo_con?: string | null;
  /** De qué reclamos es, si el problema reúne varios. */
  reclamos?: string[];
};

export type PlazoSugerido = {
  /** Id de una regla de src/lib/plazos/reglas.ts, o null si ninguna aplica. */
  regla_id: string | null;
  /** Fecha de notificación si surge del relato (AAAA-MM-DD). */
  notificacion: string | null;
  motivo: string | null;
  /** Días que indicó la propia notificación, si no son los de la norma. */
  dias_informados?: number | null;
  /** Plazos para iniciar un reclamo (caducidad), que corren aparte del procesal. Los análisis viejos no los traen. */
  de_fondo?: PlazoDeFondoGuardado[];
};

export type ClaseFuente = 'Normativa' | 'Precedentes' | 'Fallos' | 'Doctrina';

export const CLASES_FUENTE: ClaseFuente[] = ['Normativa', 'Precedentes', 'Fallos', 'Doctrina'];

export type PosicionFuente = 'a_favor' | 'en_contra' | 'neutra';

export const NOMBRE_POSICION: Record<PosicionFuente, string> = {
  a_favor: 'A favor',
  en_contra: 'En contra',
  neutra: 'Neutra',
};

export type FuerzaFuente = 'vinculante' | 'orientadora' | 'doctrinaria';

export const NOMBRE_FUERZA: Record<FuerzaFuente, string> = {
  vinculante: 'Vinculante',
  orientadora: 'Orientadora',
  doctrinaria: 'Doctrinaria',
};

/** Con qué modelo arma el tablero el servidor: Haiku siempre, Sonnet cuando se lo pide. */
export type ModeloAnalisis = 'haiku' | 'sonnet';

/** Una fuente del tablero de un problema (tabla problema_fuentes). */
export type FuenteProblema = {
  id: string;
  problema_id: string;
  clase: ClaseFuente;
  origen: 'biblioteca' | 'ccyc' | 'propia' | 'web';
  fuente_tipo: string | null;
  fuente_id: string | null;
  norma_id: string | null;
  clave: string;
  titulo: string;
  cita: string;
  organo: string | null;
  fecha: string | null;
  url: string | null;
  enlace_publico: boolean;
  regla: string | null;
  texto: string | null;
  ccyc_articulo: number | null;
  jerarquia: number | null;
  /** Pasaje copiado literalmente del documento, que respalda «por qué aplica». */
  pasaje: string | null;
  /** Página del documento donde está el pasaje, si se conoce. */
  pagina: number | null;
  por_que: string;
  posicion: PosicionFuente;
  fuerza: FuerzaFuente;
  orden: number;
  decision: 'aceptada' | 'descartada' | null;
  /** Cuándo comprobó el abogado que el documento dice lo que se cita. Falta si la base no tiene la migración. */
  cotejada_el?: string | null;
  /** Está en algún argumento de la matriz (lo completa la app). */
  en_argumento?: boolean;
  /** La sumó el abogado con «Buscar por voces». Falta si la base no tiene la migración. */
  por_voces?: boolean;
};

/** Una voz que la base propone para un problema, comparando palabras (sin IA). */
export type VozPropuesta = {
  voz_id: number;
  nombre: string;
  /** Del relato, o de las que se miran casi siempre en la materia. */
  grupo: 'relato' | 'fija';
  /** El término del relato que coincidió. */
  por: string | null;
  tildada: boolean;
};

/** Un resultado de «Buscar por voces», todavía sin sumar al caso. */
export type FuentePorVoces = {
  fuente_tipo: string;
  fuente_id: string;
  clase: ClaseFuente;
  titulo: string;
  organo: string | null;
  fecha: string | null;
  url: string | null;
  /** Resumen, comienzo del texto o, en los fallos, por qué se decidió así. */
  detalle: string | null;
  /** Quién ganó, en los fallos con ficha. */
  resultado: 'particular' | 'administracion' | 'parcial' | 'otro' | null;
  /** Voces elegidas con las que coincide. Vacío: norma de la guía de la materia. */
  voces: string[];
  coincidencias: number;
  /** Coincide porque el texto nombra la voz, no porque alguien la haya vinculado. */
  en_texto: boolean;
};

export type MarcaDeFuente = 'a_favor' | 'en_contra' | 'descartada';

export type PapelFuente = 'fundamento' | 'objecion';

export type CampoSugerido = 'titulo' | 'fundamento';

export type TextosArgumento = { titulo: string; fundamento: string; objecion: string; respuesta: string };

/** Un renglón de la matriz de argumentos (tabla problema_argumentos), con sus fuentes. */
export type Argumento = TextosArgumento & {
  id: string;
  problema_id: string;
  orden: number;
  /** Lo que propuso la IA y el abogado todavía no revisó. */
  sugeridos: CampoSugerido[];
  argumento_fuentes: { fuente_id: string; papel: PapelFuente }[];
};

export type VozDeProblema = { problema_id: string; voz_id: number; origen: 'ia' | 'manual'; voces: { id: number; nombre: string } | null };

export type DocumentoConsulta = {
  id: string;
  consulta_id: string;
  nombre: string;
  mime: string;
  storage_path: string;
  estado: 'pendiente' | 'listo' | 'error';
  error: string | null;
  /** Null hasta que se empieza a leer. */
  paginas_total: number | null;
  /** Páginas escaneadas que todavía no leyó la IA. */
  por_leer: number[];
  /** Páginas que no se pudieron leer. */
  sin_leer: number[];
  /** Páginas leídas con partes ilegibles. */
  ilegibles: number[];
  created_at: string;
};

export type Tarea = {
  id: string;
  caso_id: string;
  titulo: string;
  fecha: string | null;
  hecha: boolean;
  created_at: string;
};

/** El cuadro de la demanda de un problema (ver supabase/functions/_shared/cuadro.ts). */
export type CuadroProblema = {
  problema_id: string;
  documentos: string[];
  estado: 'generando' | 'listo' | 'error';
  error: string | null;
  iniciado_at: string;
  hecho_at: string | null;
  cuadro: Cuadro | null;
  cambios: CambiosDelCuadro;
};

/** Proyecto de escrito redactado desde el tablero (tabla problema_escritos). */
export type EscritoProblema = {
  id: string;
  user_id: string;
  problema_id: string;
  tipo: string;
  titulo: string;
  lado: 'particular' | 'administracion';
  paso: string | null;
  indicaciones: string | null;
  estado: 'generando' | 'listo' | 'error';
  error: string | null;
  texto: string | null;
  faltantes: string[];
  fuentes_ids: string[];
  modelo: string | null;
  iniciado_at: string;
  redactado_at: string | null;
  editado_at: string | null;
  created_at: string;
  /** Con qué argumentos se redactó. Null si se pidió sin ellos; falta si la base no tiene la migración. */
  argumentos?: ArgumentosDelEscrito | null;
  /** Los avisos que el abogado dio por resueltos. Falta si la base no tiene la migración. */
  avisos_resueltos?: { de?: string | null; textos?: string[] };
} & Presentacion;

/** Lo que se le pide al servidor: argumentos en orden y si se contesta la objeción de cada uno. */
export type PedidoArgumentos = { otras_fuentes: boolean; lista: { id: string; contesta: boolean }[] };

/** Lo que quedó guardado con el escrito, con los párrafos que salieron de cada argumento. */
export type ArgumentosDelEscrito = {
  otras_fuentes: boolean;
  lista: { id: string; titulo: string; contesta: boolean; parrafos: { papel: 'argumento' | 'objecion'; texto: string }[] }[];
};

/** Cuándo se presentó un escrito y con qué movimiento del expediente quedó. */
export type Presentacion = {
  presentado_el: string | null;
  presentado_en: string | null;
};
