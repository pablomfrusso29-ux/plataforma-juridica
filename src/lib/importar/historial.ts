// El historial de las causas, de las que ya están y de las que vienen en la misma
// planilla: en una hoja aparte, en una hoja por causa o en una celda. Un movimiento
// por fila, el enlace al portal y las fechas programadas. La causa se busca por número; lo
// dudoso no entra hasta que el abogado lo resuelve y lo que ya está no se repite.
// Funciones puras; la base está en importar_planilla.
import { formatoCorto } from '../fechas';
import { nombradosEn, numerosDe } from '../portales/avisos';
import { leerEnlacePortal, type Jurisdiccion } from '../portales/portales';
import { normalizar } from '../tesauro';
import type { Expediente, Movimiento, TipoMovimiento, Vencimiento } from '../tipos';
import { claveDeNombre, claveDeNumero, leerFechaYTexto } from './causas';
import { plano } from './columnas';
import { direccionDe, direccionesDe, esDeDatos, muestras, pareceSer, partirHistorial, portalDeLaDireccion } from './contenido';
import type { Fila } from './planilla';

export const MAX_MOVIMIENTOS = 5000;

// --- Qué es cada columna ------------------------------------------------------------------

export const NOMBRE_CAMPO_HISTORIAL = {
  numero: 'Número de expediente',
  caratula: 'Carátula',
  fecha: 'Fecha',
  tipo: 'Qué fue',
  detalle: 'Detalle',
  programada: 'Fecha programada',
  enlace: 'Enlace al portal',
  esta: 'Si ya está en el historial',
} as const;
export type CampoHistorial = keyof typeof NOMBRE_CAMPO_HISTORIAL;
export const CAMPOS_HISTORIAL = Object.keys(NOMBRE_CAMPO_HISTORIAL) as CampoHistorial[];

/** «sumar»: su texto se agrega al detalle, con el título de la columna. */
export type Destino = CampoHistorial | 'sumar';
export type ColumnaHistorial = { es: Destino; entra: boolean; /** Lleva a sitios que no son un portal judicial. */ ajena?: boolean };

const NOMBRES: Record<CampoHistorial, string[]> = {
  numero: ['numero', 'nro', 'n', 'numero de expediente', 'numero expediente', 'nro expediente', 'nro de expediente', 'n expediente', 'n de expediente', 'nro expte', 'n expte', 'n de expte', 'nro de expte', 'expte', 'exp', 'expediente', 'cuij', 'iue', 'numero de causa', 'nro causa', 'n causa', 'n de causa'],
  caratula: ['caratula', 'caratulado', 'autos', 'autos caratulados', 'causa', 'juicio', 'caso'],
  fecha: ['fecha', 'fecha del movimiento', 'fecha movimiento', 'fecha de la actuacion', 'fecha actuacion', 'fecha de la novedad', 'fecha novedad', 'dia', 'fecha de presentacion', 'fecha del proveido', 'fecha de firma'],
  tipo: ['tipo', 'tipo de novedad', 'novedad', 'movimiento', 'tipo de movimiento', 'actuacion', 'tipo de actuacion', 'acto', 'tramite', 'titulo', 'tipo de tramite', 'que fue', 'evento', 'asunto'],
  detalle: ['detalle', 'detalles', 'descripcion', 'observaciones', 'observacion', 'comentario', 'comentarios', 'texto', 'resumen', 'notas'],
  programada: ['fecha programada', 'fecha futura', 'proxima fecha', 'vencimiento', 'vence', 'fecha de vencimiento', 'fecha vencimiento', 'proximo vencimiento', 'fecha de audiencia', 'fecha audiencia', 'audiencia'],
  enlace: ['enlace', 'link', 'url', 'enlace al portal', 'enlace en el portal', 'link al portal', 'expediente en kayen', 'enlace kayen', 'link kayen', 'kayen', 'enlace al expediente', 'link al expediente', 'mev', 'pjn'],
  esta: ['esta en el historial', 'ya esta en el historial', 'en el historial', 'en historial'],
};
const EXACTO = new Map(CAMPOS_HISTORIAL.flatMap((c) => NOMBRES[c].map((n) => [n, c] as const)));
const campoDe = (encabezado: string) => EXACTO.get(plano(encabezado)) ?? null;

export type ReconocidoHistorial = { encabezados: string[]; filas: Fila[]; columnas: ColumnaHistorial[]; salteadas: string[] };

