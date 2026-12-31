// Las llamadas a la IA para contestar una cautelar: leer qué se contesta, elegir
// las páginas que hacen falta, armar el mapa y redactar. No toca la base.

import Anthropic from 'npm:@anthropic-ai/sdk@1';
import {
  armarMapa,
  CLASES,
  controlarEscrito,
  esLargo,
  ESQUEMA_ESCRITO,
  ESQUEMA_MAPA,
  ESQUEMA_PARTES,
  ESQUEMA_TRASLADO,
  INSTRUCCIONES_ESCRITO,
  INSTRUCCIONES_MAPA,
  INSTRUCCIONES_PARTES,
  INSTRUCCIONES_TRASLADO,
  paginasDe,
  paginasRepetidas,
  pedidoDelEscrito,
  pedidoDelMapa,
  pedidoDelTraslado,
  pedidoDePartes,
  tramosDeLaCautelar,
  ubicarCita,
  type CambiosDeCautelar,
  type ClaseDePapel,
  type EscritoDeCautelar,
  type LecturaDeCautelar,
  type MapaDeCautelar,
  type PapelLeido,
  type SalidaDelMapa,
  type SalidaDelTraslado,
  type SalidaDePartes,
} from '../_shared/cautelar.ts';
import type { FuenteDelRecurso } from '../_shared/recursos.ts';

/** El mismo que lee las cédulas: de esto depende todo lo demás. */
const MODELO_LECTURA = 'claude-opus-5-5';
export const MODELO = 'claude-sonnet-5-6';

/** Supabase apaga cada corrida a los 400 segundos, sin avisar. */
const FIN_DE_LA_CORRIDA = Date.now() + 385_000;
export const tiempoRestante = () => FIN_DE_LA_CORRIDA - Date.now();

/** Lo que el abogado puede leer tal cual. */
export class Aviso extends Error {}

export type CtxIA = { claude: Anthropic; /** Deja escrito lo que gastó cada llamada. Solo el mapa y el escrito descuentan del cupo. */ anotar: (m: Anthropic.Beta.BetaMessage, cantidad: number) => Promise<void>; hastaCuando?: () => AbortSignal };

