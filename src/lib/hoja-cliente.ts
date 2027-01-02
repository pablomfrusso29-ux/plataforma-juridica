// La hoja «Qué decirle a tu cliente»: lo que se ve de lo que armó el servidor, lo
// que cambia el abogado y el texto que recibe el cliente. Lo que la IA propone se
// controla en _shared/hoja-cliente.ts.
import { huellaDelAnalisis, type CaminoDeLaHoja, type HojaCliente, type Requisito } from '../../supabase/functions/_shared/hoja-cliente';
import { fechasLimite, type FechaLimite } from './que-hacer';
import type { Problema } from './tipos';

export type { CaminoDeLaHoja, HojaCliente, Requisito };
export type { Marca, NormaDeLaHoja } from '../../supabase/functions/_shared/hoja-cliente';

export type SeccionDelCliente = 'puede' | 'traer' | 'nofalta' | 'cuenta';
/** Lo que toca el abogado: queda aparte de la propuesta. */
export type CambiosDeLaHoja = {
  /** El camino que está mirando. */
  camino?: number;
  /** Lo que ya tiene y no es uno de los papeles del caso, por su título. */
  hechos?: string[];
  /** Cuánto cree él que puede tardar: la app no lo sabe. */
  tarda?: string;
  /** Los textos corregidos, por camino y sección. */
  textos?: Record<string, string>;
  /** Las secciones que no van. */
  sin?: SeccionDelCliente[];
};
/** Tabla problema_hojas. */
export type HojaProblema = {
  problema_id: string;
  estado: 'generando' | 'listo' | 'error';
  error: string | null;
  iniciado_at: string;
  hecho_at: string | null;
  huella: string | null;
  hoja: HojaCliente | null;
  cambios: CambiosDeLaHoja;
};

/** Pasado esto, el armado se cortó y se puede pedir de nuevo (igual que en el servidor). */
export const MINUTOS_HOJA = 4;
export const hojaEnCurso = (h: Pick<HojaProblema, 'estado' | 'iniciado_at'>, ahora: number) => h.estado === 'generando' && ahora - Date.parse(h.iniciado_at) < MINUTOS_HOJA * 60_000;

/** El análisis cambió después de armarla. */
export const hojaVieja = (h: Pick<HojaProblema, 'huella' | 'hoja'>, p: Parameters<typeof huellaDelAnalisis>[0]) => !!h.hoja && h.huella !== huellaDelAnalisis(p);

/** Si hay que pedirla sola: falta, o quedó vieja y el abogado no le corrigió nada. */
export function hayQuePedirla(h: HojaProblema | null, p: Parameters<typeof huellaDelAnalisis>[0], ahora: number): boolean {
  if (!h) return true;
  if (h.estado === 'error' || hojaEnCurso(h, ahora)) return false;
  return !h.hoja || h.estado === 'generando' || (hojaVieja(h, p) && !Object.keys(h.cambios.textos ?? {}).length);
}

/** El camino que se muestra: el que eligió; si no, el del escrito que se está por redactar; si no, el que conviene. */
export function caminoElegido(hoja: HojaCliente, cambios: CambiosDeLaHoja, actual: { escrito: string; paso: string } | null): number {
  if (cambios.camino !== undefined && hoja.caminos[cambios.camino]) return cambios.camino;
  const i = actual ? hoja.caminos.findIndex((c) => c.accion?.escrito === actual.escrito && [c.accion.opcion, c.accion.paso].includes(actual.paso)) : -1;
  return Math.max(0, i);
}

/** El escrito del camino que eligió en la hoja, para retomarlo al volver a entrar. */
export function escritoDelCamino(h: HojaProblema | null | undefined): { escrito: string; paso: string } | null {
  const a = h?.cambios.camino === undefined ? null : h.hoja?.caminos[h.cambios.camino]?.accion;
  return a?.escrito ? { escrito: a.escrito, paso: a.opcion ?? a.paso } : null;
}

/** Los papeles del caso se tildan en una sola lista; lo demás, en la hoja. */
export const yaEsta = (r: Requisito, p: Pick<Problema, 'documentos_recibidos'>, cambios: CambiosDeLaHoja) =>
  r.papel ? (p.documentos_recibidos ?? []).includes(r.papel) : (cambios.hechos ?? []).includes(r.titulo);

export const conHecho = (cambios: CambiosDeLaHoja, titulo: string, esta: boolean): CambiosDeLaHoja => ({
  ...cambios,
  hechos: [...(cambios.hechos ?? []).filter((x) => x !== titulo), ...(esta ? [titulo] : [])],
});