export function reconocerHistorial(todas: Fila[]): ReconocidoHistorial {
  const puntajes = todas.slice(0, 15).map((f) => new Set(f.celdas.map(campoDe).filter(Boolean)).size);
  const mejor = Math.max(0, ...puntajes);
  const i = mejor ? puntajes.indexOf(mejor) : Math.max(0, todas.findIndex((f) => f.celdas.filter(Boolean).length > 1));
  const sinTitulos = mejor === 0 && esDeDatos(todas[i]);
  const cabeza: Fila = sinTitulos ? { n: 0, celdas: [] } : todas[i];
  const filas = sinTitulos ? todas.slice(i) : todas.slice(i + 1).filter((f) => f.celdas.join('|') !== cabeza.celdas.join('|'));
  const ancho = Math.max(cabeza.celdas.length, ...filas.filter((f) => !f.corrida).map((f) => f.celdas.length));
  const encabezados = Array.from({ length: ancho }, (_, k) => cabeza.celdas[k] ?? '');

  const usados = new Set<CampoHistorial>();
  const columnas = encabezados.map((e, k): ColumnaHistorial => {
    const lleva = direccionesDe(filas, k);
    if (lleva === 'ajena') return { es: 'sumar', entra: false, ajena: true };
    if (lleva === 'portal') {
      if (usados.has('enlace')) return { es: 'sumar', entra: false };
      usados.add('enlace');
      return { es: 'enlace', entra: true };
    }
    const campo = campoDe(e);
    // Sin ninguna dirección, «Enlace» no sirve de enlace.
    if (!campo || campo === 'enlace' || usados.has(campo)) return { es: 'sumar', entra: false };
    usados.add(campo);
    // El detalle puede traer notas propias: lo suma el abogado, si quiere.
    return { es: campo, entra: campo !== 'detalle' };
  });
  // Lo que el título no dijo, por el contenido.
  const poner = (k: number, es: CampoHistorial, entra = true) => {
    usados.add(es);
    columnas[k] = { es, entra };
  };
  columnas.forEach((c, k) => {
    if (c.es !== 'sumar' || c.ajena) return;
    const p = pareceSer(filas, k);
    if ((p === 'numero' || p === 'caratula' || p === 'fecha') && !usados.has(p)) poner(k, p);
  });
  // Si nada más dice qué fue, lo dice el detalle, y si no, el texto más largo: un movimiento sin eso no se entiende.
  if (!usados.has('tipo')) {
    const largo = (k: number) => (columnas[k].es === 'sumar' && !columnas[k].ajena && pareceSer(filas, k) !== 'fecha' ? muestras(filas, k).reduce((n, f) => n + f.celdas[k].length, 0) : 0);
    const k = usados.has('detalle') ? columnas.findIndex((c) => c.es === 'detalle') : columnas.reduce((m, _, x) => (largo(x) > (m < 0 ? 0 : largo(m)) ? x : m), -1);
    if (k >= 0 && muestras(filas, k).some((f) => /[a-z]{4}/i.test(f.celdas[k]))) poner(k, 'tipo');
  }
  return { encabezados, filas, columnas, salteadas: todas.slice(0, i).map((f) => f.celdas.filter(Boolean).join(' · ')) };
}

/** Cada campo va en una sola columna; la que lo tenía pasa a «sumar», afuera. */
export function elegirDestino(columnas: ColumnaHistorial[], k: number, es: Destino): ColumnaHistorial[] {
  return columnas.map((c, i) => (i === k ? { ...c, es, entra: true } : es !== 'sumar' && c.es === es ? { ...c, es: 'sumar', entra: false } : c));
}

// --- Revisar --------------------------------------------------------------------------------

export type CausaCargada = Pick<Expediente, 'id' | 'numero' | 'caratula' | 'jurisdiccion' | 'estado'> & { enlace: string | null; /** Viene en la misma planilla y todavía no está lista: dónde está. */ espera?: string };
export type YaEnHistorial = {
  causas: CausaCargada[];
  movimientos: Pick<Movimiento, 'id' | 'expediente_id' | 'fecha' | 'titulo' | 'descripcion'>[];
  vencimientos: Pick<Vencimiento, 'expediente_id' | 'fecha' | 'titulo'>[];
};

export type ResueltoHistorial = {
  /** Fechas corregidas, por renglón. */
  fechas: Record<string, { fecha?: string; programada?: string }>;
  afuera: string[];
  /** «causa:<clave>» → el expediente, o «ninguna»; «igual:<fila>» → «si» o «no»; «agenda:<fila>» → «no». */
  respuestas: Record<string, string>;
  /** Tipos que el abogado sumó o sacó; los demás siguen lo que propone la app. */
  tipos: Record<string, boolean>;
};
export const NADA_RESUELTO_HISTORIAL: ResueltoHistorial = { fechas: {}, afuera: [], respuestas: {}, tipos: {} };

