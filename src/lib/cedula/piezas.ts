// Las piezas con que se arman las notificaciones de provincias.ts y provincias-laboral.ts.
import { BORRADOR, PEDIR_RESPUESTA, PEDIR_VERSION, PRESENTAR, type Opcion, type Respuesta, type TipoNotificacion } from './flujo';

export const op = (titulo: string, reglaId: string, modelo?: string, aviso?: string): Opcion => ({ titulo, reglaId, modelo, aviso });
/** Una respuesta con una sola cosa para hacer. */
export const r = (texto: string, opcion: Opcion, mas: Partial<Respuesta> = {}): Respuesta => ({ texto, opciones: [opcion], ...mas });
export const tipo = (id: string, titulo: string, respuestas: Respuesta[], mas: Partial<TipoNotificacion> = {}): TipoNotificacion => ({
  id,
  procesos: ['civil'],
  titulo,
  respuestas,
  tareas: PEDIR_RESPUESTA,
  despues: PRESENTAR,
  ...mas,
});

export const APELABLE = 'Antes de apelar, controlá que la resolución sea apelable.';
export const SIN_FUNDAR = 'apelacion-sin-fundar';
export const contestar = (reglaId: string) => op('Contestar el traslado', reglaId, 'contesta-traslado');
export const contestarDemanda = (reglaId: string) => op('Contestar la demanda', reglaId, 'contesta-demanda');
export const REHACER: TipoNotificacion['tareas'] = [['Rehacer la cuenta de la liquidación', 'ya'], BORRADOR];
export const CORTAS: TipoNotificacion['tareas'] = [PEDIR_VERSION, BORRADOR];
export const PAGO: TipoNotificacion['tareas'] = [['Preguntarle al cliente si pagó y pedirle los comprobantes', 'ya'], BORRADOR];
export const ALEGAR: TipoNotificacion['tareas'] = [['Repasar la prueba producida', 'ya'], BORRADOR];

export const AUDIENCIA = (avisos: string[] = []): TipoNotificacion =>
  tipo('audiencia', 'Una audiencia', [{ texto: 'Audiencia', opciones: [{ titulo: 'Ir a la audiencia', audiencia: true }] }], {
    avisos,
    tareas: [['Avisarle al cliente y ver si tiene que ir en persona', 'ya'], ['Preparar la audiencia con el cliente', 'borrador']],
    despues: undefined,
  });

export const PERICIA = (respuestas: Respuesta[], avisos: string[] = []) =>
  tipo('pericia', 'Un dictamen pericial', respuestas, {
    pregunta: '¿En qué trámite?',
    avisos,
    tareas: [['Mandarle el dictamen al cliente o a su consultor técnico', 'ya'], BORRADOR],
  });
