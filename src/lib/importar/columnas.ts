// Qué dato es cada columna de la planilla. La app lo propone por el encabezado
// y el abogado lo corrige. Lo que no se reconoce no se pierde: va a una nota.
import { normalizar } from '../tesauro';
import type { Fila } from './planilla';

export const NOMBRE_CAMPO = {
  cliente: 'Cliente',
  caratula: 'Carátula',
  numero: 'Número de expediente',
  organismo: 'Juzgado u organismo',
  jurisdiccion: 'Provincia o justicia',
  rol: 'Rol del cliente',
  contraparte: 'Contraparte',
  materia: 'Materia',
  fuero: 'Fuero',
  proceso: 'Tipo de proceso',
  estado: 'Etapa o estado',
  inicio: 'Fecha de inicio',
  impulso: 'Fecha del último impulso',
  movimiento: 'Último movimiento',
  vencimiento: 'Próximo vencimiento',
  paso: 'Próximo paso',
  documento: 'DNI o CUIT del cliente',
  telefono: 'Teléfono del cliente',
  email: 'Correo del cliente',
} as const;

export type Campo = keyof typeof NOMBRE_CAMPO;
export const CAMPOS = Object.keys(NOMBRE_CAMPO) as Campo[];
/** Qué campo es cada columna; nulo si va a la nota. */
export type Mapa = (Campo | null)[];

/** Encabezados tal como suelen venir, sin tildes ni signos. */
const NOMBRES: Record<Campo, string[]> = {
  cliente: ['cliente', 'clientes', 'nombre del cliente', 'nombre cliente', 'cliente nombre', 'razon social', 'nombre o razon social', 'apellido y nombre', 'nombre y apellido', 'representado', 'poderdante'],
  caratula: ['caratula', 'caratulas', 'caratulado', 'autos', 'autos caratulados', 'causa', 'juicio', 'titulo', 'asunto', 'caso'],
  numero: ['numero', 'nro', 'n', 'numero de expediente', 'numero expediente', 'nro expediente', 'nro de expediente', 'n expediente', 'n de expediente', 'nro expte', 'n expte', 'n de expte', 'nro de expte', 'expte', 'exp', 'expediente', 'cuij', 'iue', 'numero de causa', 'nro causa', 'n causa'],
  organismo: ['juzgado', 'juzgado u organismo', 'organismo', 'tribunal', 'juzgado secretaria', 'juzgado y secretaria', 'juzgado interviniente', 'radicacion', 'oficina', 'dependencia'],
  jurisdiccion: ['jurisdiccion', 'provincia', 'justicia', 'provincia o justicia'],
  rol: ['rol', 'rol del cliente', 'caracter', 'parte', 'representamos a', 'actor o demandado', 'actora demandada'],
  contraparte: ['contraparte', 'contraria', 'parte contraria', 'contrario'],
  materia: ['materia', 'tipo', 'tipo de juicio', 'tipo de causa', 'objeto', 'tipo de caso'],
  fuero: ['fuero'],
  proceso: ['tipo de proceso', 'proceso', 'tipo proceso'],
  estado: ['etapa', 'estado', 'etapa procesal', 'estado procesal', 'situacion', 'estado actual', 'etapa o estado'],
  inicio: ['fecha de inicio', 'fecha inicio', 'inicio', 'fecha de demanda', 'fecha demanda', 'iniciado', 'fecha de inicio del juicio'],
  impulso: ['fecha del ultimo impulso', 'ultimo impulso', 'fecha ultimo impulso', 'fecha de ultimo impulso', 'impulso', 'ultimo acto impulsorio'],
  movimiento: ['ultimo movimiento', 'fecha ultimo movimiento', 'fecha del ultimo movimiento', 'ultima actuacion', 'fecha ultima actuacion', 'ultimo proveido', 'ultima novedad'],
  vencimiento: ['proximo vencimiento', 'vencimiento', 'vence', 'fecha de vencimiento', 'vencimientos', 'fecha vencimiento'],
  paso: ['proximo paso', 'pendiente', 'pendientes', 'a hacer', 'tarea', 'proxima tarea', 'que falta'],
  documento: ['dni', 'cuit', 'cuil', 'dni cuit', 'cuit dni', 'cuit o dni', 'dni o cuit', 'cuit cuil', 'documento', 'dni o cuit del cliente', 'cuit o dni del cliente', 'dni cliente', 'cuit cliente', 'documento del cliente'],
  telefono: ['telefono', 'tel', 'celular', 'whatsapp', 'telefono del cliente', 'telefono cliente', 'movil', 'cel'],
  email: ['correo', 'email', 'e mail', 'mail', 'correo electronico', 'correo del cliente', 'email del cliente', 'mail del cliente'],
};

const plano = (t: string) => normalizar(t).replace(/[^a-z0-9ñ]+/g, ' ').trim();
const EXACTO = new Map(CAMPOS.flatMap((c) => NOMBRES[c].map((n) => [n, c] as const)));