export type MovimientoParaCargar = {
  expediente: string;
  fecha: string | null;
  tipo: TipoMovimiento;
  titulo: string;
  descripcion: string | null;
  /** Solo si la planilla lo dice; si no, lo confirma el abogado. */
  impulsa: boolean | null;
  vencimiento: { titulo: string; fecha: string } | null;
};
export type SalidaHistorial = { etiqueta: string; responder?: [string, string]; fechas?: { fecha?: string; programada?: string } };
export type ProblemaHistorial = { texto: string; salidas?: SalidaHistorial[]; /** Hay que elegir la causa; la respuesta vale para todas las filas con esta clave. */ causa?: string; fecha?: boolean; /** Puede repetir uno del mismo día. */ igual?: boolean };
export type FilaHistorial = {
  id: string;
  /** «Historial, fila 12» */
  donde: string;
  estado: 'lista' | 'revisar' | 'ya_esta' | 'afuera';
  causa: CausaCargada | null;
  /** Lo que dice la planilla, para reconocerla. */
  dice: string;
  tipo: string;
  /** No entra porque su tipo está desmarcado. */
  porTipo: boolean;
  problemas: ProblemaHistorial[];
  avisos: string[];
  repite: string | null;
  /** Nulo si la fila solo trae el enlace. */
  cargar: MovimientoParaCargar | null;
};
export type TipoEnPlanilla = { clave: string; tipo: string; cuantos: number; entra: boolean };
export type RevisionHistorial = {
  /** Entre las que se puede elegir: las que ya están y las de esta planilla. */
  causas: CausaCargada[];
  filas: FilaHistorial[];
  enlaces: { expediente: string; enlace: string }[];
  /** Lo que no se sabe de qué causa es, una vez por cada número, carátula u hoja. */
  sinCausa: { problema: ProblemaHistorial; filas: FilaHistorial[] }[];
  /** Hojas con filas sin número debajo de otras que sí lo tienen: puede ser el mismo. */
  vacias: { hoja: string; cuantas: number }[];
  /** Los enlaces que no se guardan y por qué. */
  avisosDeEnlaces: string[];
  /** Vacío si la columna es texto libre y no una clasificación. */
  tipos: TipoEnPlanilla[];
};

const TIPOS: [RegExp, TipoMovimiento][] = [
  [/cedula|notificacion/, 'cedula'],
  [/audiencia/, 'audiencia'],
  [/sentencia|resolucion|interlocutori/, 'resolucion'],
  [/providencia|proveido|decreto|despacho/, 'providencia'],
  [/(escrito|presentacion).*(contrari|contraparte|demandad)/, 'escrito_contraparte'],
  [/(escrito|presentacion).*(propi|nuestr)/, 'escrito_propio'],
  [/^nota/, 'nota'],
];
export const tipoDeMovimiento = (t: string): TipoMovimiento => TIPOS.find(([r]) => r.test(normalizar(t)))?.[1] ?? 'otro';

/** Lo propio del estudio o del organismo no es del expediente: entra solo si el abogado lo marca. */
const esInterno = (t: string) => /\bintern[oa]s?\b|\bnotas? propias?\b|\bdictam(?!en(?:es)? (?:pericial|fiscal|del? (?:perito|fiscal|ministerio)))/.test(normalizar(t));

const igual = (t: string | null | undefined) => normalizar(t ?? '').replace(/[^a-z0-9ñ]+/g, ' ').trim();
const recortar = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
const largas = (t: string) => new Set(igual(t).split(' ').filter((p) => p.length > 3));
/** Dicen casi lo mismo: las palabras del más corto están en el otro. */
function parecidos(a: string, b: string): boolean {
  const [x, y] = [largas(a), largas(b)].sort((p, q) => p.size - q.size);
  return x.size > 0 && [...x].filter((p) => y.has(p)).length / x.size >= 0.6;
}
/** La hora se pierde al leer la fecha: una audiencia la necesita. */
const horaDe = (t: string) => /\b([01]?\d|2[0-3]):[0-5]\d\b/.exec(t)?.[0].replace(/^0:00$|^00:00$/, '') ?? '';

/** Un renglón del historial, venga de donde venga. */
export type Leida = {
  id: string;
  hoja: string;
  donde: string;
  numero: string;
  caratula: string;
  fecha: string;
  tipo: string;
  detalle: string;
  programada: string;
  enlace: string | null;
  esta: boolean;
  sumar: [string, string][];
  /** Todo lo que dice la fila, entre o no: para no perder dos parecidas ni repetir una. */
  todo: string;
  /** Ya se sabe de qué causa es. */
  causa?: string;
  /** La pregunta «¿de qué causa es?» se responde una vez para toda la hoja. */
  deLaHoja?: boolean;
  /** No dice la causa: la última que dijo la hoja, más arriba. */
  previa?: { numero: string; caratula: string };
  avisos: string[];
  corrida?: number;
};

const nombreDe = (c: CausaCargada) => [c.numero, recortar(c.caratula, 60)].filter(Boolean).join(' · ');

type Encontrada = { unica?: CausaCargada; aviso?: string; /** Las que podrían ser. */ cerca: CausaCargada[] };

/**
 * Busca una causa por lo que dice la planilla. Primero el número tal cual; después,
 * el número escrito de otra forma o junto con la carátula. Lo que solo se parece no
 * se da por bueno: se propone.
 */
