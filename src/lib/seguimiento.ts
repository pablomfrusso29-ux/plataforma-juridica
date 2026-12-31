/**
 * La vista «Expedientes»: el semáforo de cada juicio, qué sigue y en qué orden
 * conviene mirarlos. Funciones puras; la pantalla está en components/expedientes.
 *
 * El semáforo mide solo el riesgo de caducidad por inactividad. Sus umbrales
 * son un criterio de la app, no salen de la norma; las fechas sí
 * (plazos/caducidad.ts). Nunca da verde un juicio que no se puede controlar.
 */
import { esCasoProtegido, saludo } from './avisosCliente';
import { diasEntre, formatoCorto, sumarDias } from './fechas';
import { NOMBRE_PAUSA, type EstadoCaducidad } from './plazos/caducidad';
import type { Caso, Cliente, EstadoPaso, Expediente, Movimiento, PausaExpediente, Vencimiento } from './tipos';

export type JuicioSeguido = Expediente & {
  movimientos: Pick<Movimiento, 'id' | 'fecha' | 'titulo' | 'tipo' | 'impulsa'>[];
  expediente_pausas: PausaExpediente[];
  vencimientos: Pick<Vencimiento, 'id' | 'titulo' | 'fecha' | 'cumplido'>[];
  casos: Pick<Caso, 'id' | 'titulo' | 'cliente_id' | 'materia' | 'descripcion' | 'medio_aviso' | 'medio_aviso_detalle'> & {
    clientes: Pick<Cliente, 'nombre' | 'tipo' | 'telefono' | 'email'> | null;
    problemas: { titulo: string; hechos: string | null; pretension: string | null }[];
  };
};

/** `estado` es nulo si la app no tiene las reglas de esa jurisdicción. */
export type EnSeguimiento = { juicio: JuicioSeguido; estado: EstadoCaducidad | null };

// --- Semáforo -------------------------------------------------------------------

export type Luz = 'rojo' | 'amarillo' | 'verde' | 'azul' | 'gris';

export const NOMBRE_LUZ: Record<Luz, string> = {
  rojo: 'Rojo',
  amarillo: 'Amarillo',
  verde: 'Verde',
  azul: 'Impulsa la otra parte',
  gris: 'Sin semáforo',
};

/** Días que faltan para impulsar: hasta 30, rojo; hasta 60, amarillo. */
export const ROJO_HASTA = 30;
export const AMARILLO_HASTA = 60;

export type Semaforo = {
  luz: Luz;
  titulo: string;
  detalle: string;
  /** Cuánto del plazo ya pasó, de 0 a 1; nulo si no corre. */
  avance: number | null;
  /** Falta un dato que solo sabe el abogado. */
  completar: boolean;
  /** Ya se puede pedir la caducidad. */
  pedir: boolean;
};

const dias = (n: number) => (n === 1 ? '1 día' : `${n} días`);
const gris = (titulo: string, detalle: string, completar = false): Semaforo => ({ luz: 'gris', titulo, detalle, avance: null, completar, pedir: false });

