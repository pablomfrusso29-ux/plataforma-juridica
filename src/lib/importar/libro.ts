// El libro entero: qué trae cada hoja y cómo se arma una sola carga con las causas,
// su historial y sus enlaces. Funciones puras; la base está en importar_planilla.
import { claveDeNombre, claveDeNumero, paraCargar, revisar, type CausaParaCargar, type ClienteParaCargar, type Opciones, type Resuelto, type Revision, type YaCargado } from './causas';
import { reconocer, type Reconocida } from './columnas';
import {
  leerCeldasHistorial,
  leerHojaHistorial,
  reconocerHistorial,
  revisarHistorial,
  type CausaCargada,
  type Leida,
  type MovimientoParaCargar,
  type ReconocidoHistorial,
  type ResueltoHistorial,
  type RevisionHistorial,
  type YaEnHistorial,
} from './historial';
import type { Hoja } from './planilla';

/** «ambas»: una fila por movimiento, con los datos de la causa repetidos en cada una. */
export type Clase = 'causas' | 'historial' | 'ambas' | 'no';
export const NOMBRE_CLASE: Record<Clase, string> = { causas: 'Causas', historial: 'Historial', ambas: 'Causas e historial', no: 'No va' };

export function claseDeHoja(hoja: Hoja, unica: boolean): Clase {
  if (!unica && /^(?:ejemplos?(?: de .*)?|instrucciones.*|referencias?|ayuda|leeme|listas?)$/i.test(hoja.nombre.normalize('NFD').replace(/\p{M}/gu, ''))) return 'no';
  const c = reconocer(hoja.filas);
  const h = reconocerHistorial(hoja.filas);
  if (c.filas.length === 0) return unica ? 'causas' : 'no';
  const de = new Set(c.mapa);
  const en = (x: string) => h.columnas.some((y) => y.es === x);
  const k = [c.mapa.indexOf('numero'), c.mapa.indexOf('caratula')].find((x) => x >= 0);
  const llenas = k === undefined ? [] : c.filas.map((f) => f.celdas[k]).filter(Boolean);
  // Una causa por fila casi no repite; un movimiento por fila, sí.
  const repite = llenas.length > 1 && new Set(llenas.map((t) => claveDeNumero(t))).size * 1.5 <= llenas.length;
  if (en('fecha') && (en('tipo') || en('detalle'))) {
    if (k === undefined) return 'historial';
    if (repite) return de.has('cliente') ? 'ambas' : 'historial';
    if (!de.has('cliente') && !de.has('organismo') && !de.has('historial')) return 'historial';
  }
  return de.has('caratula') || (de.has('numero') && de.size > 2) ? 'causas' : 'no';
}

/** Entra una sola hoja de causas por carga; de historial, todas. */
export function clasesDe(hojas: Hoja[]): Clase[] {
  const conDatos = hojas.length === 1;
  let hay = false;
  return hojas.map((h) => {
    const c = claseDeHoja(h, conDatos);
    if (c !== 'causas' && c !== 'ambas') return c;
    if (hay) return 'no';
    hay = true;
    return c;
  });
}

export function elegirClase(clases: Clase[], k: number, clase: Clase): Clase[] {
  const deCausas = (c: Clase) => c === 'causas' || c === 'ambas';
  return clases.map((c, i) => (i === k ? clase : deCausas(clase) && deCausas(c) ? (c === 'ambas' ? 'historial' : 'no') : c));
}

/** En una hoja con las dos cosas, lo que es del movimiento no va a la nota de la causa. */
export function reconocerCausas(hoja: Hoja, clase: Clase): Reconocida {
  const r = reconocer(hoja.filas);
  if (clase !== 'ambas') return r;
  const h = reconocerHistorial(hoja.filas).columnas;
  const unaVez = new Set(['numero', 'caratula', 'enlace']);
  return { ...r, mapa: r.mapa.map((c, k) => (h[k] && !unaVez.has(h[k].es) && (h[k].es !== 'sumar' || c === null) && !['cliente', 'organismo', 'documento', 'telefono', 'email'].includes(c ?? '') ? 'afuera' : c)) };
}

export type HojaHistorial = { nombre: string; r: ReconocidoHistorial };
export type Libro = {
  causas: ({ nombre: string } & Reconocida) | null;
  historial: HojaHistorial[];
};
export type YaTodo = YaCargado & YaEnHistorial;
export type RevisionLibro = { causas: Revision | null; historial: RevisionHistorial | null; paraCargar: ParaCargar };
export type ParaCargar = {
  clientes: ClienteParaCargar[];
  causas: (CausaParaCargar & { expediente: (NonNullable<CausaParaCargar['expediente']> & { id: string }) | null })[];
  movimientos: MovimientoParaCargar[];
  enlaces: { expediente: string; enlace: string }[];
};