async function pedir<T>(ctx: CtxIA, cantidad: number, d: { modelo: string; max: number; effort: 'low' | 'medium' | 'high'; system: string; esquema: Record<string, unknown>; pedido: string }): Promise<T> {
  const corriente = ctx.claude.beta.messages.stream(
    {
      model: d.modelo,
      max_tokens: d.max,
      output_config: { effort: d.effort, format: { type: 'json_schema', schema: d.esquema } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: d.system,
      messages: [{ role: 'user', content: d.pedido }],
    },
    { signal: ctx.hastaCuando?.() ?? AbortSignal.timeout(Math.max(1, tiempoRestante() - 10_000)) },
  );
  let r: Anthropic.Beta.BetaMessage | null = null;
  try {
    r = await corriente.finalMessage();
  } finally {
    const m = r ?? corriente.currentMessage;
    if (m) await ctx.anotar(m, r?.stop_reason === 'end_turn' ? cantidad : 0);
  }
  if (r.stop_reason === 'refusal') throw new Aviso('La IA no pudo trabajar con este material.');
  if (r.stop_reason !== 'end_turn') throw new Aviso('La respuesta de la IA salió cortada. Probá de nuevo, y si se repite sacá papeles que no hagan falta.');
  return JSON.parse(r.content.map((b) => (b.type === 'text' ? b.text : '')).join('')) as T;
}

const una = (x: unknown, n: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');

/** Qué se contesta, qué no, y qué páginas de los papeles largos hacen falta. */
export async function leerTraslado(ctx: CtxIA, papeles: PapelLeido[], d: { hoy: string; rol: string | null; avisos: string[] }): Promise<LecturaDeCautelar> {
  const s = await pedir<SalidaDelTraslado>(ctx, 0, { modelo: MODELO_LECTURA, max: 10_000, effort: 'medium', system: INSTRUCCIONES_TRASLADO, esquema: ESQUEMA_TRASLADO, pedido: pedidoDelTraslado(papeles, d.hoy, d.rol) });
  const fichas = papeles.map((p, i) => {
    const x = s.papeles.find((y) => y.n === i + 1);
    return { id: p.id, nombre: p.nombre, clase: (CLASES.includes(x?.clase as ClaseDePapel) ? x!.clase : 'otro') as ClaseDePapel, que_es: una(x?.que_es, 200), paginas: p.paginas.length };
  });
  const orden = papeles[s.traslado.papel - 1];
  const lugar = ubicarCita(s.traslado.cita, orden, s.traslado.pagina || null);
  const avisos = [...d.avisos, ...s.avisos.map((a) => una(a, 400)).filter(Boolean)];
  if (!lugar.controlada && s.traslado.cita) avisos.push('La frase que ordena el traslado no la encontré igual en la providencia: controlala en el original.');
  const lectura: LecturaDeCautelar = {
    papeles: fichas,
    traslado: { que: una(s.traslado.que, 400), ordenado_por: una(s.traslado.ordenado_por, 400), plazo: una(s.traslado.plazo, 120), cita: lugar.controlada ? una(s.traslado.cita, 600) : '', pagina: lugar.pagina, papel: orden?.nombre ?? '' },
    no_se_contesta: s.no_se_contesta.map((x) => ({ que: una(x.que, 300), por_que: una(x.por_que, 400) })).filter((x) => x.que),
    otros_plazos: s.otros_plazos.map((x) => ({ que: una(x.que, 300), a_quien: una(x.a_quien, 120) })).filter((x) => x.que),
    notificacion: /^\d{4}-\d{2}-\d{2}$/.test(s.notificacion) && fichas.some((f) => f.clase === 'cedula') ? s.notificacion : '',
    cautelar: null,
    partes: [],
    avisos,
  };
  const demanda = laDemanda(lectura, papeles);
  if (!demanda) return lectura;

  const otros = papeles.filter((p) => fichas.some((f) => f.id === p.id && (f.clase === 'demanda' || f.clase === 'acto')));
  const largos = papeles.flatMap((papel, i) => (esLargo(fichas[i]) ? [{ n: i + 1, papel, repetidas: paginasRepetidas(papel, otros.filter((o) => o.id !== papel.id)) }] : []));
  const p = await pedir<SalidaDePartes>(ctx, 0, { modelo: MODELO, max: 14_000, effort: 'low', system: INSTRUCCIONES_PARTES, esquema: ESQUEMA_PARTES, pedido: pedidoDePartes(demanda, largos) });
  const { desde, hasta, capitulo } = p.cautelar;
  if (desde >= 1 && hasta >= desde && hasta <= demanda.paginas.length) lectura.cautelar = { papel: demanda.id, desde, hasta, capitulo: una(capitulo, 200) };
  else avisos.push('No encontré el pedido de la medida cautelar en la demanda. Fijate si falta alguna hoja.');
  lectura.partes = p.partes
    .flatMap((x) => {
      const largo = largos.find((l) => l.n === x.papel);
      if (!largo || x.desde < 1 || x.hasta < x.desde) return [];
      const total = largo.papel.paginas.length;
      return x.desde > total ? [] : [{ papel: largo.papel.id, desde: x.desde, hasta: Math.min(x.hasta, total), titulo: una(x.titulo, 200), por_que: una(x.por_que, 300), sirve: x.sirve === true }];
    })
    .map((x, i) => ({ id: `H${i + 1}`, ...x }));
  return lectura;
}

export const laDemanda = (l: LecturaDeCautelar, papeles: PapelLeido[]) => papeles.find((p) => p.id === l.papeles.find((x) => x.clase === 'demanda')?.id) ?? null;
const elActo = (l: LecturaDeCautelar, papeles: PapelLeido[]) => papeles.filter((p) => l.papeles.some((x) => x.id === p.id && x.clase === 'acto'));

/** El texto con el que se eligen las normas: lo que se pide y lo que dice el acto. */
export function textoParaLasNormas(l: LecturaDeCautelar, papeles: PapelLeido[]): { cautelar: string; todo: string } {
  const demanda = laDemanda(l, papeles);
  const cautelar = demanda && l.cautelar ? demanda.paginas.slice(l.cautelar.desde - 1, l.cautelar.hasta).join('\n') : '';
  return { cautelar, todo: [...(demanda ? demanda.paginas : []), ...elActo(l, papeles).flatMap((p) => p.paginas)].join('\n') };
}

/** Qué sostiene la actora, qué se le contesta y con qué. */
export async function hacerMapa(ctx: CtxIA, d: { lectura: LecturaDeCautelar; papeles: PapelLeido[]; fuentes: FuenteDelRecurso[]; partes: string[] | null; notificado: string; firma: string; hoy: string; lugar: string }): Promise<MapaDeCautelar> {
  const demanda = laDemanda(d.lectura, d.papeles);
  if (!demanda || !d.lectura.cautelar) throw new Aviso('No encontré el pedido de la cautelar en la demanda. Subila completa y volvé a leer los papeles.');
  const tramos = tramosDeLaCautelar(demanda, d.lectura.cautelar.desde, d.lectura.cautelar.hasta);
  const { pedido, avisos } = pedidoDelMapa({ ...d, demanda, tramos });
  const s = await pedir<SalidaDelMapa>(ctx, 1, { modelo: MODELO, max: 40_000, effort: 'medium', system: INSTRUCCIONES_MAPA, esquema: ESQUEMA_MAPA, pedido });
  const mapa = armarMapa(s, d.papeles, demanda, tramos, d.fuentes, avisos);
  if (!mapa.puntos.length) throw new Aviso('La IA no pudo armar el análisis con estos papeles. Fijate si falta la demanda o el acto.');
  return mapa;
}

/** El acto entero, para que quien redacta pueda citarlo; si es muy largo, hasta donde entra. */
const LARGO_DEL_ACTO = 60_000;

export async function redactar(ctx: CtxIA, d: { lectura: LecturaDeCautelar; mapa: MapaDeCautelar; cambios: CambiosDeCautelar | null; papeles: PapelLeido[]; fuentes: FuenteDelRecurso[]; notificado: string; lugar: string }): Promise<EscritoDeCautelar> {
  const acto = elActo(d.lectura, d.papeles).map((p) => paginasDe(p)).join('\n\n').slice(0, LARGO_DEL_ACTO);
  const s = await pedir<EscritoDeCautelar>(ctx, 1, { modelo: MODELO, max: 32_000, effort: 'medium', system: INSTRUCCIONES_ESCRITO, esquema: ESQUEMA_ESCRITO, pedido: pedidoDelEscrito({ ...d, acto }) });
  return controlarEscrito(s, d);
}