export function semaforo(e: EstadoCaducidad | null, hoy: string): Semaforo {
  if (!e) return gris('Sin control de caducidad', 'La app no tiene las reglas de esta jurisdicción.');
  if (e.clase === 'no_corre') return gris('No corre la caducidad', e.motivo);
  if (e.clase === 'confirmar') return gris('A confirmar', e.motivo);
  if (e.clase === 'en_pausa') return gris('En pausa', `${NOMBRE_PAUSA[e.pausa.motivo]} desde el ${formatoCorto(e.pausa.desde)}.`);
  if (e.clase === 'falta') {
    if (e.que === 'tipo') return gris('Falta un dato', 'Elegí qué tipo de proceso es para saber qué plazo corre.', true);
    if (e.que === 'promotor') return gris('Falta un dato', 'Decí quién lo inició, que es quien lo tiene que impulsar.', true);
    return gris(
      'Falta un dato',
      e.sinConfirmar.length ? 'Confirmá qué movimiento hizo avanzar el juicio.' : 'Cargá el último movimiento que hizo avanzar el juicio.',
      true,
    );
  }

  const total = Math.max(1, diasEntre(e.desde.fecha, e.vencimiento));
  const avance = Math.min(1, Math.max(0, diasEntre(e.desde.fecha, hoy) / total));
  const comun = { avance, completar: false, pedir: false };
  if (e.lado === 'pedir') {
    if (hoy < e.pedirDesde) {
      return { ...comun, luz: 'azul', titulo: 'Lo impulsa la otra parte', detalle: `Si no lo mueve, podés pedir la caducidad desde el ${formatoCorto(e.pedirDesde)}.` };
    }
    // Con un movimiento sin confirmar, la fecha puede haberse corrido.
    return e.sinConfirmar.length
      ? { ...comun, luz: 'azul', titulo: 'Revisá si podés pedir la caducidad', detalle: 'Falta confirmar si un movimiento posterior hizo avanzar el juicio.', pedir: true }
      : { ...comun, luz: 'azul', titulo: 'Ya podés pedir la caducidad', detalle: `El plazo se cumplió el ${formatoCorto(e.vencimiento)}.`, pedir: true };
  }
  if (e.vencida) return { ...comun, luz: 'rojo', titulo: 'Plazo cumplido', detalle: `Se cumplió el ${formatoCorto(e.vencimiento)}. Impulsalo cuanto antes.` };
  // Con una feria en el medio, el último día hábil queda bastante antes que el vencimiento.
  const inhabiles = diasEntre(e.ultimoHabil, e.vencimiento) > 4;
  const faltan = Math.max(0, diasEntre(hoy, e.ultimoHabil));
  const titulo = faltan === 0 ? 'Último día para impulsarlo' : faltan === 1 ? 'Queda 1 día para impulsarlo' : `Quedan ${dias(faltan)} para impulsarlo`;
  const luz = faltan <= ROJO_HASTA ? 'rojo' : faltan <= AMARILLO_HASTA ? 'amarillo' : 'verde';
  return { ...comun, luz, titulo, detalle: `Hacelo hasta el ${formatoCorto(e.ultimoHabil)}.${inhabiles ? ' Después no hay días hábiles hasta que se cumple el plazo.' : ''}` };
}

// --- Próximo paso -----------------------------------------------------------------

export const NOMBRE_PASO: Record<EstadoPaso, string> = {
  analisis: 'En análisis',
  hacer: 'Para hacer',
  cliente: 'Espera al cliente',
  tercero: 'Espera a un tercero',
  juzgado: 'Espera al juzgado',
  hecho: 'Hecho',
};

export const esperaRespuesta = (p: EstadoPaso | null | undefined) => p === 'cliente' || p === 'tercero' || p === 'juzgado';
/** Al juzgado no se le reitera por mensaje: va un escrito. */
export const seReitera = (p: EstadoPaso | null | undefined) => p === 'cliente' || p === 'tercero';

export function textoReiteraciones(e: Pick<Expediente, 'paso_reiteraciones' | 'paso_reiterado_el'>): string {
  const n = e.paso_reiteraciones ?? 0;
  if (!n) return 'Todavía no lo reiteraste';
  return `Lo reiteraste ${n === 1 ? 'una vez' : `${n} veces`}${e.paso_reiterado_el ? `, la última el ${formatoCorto(e.paso_reiterado_el)}` : ''}`;
}

export type CambioDePaso = Pick<Expediente, 'paso' | 'paso_estado' | 'paso_de' | 'paso_reiteraciones' | 'paso_reiterado_el'>;

/** Un paso nuevo empieza sin reiteraciones; si solo se corrige, se conservan. */
export function pasoNuevo(paso: string, estado: EstadoPaso, de: string, anterior?: Partial<CambioDePaso>): CambioDePaso {
  const texto = paso.trim() || null;
  const mismo = !!anterior && !!texto && anterior.paso === texto && anterior.paso_estado === estado;
  return {
    paso: texto,
    paso_estado: texto ? estado : null,
    paso_de: texto && estado === 'tercero' ? de.trim() || null : null,
    paso_reiteraciones: mismo ? (anterior.paso_reiteraciones ?? 0) : 0,
    paso_reiterado_el: mismo ? (anterior.paso_reiterado_el ?? null) : null,
  };
}