function buscadorDeCausas(todas: CausaCargada[]) {
  const sumar = (m: Map<string, CausaCargada[]>, k: string, c: CausaCargada) => k && m.set(k, [...(m.get(k) ?? []), c]);
  const porClave = new Map<string, CausaCargada[]>();
  const porBase = new Map<string, CausaCargada[]>();
  const porCara = new Map<string, CausaCargada[]>();
  const base = (n: { numero: string; anio: string; resto: string }) => `${n.numero}/${n.anio}${n.resto}`;
  const nombres = todas.map((c) => ({ c, palabras: new Set(claveDeNombre(c.caratula).split(' ')) }));
  for (const c of todas) {
    sumar(porClave, claveDeNumero(c.numero ?? ''), c);
    const [n] = numerosDe(c.numero ?? '');
    if (n) sumar(porBase, base(n), c);
    sumar(porCara, claveDeNombre(c.caratula), c);
  }
  const vistas = new Map<string, Encontrada>();
  const buscar = (numero: string, caratula: string, j: Jurisdiccion | null): Encontrada => {
    const cara = claveDeNombre(caratula);
    // El mismo número puede existir en dos provincias o dos fueros: decide la carátula, y si no, el portal.
    const fino = (xs: CausaCargada[]) => [xs, xs.filter((c) => cara && claveDeNombre(c.caratula) === cara), xs.filter((c) => j && c.jurisdiccion === j)].find((x) => x.length === 1)?.[0];
    const clave = claveDeNumero(numero);
    const iguales = porClave.get(clave) ?? [];
    if (iguales.length) return { unica: fino(iguales), cerca: iguales };
    // «3/2026» que Excel convirtió en 01/03/2026.
    const f = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((numero || caratula).trim());
    const deFecha = f ? (porClave.get(`${Number(f[2])}/${f[3]}`) ?? []) : [];
    if (deFecha.length === 1) return { unica: deFecha[0], aviso: `Excel convirtió el número en la fecha ${numero || caratula}: es ${deFecha[0].numero}.`, cerca: [] };
    // El número adentro de un texto: «Expte. 123/2025, Uno c/ Dos».
    const texto = `${numero} ${caratula}`;
    const nombrados = [...new Set(numerosDe(texto).flatMap((n) => porClave.get(base(n)) ?? []))];
    const uno = fino(nombrados);
    const conMas = /\(|\b(?:inc|incidente|cuerpo|legajo)\b/i.test(numero) || /\d\s*\(/.test(caratula);
    if (uno && !conMas) return { unica: uno, aviso: `Encontrada por el número ${uno.numero}.`, cerca: [] };
    const porCaratula = cara ? (porCara.get(cara) ?? []) : clave ? (porCara.get(claveDeNombre(numero)) ?? []) : [];
    if (porCaratula.length === 1 && (!/\d/.test(numero) || !porCaratula[0].numero)) return { unica: porCaratula[0], aviso: 'Encontrada por la carátula.', cerca: [] };
    // Hasta acá, seguro. Lo que sigue se pregunta.
    const parecidas = [...new Set([...nombrados, ...numerosDe(texto).flatMap((n) => porBase.get(base(n)) ?? []), ...porCaratula])];
    if (parecidas.length || /\d/.test(numero)) return { cerca: parecidas };
    const suyas = claveDeNombre(caratula || numero).split(' ').filter((p) => p.length > 2);
    return { cerca: suyas.join('').length < 5 ? [] : nombres.filter((x) => suyas.every((p) => x.palabras.has(p))).map((x) => x.c) };
  };
  return (numero: string, caratula: string, enlace: string | null): Encontrada => {
    const j = enlace ? portalDeLaDireccion(enlace) : null;
    const k = `${numero}|${caratula}|${j}`;
    if (!vistas.has(k)) vistas.set(k, buscar(numero, caratula, j));
    return vistas.get(k)!;
  };
}

/**
 * La columna que une el historial con las causas es la que más causas encuentra,
 * diga lo que diga su título: un registro puede tener dos números.
 */
export function unirConCausas(r: ReconocidoHistorial, causas: CausaCargada[]): ReconocidoHistorial {
  if (!causas.length) return r;
  const buscar = buscadorDeCausas(causas);
  const filas = r.filas.filter((f) => !f.corrida).slice(0, 200);
  const aciertos = r.columnas.map((c, k) => (c.ajena || !['numero', 'caratula', 'sumar'].includes(c.es) ? 0 : filas.filter((f) => f.celdas[k] && buscar(f.celdas[k], '', null).unica).length));
  const mejor = aciertos.indexOf(Math.max(...aciertos));
  const actual = Math.max(0, ...r.columnas.map((c, k) => (c.es === 'numero' || c.es === 'caratula' ? aciertos[k] : 0)));
  if (aciertos[mejor] <= actual) return r;
  return { ...r, columnas: elegirDestino(r.columnas, mejor, 'numero').map((c) => (c.es === 'caratula' && aciertos[mejor] > 0 ? { ...c, entra: false } : c)) };
}

/** Una hoja con un movimiento por fila. */
export function leerHojaHistorial(nombre: string, { encabezados, filas, columnas }: ReconocidoHistorial): Leida[] {
  const k = Object.fromEntries(CAMPOS_HISTORIAL.map((c) => [c, columnas.findIndex((x) => x.es === c && x.entra)])) as Record<CampoHistorial, number>;
  const kDetalle = columnas.findIndex((x) => x.es === 'detalle');
  let previa: Leida['previa'];
  return filas.flatMap((f): Leida[] => {
    const celda = (c: CampoHistorial) => (k[c] >= 0 ? (f.celdas[k[c]] ?? '') : '');
    const url = k.enlace >= 0 ? direccionDe(f, k.enlace) : null;
    const base: Leida = {
      id: `${nombre}:${f.n}`,
      hoja: nombre,
      donde: `${nombre}, fila ${f.n}`,
      numero: celda('numero'),
      caratula: celda('caratula'),
      fecha: celda('fecha'),
      tipo: celda('tipo'),
      detalle: celda('detalle'),
      programada: celda('programada'),
      enlace: url && portalDeLaDireccion(url) ? url : null,
      esta: /^(si|s|x|true|verdadero)$/.test(normalizar(celda('esta'))),
      sumar: columnas.flatMap((c, i): [string, string][] => {
        const texto = f.celdas[i] ?? '';
        const lleva = f.enlaces?.[i];
        return c.es === 'sumar' && c.entra && (texto || lleva) ? [[encabezados[i] || `Columna ${i + 1}`, [texto, lleva && lleva !== texto ? lleva : ''].filter(Boolean).join(' ')]] : [];
      }),
      todo: f.celdas.join('|'),
      deLaHoja: k.numero < 0 && k.caratula < 0,
      avisos: f.aviso ? [f.aviso] : [],
      ...(f.corrida ? { corrida: f.celdas.length } : {}),
    };
    if (base.numero || base.caratula) previa = { numero: base.numero, caratula: base.caratula };
    else if (previa) base.previa = previa;
    // Sin columna de fecha, la fecha puede estar adentro del texto.
    const con = k.fecha < 0 ? [k.tipo, kDetalle].find((i) => i >= 0 && columnas[i].entra && pareceSer([f], i) === 'historial') : undefined;
    return con === undefined ? [base] : enTramos(f, con, base);
  });
}

const enTramos = (f: Fila, k: number, base: Leida): Leida[] =>
  partirHistorial(f.saltos?.[k] ?? f.celdas[k] ?? '').map((t, i, todos) => ({
    ...base,
    id: `${base.id}:${k}:${i}`,
    fecha: t.fecha,
    tipo: '',
    detalle: t.texto,
    programada: '',
    todo: `${t.fecha} ${t.texto} ${i}`,
    avisos: todos.length > 1 ? [...base.avisos, `Es la parte ${i + 1} de ${todos.length} de la misma celda.`] : base.avisos,
  }));

/** El historial que viene en la fila de la causa, en una celda o en varias columnas. */
export function leerCeldasHistorial(nombre: string, filas: Fila[], columnas: number[], causaDe: (n: number) => string | null): Leida[] {
  return filas.flatMap((f) => {
    const causa = f.corrida ? null : causaDe(f.n);
    if (!causa) return [];
    const base: Leida = { id: `${nombre}:${f.n}`, hoja: nombre, donde: `${nombre}, fila ${f.n}`, numero: '', caratula: '', fecha: '', tipo: '', detalle: '', programada: '', enlace: null, esta: false, sumar: [], todo: '', causa, avisos: [] };
    return columnas.flatMap((k) => enTramos(f, k, base));
  });
}

/** De qué causa es una hoja entera, por su nombre o por lo que tiene arriba. Una sola, o ninguna. */
export function causaDeLaHoja(nombre: string, arriba: string[], causas: CausaCargada[]): CausaCargada | null {
  const clave = claveDeNumero(nombre);
  const cara = claveDeNombre(nombre);
  const textos = [nombre, ...arriba].map(igual);
  for (const es of [
    (c: CausaCargada) => !!clave && claveDeNumero(c.numero ?? '') === clave,
    (c: CausaCargada) => nombradosEn([nombre, ...arriba].join('\n'), [c]).length > 0,
    (c: CausaCargada) => claveDeNombre(c.caratula) === cara || textos.some((t) => t.includes(igual(c.caratula))),
    // Excel corta el nombre de la hoja en 31 letras.
    (c: CausaCargada) => igual(nombre).length >= 8 && igual(c.caratula).startsWith(igual(nombre)),
  ]) {
    const suyas = causas.filter(es);
    if (suyas.length === 1) return suyas[0];
  }
  return null;
}

export function revisarHistorial(
  crudas: Leida[],
  ya: YaEnHistorial,
  r: ResueltoHistorial,
  o: {
    hoy: string;
    /** Lo que hay arriba del encabezado de cada hoja. */
    arriba?: Record<string, string[]>;
    /** Los enlaces que vienen en la fila de la causa. */
    enlaces?: { causa: string; url: string }[];
  },
): RevisionHistorial {
  const { hoy } = o;
  const leidas = crudas.map((l) => ({ ...l, fecha: r.fechas[l.id]?.fecha ?? l.fecha, programada: r.fechas[l.id]?.programada ?? l.programada }));
  const porId = new Map(ya.causas.map((c) => [c.id, c]));

  // --- De qué causa es cada fila
  const buscador = buscadorDeCausas(ya.causas);
  type Hallada = { causa: CausaCargada | null; aviso?: string; problema?: ProblemaHistorial; ninguna?: boolean };
  const buscar = (l: Pick<Leida, 'causa' | 'numero' | 'caratula' | 'enlace'>): Hallada | null => {
    if (l.causa) return { causa: porId.get(l.causa) ?? null };
    const numero = claveDeNumero(l.numero);
    const cara = claveDeNombre(l.caratula);
    if (!numero && !cara) return null;
    const clave = `causa:${numero}|${cara}`;
    const respondio = r.respuestas[clave];
    if (respondio === 'ninguna') return { causa: null, ninguna: true };
    const elegida = respondio && porId.get(respondio);
    if (elegida) return { causa: elegida };
    const { unica, aviso, cerca } = buscador(l.numero, l.caratula, l.enlace);
    if (unica) return { causa: unica, aviso };
    const que = [l.numero && `«${recortar(l.numero, 90)}»`, l.caratula && `«${recortar(l.caratula, 90)}»`].filter(Boolean).join(', ');
    return {
      causa: null,
      problema: {
        causa: clave,
        texto: cerca.length === 1 ? `${que}: no está igual en tus causas, pero se parece a esta. ¿Es?` : cerca.length ? `${que}: puede ser más de una de tus causas. ¿Cuál es?` : `${que}: no encontré esa causa entre las tuyas.`,
        salidas: cerca.slice(0, 4).map((c) => ({ etiqueta: nombreDe(c), responder: [clave, c.id] })),
      },
    };
  };
  const halladas = leidas.map(buscar);
  // El enlace al portal es uno por causa: sirve para las filas que no traen el número.
  const porEnlace = new Map<string, Set<string>>();
  const anotar = (url: string | null, id: string) => url && porEnlace.set(url, (porEnlace.get(url) ?? new Set()).add(id));
  ya.causas.forEach((c) => anotar(c.enlace, c.id));
  halladas.forEach((h, i) => h?.causa && anotar(leidas[i].enlace, h.causa.id));
  o.enlaces?.forEach((e) => anotar(e.url, e.causa));
  const hojas = new Map<string, CausaCargada | null>();
  const deLaHoja = (h: string) => {
    if (!hojas.has(h)) hojas.set(h, causaDeLaHoja(h, o.arriba?.[h] ?? [], ya.causas));
    return hojas.get(h)!;
  };
  const dondeVa = leidas.map((l, i): Hallada => {
    if (halladas[i]) return halladas[i];
    const clave = l.deLaHoja ? `causa:hoja ${l.hoja}` : l.enlace ? `causa:${l.enlace}` : `causa:fila ${l.id}`;
    const respondio = r.respuestas[clave];
    if (respondio === 'ninguna') return { causa: null, ninguna: true };
    const elegida = respondio && porId.get(respondio);
    if (elegida) return { causa: elegida };
    const hoja = l.deLaHoja ? deLaHoja(l.hoja) : null;
    if (hoja) return { causa: hoja };
    if (l.previa && r.respuestas[`arriba:${l.hoja}`] === 'si') {
      const arriba = buscar({ ...l.previa, enlace: null });
      if (arriba) return arriba;
    }
    const suyas = l.enlace ? porEnlace.get(l.enlace) : undefined;
    if (suyas && suyas.size > 1) {
      // El mismo enlace en un principal y su incidente: se pregunta fila por fila.
      const propia = `causa:fila ${l.id}`;
      const dicha = r.respuestas[propia];
      if (dicha === 'ninguna') return { causa: null, ninguna: true };
      if (dicha && porId.has(dicha)) return { causa: porId.get(dicha)! };
      return { causa: null, problema: { causa: propia, texto: 'No trae el número, y su enlace es el de más de una causa. ¿Cuál es?', salidas: [...suyas].slice(0, 4).map((x) => ({ etiqueta: nombreDe(porId.get(x)!), responder: [propia, x] })) } };
    }
    if (suyas?.size === 1) return { causa: porId.get([...suyas][0])!, aviso: 'Sin número: es la causa que tiene ese mismo enlace.' };
    return { causa: null, problema: { causa: clave, texto: l.deLaHoja ? `No sé de qué causa es la hoja «${l.hoja}».` : 'No dice de qué causa es.' } };
  });

  // --- Tipos de movimiento
  const cuenta = new Map<string, TipoEnPlanilla>();
  for (const { tipo } of leidas) {
    const t = igual(tipo);
    if (!t) continue;
    const x = cuenta.get(t);
    if (x) x.cuantos++;
    else cuenta.set(t, { clave: t, tipo, cuantos: 1, entra: r.tipos[t] ?? !esInterno(tipo) });
  }
  // Con casi un texto distinto por fila, no es una clasificación.
  // (Los tipos se ofrecen para elegir; lo que no tiene tipo entra siempre.)
  const clasifica = cuenta.size > 0 && cuenta.size <= 30 && (cuenta.size <= 5 || cuenta.size * 2 <= leidas.length);
  const saleElTipo = (t: string) => clasifica && cuenta.get(igual(t))?.entra === false;

  // --- Qué ya estaba. Cada movimiento cargado tapa una sola fila: dos escritos del mismo día son dos.
  const armadas = leidas.map((l, i) => armar(l, dondeVa[i].causa, hoy, r));
  const delDia = new Map<string, YaEnHistorial['movimientos']>();
  for (const m of ya.movimientos) {
    const c = `${m.expediente_id} ${m.fecha}`;
    delDia.set(c, [...(delDia.get(c) ?? []), m]);
  }
  const libres = (x: Armada) => (x.cargar?.fecha ? (delDia.get(`${x.cargar.expediente} ${x.cargar.fecha}`) ?? []) : []);
  const tapados = new Set<string>();
  const estaba = new Map<number, string>();
  const tapar = (es: (m: YaEnHistorial['movimientos'][number], c: MovimientoParaCargar) => boolean) =>
    armadas.forEach((x, i) => {
      if (!x.cargar || estaba.has(i)) return;
      const m = libres(x).find((y) => !tapados.has(y.id) && es(y, x.cargar!));
      if (!m) return;
      tapados.add(m.id);
      estaba.set(i, 'Ya está cargado.');
    });
  tapar((m, c) => igual(m.titulo) === igual(c.titulo) && igual(m.descripcion) === igual(c.descripcion));
  tapar((m, c) => {
    const [a, b] = [igual(m.descripcion), igual(c.descripcion)];
    return igual(m.titulo) === igual(c.titulo) && (!a || !b || a.startsWith(b) || b.startsWith(a));
  });

  const repetidas = new Map<string, string>();
  /** Los de esta carga, para comparar una hoja con otra. */
  const deEsta = new Map<string, { hoja: string; donde: string; dice: string }[]>();
  const agendados = new Set(ya.vencimientos.map((v) => `${v.expediente_id} ${v.fecha} ${igual(v.titulo)}`));
  const filas = leidas.map((l, i): FilaHistorial => {
    const { causa, aviso, problema, ninguna } = dondeVa[i];
    const { cargar, problemas, avisos } = armadas[i];
    if (aviso) avisos.unshift(aviso);
    avisos.push(...l.avisos);
    if (causa?.espera) problemas.unshift({ texto: `Su causa todavía está para revisar: ${causa.espera}.` });
    if (l.corrida) problemas.push({ texto: `Tiene ${l.corrida} columnas y el encabezado otra cantidad: hay una coma de más o falta un dato. Corregila en la planilla y volvé a subirla.` });
    if (problema) problemas.unshift(problema);

    let repite: string | null = null;
    const respondio = r.respuestas[`igual:${l.id}`];
    if (causa && cargar && respondio !== 'no') {
      const toda = `${causa.id} ${l.hoja} ${l.todo}`;
      const otra = repetidas.get(toda);
      if (respondio === 'si') repite = 'Dijiste que es el que ya estaba.';
      else if (l.esta) repite = 'La planilla dice que ya está en el historial.';
      else if (estaba.has(i)) repite = estaba.get(i)!;
      else if (otra) repite = `Es igual a ${otra}.`;
      else {
        repetidas.set(toda, l.donde);
        const dice = `${l.tipo} ${l.detalle || (cargar.descripcion ?? '')}`;
        const dia = `${causa.id} ${cargar.fecha}`;
        const cerca = libres(armadas[i]).find((m) => !tapados.has(m.id) && parecidos(dice, `${m.titulo} ${m.descripcion ?? ''}`));
        const deOtraHoja = cerca ? undefined : deEsta.get(dia)?.find((x) => x.hoja !== l.hoja && parecidos(dice, x.dice));
        if ((cerca || deOtraHoja) && respondio !== 'no') {
          problemas.push({
            texto: cerca ? `Ese día la causa ya tiene «${recortar(cerca.titulo, 100)}». ¿Es el mismo movimiento?` : `Se parece a ${deOtraHoja!.donde}, del mismo día. ¿Es el mismo movimiento?`,
            igual: true,
            salidas: [
              { etiqueta: 'Sí, es el mismo', responder: [`igual:${l.id}`, 'si'] },
              { etiqueta: 'No, es otro', responder: [`igual:${l.id}`, 'no'] },
            ],
          });
        }
        if (cargar.fecha) deEsta.set(dia, [...(deEsta.get(dia) ?? []), { hoja: l.hoja, donde: l.donde, dice }]);
      }
    }
    if (cargar?.vencimiento && !repite) {
      const c = `${cargar.expediente} ${cargar.vencimiento.fecha} ${igual(cargar.vencimiento.titulo)}`;
      if (agendados.has(c)) {
        cargar.vencimiento = null;
        avisos.push('La fecha programada ya está en la agenda.');
      } else agendados.add(c);
    }

    const porTipo = !!cargar && saleElTipo(l.tipo);
    const sale = r.afuera.includes(l.id) || ninguna || porTipo;
    return {
      id: l.id,
      donde: l.donde,
      estado: sale ? 'afuera' : repite ? 'ya_esta' : problemas.length ? 'revisar' : 'lista',
      causa,
      dice: [l.numero, l.caratula].filter(Boolean).join(' · '),
      tipo: l.tipo,
      porTipo,
      problemas,
      avisos,
      repite,
      cargar,
    };
  });

  // --- El enlace de cada causa: vale aunque el movimiento no entre.
  const urls = new Map<string, Set<string>>();
  dondeVa.forEach(({ causa }, i) => {
    const { enlace } = leidas[i];
    if (causa && enlace && !r.afuera.includes(leidas[i].id)) urls.set(causa.id, (urls.get(causa.id) ?? new Set()).add(enlace));
  });
  o.enlaces?.forEach((e) => urls.set(e.causa, (urls.get(e.causa) ?? new Set()).add(e.url)));
  const enlaces: RevisionHistorial['enlaces'] = [];
  const avisosDeEnlaces: string[] = [];
  for (const [id, suyos] of urls) {
    const c = porId.get(id);
    if (!c || c.espera) continue;
    const nombre = c.numero || `«${recortar(c.caratula, 60)}»`;
    const limpios = [...new Set([...suyos].map((u) => leerEnlacePortal(u, c.jurisdiccion as Jurisdiccion).enlace))];
    if (c.enlace) {
      if (!limpios.includes(c.enlace)) avisosDeEnlaces.push(`${nombre}: ya tiene otro enlace, y queda ese.`);
    } else if (limpios.length > 1) avisosDeEnlaces.push(`${nombre}: la planilla trae más de un enlace. Pegá el que corresponda en la ficha del expediente.`);
    else if (!limpios[0]) avisosDeEnlaces.push(`${nombre}: el enlace es del portal de otra justicia.`);
    else enlaces.push({ expediente: id, enlace: limpios[0] });
  }
  const sinCausa = new Map<string, RevisionHistorial['sinCausa'][number]>();
  const vacias = new Map<string, number>();
  filas.forEach((f, i) => {
    const p = f.estado === 'revisar' ? f.problemas.find((x) => x.causa) : undefined;
    if (!p) return;
    const g = sinCausa.get(p.causa!);
    if (g) g.filas.push(f);
    else sinCausa.set(p.causa!, { problema: p, filas: [f] });
    if (leidas[i].previa) vacias.set(leidas[i].hoja, (vacias.get(leidas[i].hoja) ?? 0) + 1);
  });
  return { causas: ya.causas, sinCausa: [...sinCausa.values()].sort((a, b) => b.filas.length - a.filas.length), vacias: [...vacias].map(([hoja, cuantas]) => ({ hoja, cuantas })), filas, enlaces, avisosDeEnlaces, tipos: clasifica ? [...cuenta.values()].sort((a, b) => b.cuantos - a.cuantos) : [] };
}

type Armada = { cargar: MovimientoParaCargar | null; problemas: ProblemaHistorial[]; avisos: string[] };

/** De la fila al movimiento, sin mirar lo que ya hay. */
function armar(l: Leida, causa: CausaCargada | null, hoy: string, r: ResueltoHistorial): Armada {
  const problemas: ProblemaHistorial[] = [];
  const avisos: string[] = [];
  // Solo dice cuál es el enlace.
  if (!l.fecha && !l.tipo && !l.detalle && !l.programada && !l.sumar.length) return { cargar: null, problemas, avisos };

  const x = leerFechaYTexto(l.fecha, hoy);
  const p = leerFechaYTexto(l.programada, hoy);
  if (x.mala || (l.fecha && !x.fecha)) problemas.push({ fecha: true, texto: `«${l.fecha}» no es una fecha que la app entienda. Escribila como dd/mm/aaaa.` });
  else if (!x.fecha && !p.fecha) problemas.push({ fecha: true, texto: 'Falta la fecha.' });
  else if (x.fecha && x.fecha > hoy) {
    problemas.push({
      fecha: true,
      texto: `El ${formatoCorto(x.fecha)} todavía no llegó. ¿Es una fecha programada?`,
      salidas: p.fecha ? [] : [{ etiqueta: 'Sí, llevarla a la agenda', fechas: { fecha: '', programada: l.fecha } }],
    });
  }

  const que = l.tipo || l.detalle || x.texto || p.texto;
  if (!que) avisos.push('La planilla no dice qué fue.');
  const titulo = recortar(que || 'Movimiento importado', 160);
  const renglones = [titulo === que || !l.tipo ? '' : l.tipo, l.tipo || titulo !== l.detalle ? l.detalle : '', l.tipo || l.detalle ? x.texto : ''].filter(Boolean);
  const sumados = l.sumar.map(([t, v]) => `${t}: ${v}`);

  let vencimiento: MovimientoParaCargar['vencimiento'] = null;
  if (l.programada) {
    const agendar = r.respuestas[`agenda:${l.id}`] !== 'no';
    const hora = horaDe(l.programada);
    if (p.fecha && p.fecha >= hoy && agendar && causa?.estado !== 'archivado') {
      const nombre = [recortar(p.texto || que || 'Fecha programada', 140), hora].filter(Boolean).join(', ');
      vencimiento = { fecha: p.fecha, titulo: `${nombre} (importado, sin controlar)` };
    } else {
      sumados.push(`Fecha programada: ${l.programada}`);
      if (!p.fecha) avisos.push(`«${l.programada}» no es una fecha: queda en el detalle y no en la agenda.`);
      else if (p.fecha >= hoy && agendar) avisos.push('La causa está archivada: la fecha programada queda en el detalle y no en la agenda.');
    }
  }
  return {
    cargar: { expediente: causa?.id ?? '', fecha: x.fecha, tipo: tipoDeMovimiento(l.tipo), impulsa: null, titulo, descripcion: [...renglones, ...sumados].join('\n') || null, vencimiento },
    problemas,
    avisos,
  };
}

/** Lo que va a la base: las filas listas y los enlaces nuevos. */
export function historialParaCargar(r: RevisionHistorial): { movimientos: MovimientoParaCargar[]; enlaces: RevisionHistorial['enlaces'] } {
  return { movimientos: r.filas.flatMap((f) => (f.estado === 'lista' && f.cargar ? [f.cargar] : [])), enlaces: r.enlaces };
}