function campoDe(encabezado: string): Campo | null {
  const t = plano(encabezado);
  return EXACTO.get(t) ?? EXACTO.get(t.replace(/ (?:dd mm aaaa|obligatoria|obligatorio|opcional)$/, '')) ?? null;
}

const pareceNumero = (t: string) => /\d/.test(t) && !/\s(?:c|s)\/|[a-zñ]{4,}\s+[a-zñ]{3,}/i.test(t);
const pareceCaratula = (t: string) => /\s(?:c|s)\s?\/|\scontra\s|\ssobre\s/i.test(t);

export type Reconocida = {
  encabezados: string[];
  /** Las filas de datos, sin el encabezado ni lo que hay arriba. */
  filas: Fila[];
  mapa: Mapa;
  /** Las líneas de arriba del encabezado, para mostrar qué se dejó afuera. */
  salteadas: string[];
};

export function reconocer(filas: Fila[]): Reconocida {
  const puntajes = filas.slice(0, 15).map((f) => new Set(f.celdas.map(campoDe).filter(Boolean)).size);
  const mejor = Math.max(...puntajes);
  // Sin encabezados conocidos, el encabezado es la primera fila con varias columnas.
  const i = mejor >= 1 ? puntajes.indexOf(mejor) : Math.max(0, filas.findIndex((f) => f.celdas.filter(Boolean).length > 1));
  const cabeza = filas[i];
  const datos = filas.slice(i + 1).filter((f) => f.celdas.join('|') !== cabeza.celdas.join('|'));
  const ancho = Math.max(cabeza.celdas.length, ...datos.filter((f) => !f.corrida).map((f) => f.celdas.length));
  const encabezados = Array.from({ length: ancho }, (_, k) => cabeza.celdas[k] ?? '');

  const usados = new Set<Campo>();
  const mapa = encabezados.map((e, k) => {
    let campo = campoDe(e);
    const muestras = datos.filter((f) => !f.corrida && f.celdas[k]).slice(0, 40).map((f) => f.celdas[k]);
    const la_mayoria = (es: (t: string) => boolean) => muestras.length > 0 && muestras.filter(es).length * 2 > muestras.length;
    // «Expediente» o «Causa» puede ser la carátula o el número: lo dice el contenido.
    if (campo === 'numero' && la_mayoria(pareceCaratula)) campo = 'caratula';
    else if (campo === 'caratula' && !la_mayoria(pareceCaratula) && la_mayoria(pareceNumero)) campo = 'numero';
    if (!campo || usados.has(campo)) return null;
    usados.add(campo);
    return campo;
  });
  return { encabezados, filas: datos, mapa, salteadas: filas.slice(0, i).map((f) => f.celdas.filter(Boolean).join(' · ')) };
}

/** Cada campo va en una sola columna: al elegirlo en otra, se suelta la anterior. */
export function elegirCampo(mapa: Mapa, columna: number, campo: Campo | null): Mapa {
  return mapa.map((c, k) => (k === columna ? campo : c === campo ? null : c));
}

// --- Planilla modelo ------------------------------------------------------------------

const DEL_MODELO: Campo[] = ['cliente', 'documento', 'telefono', 'email', 'caratula', 'numero', 'jurisdiccion', 'organismo', 'fuero', 'materia', 'proceso', 'rol', 'contraparte', 'inicio', 'impulso', 'vencimiento', 'paso', 'estado'];
/** Partes inventadas. */
const EJEMPLOS: Partial<Record<Campo, string>>[] = [
  {
    cliente: 'Empresa Ejemplo S.A.',
    documento: '30-00000000-0',
    caratula: 'Empresa Ejemplo S.A. c/ Deudor Uno s/ ejecutivo',
    numero: '1234/2026',
    jurisdiccion: 'Tierra del Fuego',
    organismo: 'Juzgado Civil y Comercial N.º 1',
    materia: 'Cobro de pesos',
    proceso: 'Ejecutivo',
    rol: 'Actora',
    contraparte: 'Deudor Uno',
    inicio: '10/03/2026',
    impulso: '02/11/2026',
    vencimiento: '05/02/2027, contestar traslado',
    paso: 'Pedir embargo',
  },
  { cliente: 'Cliente Dos', caratula: 'Asesoramiento por un contrato de alquiler', contraparte: 'Locador Ejemplo', paso: 'Revisar el contrato' },
];

export function planillaModelo(): { nombre: string; filas: string[][] }[] {
  const cabeza = DEL_MODELO.map((c) => NOMBRE_CAMPO[c]);
  return [
    { nombre: 'Causas', filas: [cabeza] },
    { nombre: 'Ejemplo', filas: [cabeza, ...EJEMPLOS.map((e) => DEL_MODELO.map((c) => e[c] ?? ''))] },
  ];
}