export function mensajeParaReiterar(j: JuicioSeguido): string {
  const paso = (j.paso ?? '').trim().replace(/\.$/, '');
  if (j.paso_estado === 'cliente') {
    // En un caso de violencia el mensaje no dice de qué se trata.
    if (esCasoProtegido(j.casos)) return 'Hola. Cuando puedas, llamame.';
    return `${saludo(j.casos.clientes)} Te escribo de nuevo por tu juicio. Para poder avanzar sigue pendiente esto: ${paso}.\n\n¿Cuándo podés? Gracias.`;
  }
  const autos = [`«${j.caratula}»`, j.numero && `expediente ${j.numero}`, j.organismo && `en trámite ante ${j.organismo}`].filter(Boolean).join(', ');
  return `Buenos días. Me comunico por los autos ${autos}.\n\nReitero lo que está pendiente: ${paso}. Agradezco que me informen en qué estado está.\n\nSaludos.`;
}

// --- Números, filtros y orden -------------------------------------------------------

/** Los vencimientos sin cumplir de los próximos siete días, y los ya vencidos. */
export const DIAS_CERCA = 7;

export type FilaDeSeguimiento = EnSeguimiento & {
  s: Semaforo;
  /** El primer vencimiento sin cumplir. */
  proximo: JuicioSeguido['vencimientos'][number] | null;
  venceCerca: boolean;
  /** Del más nuevo al más viejo; lo que todavía no pasó no cuenta. */
  ultimo: JuicioSeguido['movimientos'][number] | null;
  /** Grupo en la lista: 0 es lo más urgente. */
  orden: number;
};

export function filaDe({ juicio, estado }: EnSeguimiento, hoy: string): FilaDeSeguimiento {
  const s = semaforo(estado, hoy);
  const proximo = juicio.vencimientos.filter((v) => !v.cumplido).sort((a, b) => a.fecha.localeCompare(b.fecha))[0] ?? null;
  const venceCerca = !!proximo && proximo.fecha <= sumarDias(hoy, DIAS_CERCA);
  const ultimo = juicio.movimientos.filter((m) => m.fecha <= hoy && m.tipo !== 'nota').sort((a, b) => b.fecha.localeCompare(a.fecha))[0] ?? null;
  const orden = venceCerca || s.luz === 'rojo' ? 0 : s.pedir ? 1 : s.completar ? 2 : { amarillo: 3, verde: 4, azul: 4, gris: 5, rojo: 0 }[s.luz];
  return { juicio, estado, s, proximo, venceCerca, ultimo, orden };
}

/** La fecha que apura a cada juicio, para ordenar los del mismo grupo. */
function queApura(f: FilaDeSeguimiento): string {
  const e = f.estado;
  const caduca = e?.clase === 'corre' ? (e.lado === 'impulsar' ? e.ultimoHabil : e.pedirDesde) : '9999';
  return f.venceCerca && f.proximo && f.proximo.fecha < caduca ? f.proximo.fecha : caduca;
}

export const ordenar = (filas: FilaDeSeguimiento[]) =>
  [...filas].sort((a, b) => a.orden - b.orden || queApura(a).localeCompare(queApura(b)) || a.juicio.caratula.localeCompare(b.juicio.caratula, 'es'));

export type Numero = 'caducar' | 'vencen' | 'esperan' | 'pedir';

export const cumpleNumero: Record<Numero, (f: FilaDeSeguimiento) => boolean> = {
  caducar: (f) => f.s.luz === 'rojo',
  vencen: (f) => f.venceCerca,
  esperan: (f) => esperaRespuesta(f.juicio.paso_estado),
  pedir: (f) => f.s.pedir,
};

const plano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function coincide(j: JuicioSeguido, busqueda: string): boolean {
  const donde = plano([j.caratula, j.numero, j.organismo, j.fuero, j.casos.titulo, j.casos.clientes?.nombre, j.paso, j.paso_de].filter(Boolean).join(' '));
  return plano(busqueda).split(/\s+/).every((p) => donde.includes(p));
}