/** Lo que falta, primero. */
export const requisitosDe = (hoja: HojaCliente, lugares: number[], tiene: (r: Requisito) => boolean) =>
  lugares.flatMap((i) => hoja.requisitos[i] ?? []).sort((a, b) => Number(tiene(a)) - Number(tiene(b)));

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** «4 de diciembre de 2028»: con el año, porque un plazo de fondo puede vencer mucho después. */
export const diaEntero = (iso: string) => `${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;

const lista = (xs: string[]) => xs.map((x) => `• ${x}`).join('\n');
const oracion = (t: string) => (/[.!?…]$/.test(t) ? t : `${t}.`);

/** Lo que se le dice del plazo: la fecha la calculó la app, no la IA. Solo lo que todavía no venció. */
export function plazoParaElCliente(fechas: FechaLimite[]): string {
  const f = fechas.find((x) => !x.vencida);
  if (!f) return '';
  return `${f.porConfirmar ? 'Por las dudas, tomamos como fecha límite el' : 'Hay un plazo que vence el'} ${diaEntero(f.fecha)}. No conviene llegar justo.`;
}

export const NOMBRE_SECCION: Record<SeccionDelCliente, string> = {
  puede: 'Lo que podemos hacer',
  traer: 'Lo que necesito de vos',
  nofalta: 'Lo que no hace falta',
  cuenta: 'Tené en cuenta',
};
export type SeccionArmada = { id: SeccionDelCliente; titulo: string; /** Lo que propone la app. */ base: string; texto: string; cambiada: boolean; va: boolean };

/** Las secciones de la hoja del cliente para ese camino. Las vacías no aparecen. */
export function seccionesDelCliente(p: Pick<Problema, 'documentos_recibidos' | 'plazo_sugerido'>, hoja: HojaCliente, cambios: CambiosDeLaHoja, camino: number, hoy: string): SeccionArmada[] {
  const c = hoja.caminos[camino];
  const pedir = (lugares: number[]) => lista(requisitosDe(hoja, lugares, () => false).filter((r) => r.al_cliente && !yaEsta(r, p, cambios)).map((r) => oracion(r.al_cliente)));
  const [sinEsto, siLoTiene] = [pedir(c.imprescindible), pedir(c.ayuda)];
  const base: Record<SeccionDelCliente, string> = {
    puede: c.al_cliente,
    traer: [sinEsto && `Sin esto no podemos avanzar:\n${sinEsto}`, siLoTiene && `Si lo tenés, ayuda:\n${siLoTiene}`].filter(Boolean).join('\n\n'),
    nofalta: lista(c.no_hace_falta.filter((x) => x.al_cliente).map((x) => oracion(x.al_cliente))),
    cuenta: [plazoParaElCliente(fechasLimite(p, hoy)), ...c.avisos.map((x) => x.al_cliente), cambios.tarda?.trim() && oracion(`Cuánto puede tardar: ${cambios.tarda.trim()}`)].filter(Boolean).join('\n\n'),
  };
  return (Object.keys(NOMBRE_SECCION) as SeccionDelCliente[]).flatMap((id) => {
    const propio = cambios.textos?.[claveDeTexto(camino, id)];
    return base[id] || propio !== undefined ? [{ id, titulo: NOMBRE_SECCION[id], base: base[id], texto: propio ?? base[id], cambiada: propio !== undefined, va: !(cambios.sin ?? []).includes(id) }] : [];
  });
}

export const claveDeTexto = (camino: number, seccion: SeccionDelCliente) => `${camino}-${seccion}`;

/** Con un texto corregido; null vuelve al de la app. */
export function conTexto(cambios: CambiosDeLaHoja, camino: number, seccion: SeccionDelCliente, texto: string | null): CambiosDeLaHoja {
  const textos = { ...cambios.textos };
  if (texto === null) delete textos[claveDeTexto(camino, seccion)];
  else textos[claveDeTexto(camino, seccion)] = texto;
  return { ...cambios, textos };
}

export const SALUDO = 'Hola. Te resumo lo que hablamos.';
export const CIERRE = 'Cualquier duda, escribime.';
const lasQueVan = (secciones: SeccionArmada[]) => secciones.filter((s) => s.va && s.texto.trim());

/** Como sale por WhatsApp: los títulos en negrita. */
export const mensajeDeLaHoja = (secciones: SeccionArmada[]) =>
  [SALUDO, ...lasQueVan(secciones).map((s) => `*${s.titulo}*\n${s.texto.trim()}`), CIERRE].join('\n\n');

export const partesDelPapel = (secciones: SeccionArmada[]) => lasQueVan(secciones).map((s) => ({ titulo: s.titulo, texto: s.texto.trim() }));

const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Para imprimir o guardar en PDF. */
export function hojaParaImprimir(secciones: SeccionArmada[]): string {
  const parrafos = (t: string) => t.split(/\n{2,}/).map((x) => `<p>${escapar(x).replace(/\n/g, '<br>')}</p>`).join('');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Resumen para el cliente</title><style>@page{size:A4;margin:2.5cm}body{font-family:Georgia,serif;font-size:13pt;line-height:1.5;color:#111}h2{font-size:14pt;margin:1.2em 0 .3em;break-after:avoid}p{margin:0 0 .7em}</style></head><body><p>${SALUDO}</p>${partesDelPapel(secciones).map((s) => `<h2>${escapar(s.titulo)}</h2>${parrafos(s.texto)}`).join('')}<p>Cualquier duda, preguntame.</p></body></html>`;
}