/** `idDe`: el id que va a tener el expediente de cada fila de causas, siempre el mismo. */
export function revisarLibro(
  l: Libro,
  o: Pick<Opciones, 'archivo' | 'jurisdiccion' | 'clienteUnico' | 'hoy'>,
  ya: YaTodo,
  r: { causas: Resuelto; historial: ResueltoHistorial },
  idDe: (fila: number) => string,
): RevisionLibro {
  const causas = l.causas ? revisar(l.causas.filas, { ...o, mapa: l.causas.mapa, encabezados: l.causas.encabezados }, ya, r.causas) : null;
  const conId = new Map<number, string>();
  const nuevas: CausaCargada[] = [];
  for (const c of causas?.causas ?? []) {
    if (c.repiteId) conId.set(c.n, c.repiteId);
    const e = c.cargar.expediente;
    if (!e || c.estado === 'afuera' || c.repite) continue;
    conId.set(c.n, idDe(c.n));
    nuevas.push({
      id: idDe(c.n),
      numero: e.numero,
      caratula: e.caratula,
      jurisdiccion: e.jurisdiccion,
      estado: e.estado,
      enlace: null,
      ...(c.estado === 'revisar' ? { espera: `${l.causas!.nombre}, fila ${c.n}` } : {}),
    });
  }
  const deCeldas: Leida[] = l.causas
    ? leerCeldasHistorial(l.causas.nombre, l.causas.filas, l.causas.mapa.flatMap((c, k) => (c === 'historial' ? [k] : [])), (n) => conId.get(n) ?? null)
    : [];
  const leidas = [...l.historial.flatMap((h) => leerHojaHistorial(h.nombre, h.r)), ...deCeldas];
  const enlaces = (causas?.causas ?? []).flatMap((c) => (c.valores.enlace && conId.has(c.n) ? [{ causa: conId.get(c.n)!, url: c.valores.enlace }] : []));
  const historial =
    leidas.length || enlaces.length
      ? revisarHistorial(leidas, { ...ya, causas: [...ya.causas, ...nuevas] }, r.historial, { hoy: o.hoy, enlaces, arriba: Object.fromEntries(l.historial.map((h) => [h.nombre, h.r.salteadas])) })
      : null;

  const { clientes, causas: listas } = causas ? paraCargar(causas) : { clientes: [], causas: [] };
  const filas = (causas?.causas ?? []).filter((c) => c.estado === 'lista').map((c) => c.n);
  const movimientos = (historial?.filas ?? []).flatMap((f) => (f.estado === 'lista' && f.cargar ? [{ ...f.cargar }] : []));
  return {
    causas,
    historial,
    paraCargar: {
      clientes,
      causas: listas.map((c, i) => {
        const id = idDe(filas[i]);
        let { movimiento } = c;
        // El último impulso de la causa suele estar también en el historial: queda uno solo, y es el que impulsa.
        const mismo = movimiento ? movimientos.filter((m) => m.expediente === id && m.fecha === movimiento!.fecha) : [];
        if (movimiento && mismo.length === 1 && /, según la planilla$/.test(movimiento.titulo)) {
          mismo[0].impulsa = movimiento.impulsa;
          movimiento = null;
        }
        return { ...c, movimiento, expediente: c.expediente && { ...c.expediente, id } };
      }),
      movimientos,
      enlaces: historial?.enlaces ?? [],
    },
  };
}

/** Las hojas con las mismas columnas se deciden juntas: una hoja por causa puede ser cien veces lo mismo. */
export function porColumnas(hojas: HojaHistorial[]): HojaHistorial[][] {
  const grupos = new Map<string, HojaHistorial[]>();
  for (const h of hojas) {
    const c = h.r.encabezados.map(claveDeNombre).join('|').replace(/\|+$/, '') || `sin ${h.r.encabezados.length}`;
    grupos.set(c, [...(grupos.get(c) ?? []), h]);
  }
  return [...grupos.values()];
}

/** Las causas de una hoja, para saber qué columna del historial las nombra. Todavía sin revisar. */
export function causasDeLaHoja(c: Reconocida): CausaCargada[] {
  const de = (campo: 'numero' | 'caratula') => c.mapa.indexOf(campo);
  return c.filas.filter((f) => !f.corrida).map((f) => ({ id: `fila ${f.n}`, numero: f.celdas[de('numero')] || null, caratula: f.celdas[de('caratula')] ?? '', jurisdiccion: 'otra', estado: 'activo', enlace: null }));
}

/** Lo que no va a entrar y por qué, para decirlo antes de cargar y después. */
export function afueraDe(r: RevisionLibro): string[] {
  const contar = (n: number, uno: string, varios: string) => (n ? [`${n.toLocaleString('es-AR')} ${n === 1 ? uno : varios}`] : []);
  const c = r.causas?.causas ?? [];
  const h = r.historial?.filas ?? [];
  const sinCausa = h.filter((f) => f.estado === 'revisar' && f.problemas.some((p) => p.causa)).length;
  return [
    ...contar(c.filter((x) => x.estado === 'revisar').length, 'causa para revisar', 'causas para revisar'),
    ...contar(sinCausa, 'movimiento sin causa', 'movimientos sin causa'),
    ...contar(h.filter((f) => f.estado === 'revisar').length - sinCausa, 'movimiento para revisar', 'movimientos para revisar'),
    ...contar(h.filter((f) => f.porTipo).length, 'movimiento de un tipo sin marcar', 'movimientos de tipos sin marcar'),
  ];
}
