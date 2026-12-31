// Qué dato es cada columna de la planilla. La app lo propone por el encabezado
// y el abogado lo corrige. Lo que no se reconoce no se pierde: va a una nota.
import { normalizar } from '../tesauro';
import { direccionesDe, esCaratula, esDeDatos, pareceSer } from './contenido';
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
  enlace: 'Enlace al portal',
  historial: 'Historial',
} as const;

export type Campo = keyof typeof NOMBRE_CAMPO;
export const CAMPOS = Object.keys(NOMBRE_CAMPO) as Campo[];
/** Qué campo es cada columna; nulo si va a la nota, «afuera» si no entra. «historial» puede estar en varias. */
export type Mapa = (Campo | 'afuera' | null)[];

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
  enlace: ['enlace', 'link', 'url', 'enlace al portal', 'enlace en el portal', 'link al portal', 'enlace al expediente', 'link al expediente'],
  historial: ['historial', 'movimientos', 'actuaciones', 'novedades', 'seguimiento', 'bitacora', 'historia', 'historial de movimientos', 'historial del expediente'],
};

export const plano = (t: string) => normalizar(t).replace(/[^a-z0-9ñ]+/g, ' ').trim();
const EXACTO = new Map(CAMPOS.flatMap((c) => NOMBRES[c].map((n) => [n, c] as const)));

function campoDe(encabezado: string): Campo | null {
  const t = plano(encabezado);
  return EXACTO.get(t) ?? EXACTO.get(t.replace(/ (?:dd mm aaaa|obligatoria|obligatorio|opcional)$/, '')) ?? null;
}

const pareceNumero = (t: string) => /\d/.test(t) && !/\s(?:c|s)\/|[a-zñ]{4,}\s+[a-zñ]{3,}/i.test(t);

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
  const sinTitulos = mejor === 0 && esDeDatos(filas[i]);
  const cabeza: Fila = sinTitulos ? { n: 0, celdas: [] } : filas[i];
  const datos = sinTitulos ? filas.slice(i) : filas.slice(i + 1).filter((f) => f.celdas.join('|') !== cabeza.celdas.join('|'));
  const ancho = Math.max(cabeza.celdas.length, ...datos.filter((f) => !f.corrida).map((f) => f.celdas.length));
  const encabezados = Array.from({ length: ancho }, (_, k) => cabeza.celdas[k] ?? '');

  const usados = new Set<Campo>();
  const mapa: Mapa = encabezados.map((e, k) => {
    const lleva = direccionesDe(datos, k);
    // Lo que lleva a otro sitio (una carpeta, un registro) no entra si no se lo elige.
    if (lleva === 'ajena') return 'afuera';
    if (lleva === 'portal') return usados.has('enlace') ? 'afuera' : (usados.add('enlace'), 'enlace' as const);
    let campo = campoDe(e);
    const muestras = datos.filter((f) => !f.corrida && f.celdas[k]).slice(0, 40).map((f) => f.celdas[k]);
    const la_mayoria = (es: (t: string) => boolean) => muestras.length > 0 && muestras.filter(es).length * 2 > muestras.length;
    // «Expediente» o «Causa» puede ser la carátula o el número: lo dice el contenido.
    if (campo === 'numero' && la_mayoria(esCaratula)) campo = 'caratula';
    else if (campo === 'caratula' && !la_mayoria(esCaratula) && la_mayoria(pareceNumero)) campo = 'numero';
    // «Enlace» sin ninguna dirección: vacía no molesta, con texto va a la nota.
    if (campo === 'enlace' && (muestras.length || usados.has(campo))) return null;
    if (campo === 'historial') return campo;
    if (!campo || usados.has(campo)) return null;
    usados.add(campo);
    return campo;
  });
  // Lo que el título no dijo, por el contenido.
  mapa.forEach((c, k) => {
    if (c) return;
    const p = pareceSer(datos, k);
    if (p === 'historial') mapa[k] = p;
    else if (p && p !== 'fecha' && !usados.has(p)) {
      usados.add(p);
      mapa[k] = p;
    }
  });
  return { encabezados, filas: datos, mapa, salteadas: filas.slice(0, i).map((f) => f.celdas.filter(Boolean).join(' · ')) };
}

/** Cada campo va en una sola columna: al elegirlo en otra, se suelta la anterior. */
export function elegirCampo(mapa: Mapa, columna: number, campo: Mapa[number]): Mapa {
  const varias = campo === null || campo === 'afuera' || campo === 'historial';
  return mapa.map((c, k) => (k === columna ? campo : !varias && c === campo ? null : c));
}

// --- Planilla modelo ------------------------------------------------------------------

const DEL_MODELO: Campo[] = ['cliente', 'documento', 'telefono', 'email', 'caratula', 'numero', 'jurisdiccion', 'organismo', 'fuero', 'materia', 'proceso', 'rol', 'contraparte', 'inicio', 'impulso', 'vencimiento', 'paso', 'estado', 'enlace'];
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

/** Un movimiento por fila; la causa se reconoce por el número. */
const HISTORIAL_DEL_MODELO = [
  ['Número de expediente', 'Carátula', 'Fecha', 'Qué fue', 'Detalle', 'Fecha programada'],
  ['1234/2026', 'Empresa Ejemplo S.A. c/ Deudor Uno s/ ejecutivo', '10/03/2026', 'Demanda', 'Se presentó la demanda.', ''],
  ['1234/2026', '', '02/11/2026', 'Audiencia', 'El juzgado fijó audiencia de conciliación.', '18/03/2027 10:00'],
];

export function planillaModelo(): { nombre: string; filas: string[][] }[] {
  const cabeza = DEL_MODELO.map((c) => NOMBRE_CAMPO[c]);
  return [
    { nombre: 'Causas', filas: [cabeza] },
    { nombre: 'Historial', filas: [HISTORIAL_DEL_MODELO[0]] },
    { nombre: 'Ejemplo de causas', filas: [cabeza, ...EJEMPLOS.map((e) => DEL_MODELO.map((c) => e[c] ?? ''))] },
    { nombre: 'Ejemplo de historial', filas: HISTORIAL_DEL_MODELO },
  ];
}
