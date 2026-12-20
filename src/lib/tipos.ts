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
export type EtapaCaso = 'consulta' | 'negociacion' | 'mediacion' | 'tramite' | 'cerrado';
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
  titulo: string;
  materia: string | null;
  contraparte: string | null;
  descripcion: string | null;
  etapa: EtapaCaso;
  resultado: ResultadoCaso | null;
  resultado_detalle: string | null;
  fecha_inicio: string;
  fecha_cierre: string | null;
  created_at: string;
  updated_at: string;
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
  negociacion: 'Negociación',
  mediacion: 'Mediación',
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

export type Expediente = {
  id: string;
  user_id: string;
  caso_id: string;
  caratula: string;
  numero: string | null;
  tipo: TipoExpediente;
  organismo: string | null;
  fuero: string | null;
  jurisdiccion: string;
  rol_cliente: RolParte | null;
  estado: EstadoExpediente;
  fecha_inicio: string | null;
  created_at: string;
  updated_at: string;
};

export type DatosExpediente = Pick<
  Expediente,
  'caratula' | 'numero' | 'tipo' | 'organismo' | 'fuero' | 'rol_cliente' | 'fecha_inicio'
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
  caso_id: string;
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
