// Lo que el abogado resuelve antes del escrito: los datos que se contradicen,
// los que nadie confirmó y los que perjudican al cliente. Lo usan la app, para
// preguntarlo, y el servidor, para que el escrito siga lo que se decidió.

import { PREGUNTA_ESTIMADO } from './estimado.ts';
import { leerPapeles, lugarDe, type Papeles } from './papeles.ts';
import { claseDe, opcionesDe, type ClaseGuardada, type OpcionDeRespuesta } from './preguntas.ts';

/** Las filas donde se guardan los datos de la liquidación y del estimado: no son preguntas. */
const SIN_PREGUNTA = ['Datos para la liquidación', PREGUNTA_ESTIMADO];

export type RespuestaParaRevisar = { pregunta: string | null; respuesta: string; origen: string | null; sin_dato: boolean; duda: string | null };

export type MotivoDeRevision = 'contradiccion' | 'sin_confirmar' | 'duda' | 'perjudica';

export type PuntoDeRevision = {
  /** Con qué nombre se guarda entre las decisiones del problema. */
  clave: string;
  titulo: string;
  motivo: MotivoDeRevision;
  versiones: { de: string; dice: string }[];
  opciones: string[];
  /** Lo que eligió el abogado: el texto, o COMPLETAR. Null si falta decidir o si los datos cambiaron después. */
  elegida: string | null;
};

/** El abogado prefirió dejarlo marcado en el escrito. */
export const COMPLETAR = 'completar';

const una = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim();
const claveDe = (titulo: string) => `Revisión: ${una(titulo).toLocaleLowerCase('es')}`;

const DE_QUIEN: Record<string, string> = { cliente: 'Lo que dijo el cliente', documento: 'Lo que cargaste de un documento', organismo: 'Lo que informó el organismo', otra_persona: 'Lo que contó otra persona' };

/** «Sí, de palabra. El lunes» → la opción y el detalle. Sin opción, todo es detalle. */
export function partirRespuesta(respuesta: string, opciones: OpcionDeRespuesta[] | undefined): { opcion: OpcionDeRespuesta | null; detalle: string } {
  const t = respuesta.trimStart();
  const opcion = (opciones ?? []).filter((o) => t === o.texto || t.startsWith(`${o.texto}. `)).sort((a, b) => b.texto.length - a.texto.length)[0] ?? null;
  return { opcion, detalle: opcion ? t.slice(opcion.texto.length + 2) : t };
}

export const unirRespuesta = (opcion: string | null, detalle: string) => [opcion, detalle.trimStart()].filter(Boolean).join('. ');

/** Lo que se anota cuando la respuesta habla de otra cosa. Queda hasta que se la cambia o el abogado la da por buena. */
export const NO_CONTESTA = 'Parece no contestar lo que se preguntó.';

/** De qué versiones se decidió: si después cambian, hay que decidir de nuevo. */
const huella = (versiones: PuntoDeRevision['versiones']) => versiones.map((v) => v.dice).join(' | ');

function elegidaDe(decisiones: Record<string, string> | null | undefined, clave: string, versiones: PuntoDeRevision['versiones']): string | null {
  try {
    const g = JSON.parse(decisiones?.[clave] ?? 'null') as { valor?: unknown; sobre?: unknown } | null;
    return typeof g?.valor === 'string' && g.valor && g.sobre === huella(versiones) ? g.valor : null;
  } catch {
    return null;
  }
}

export function puntosDeRevision(d: {
  papeles: unknown;
  clases: ClaseGuardada[] | null | undefined;
  respuestas: RespuestaParaRevisar[];
  decisiones: Record<string, string> | null | undefined;
}): PuntoDeRevision[] {
  const papeles: Papeles = leerPapeles(d.papeles);
  const puntos: Omit<PuntoDeRevision, 'elegida'>[] = [];
  for (const c of papeles.contradicciones) {
    const datos = c.datos.flatMap((id) => papeles.datos.find((x) => x.id === id) ?? []);
    if (datos.length < 2) continue;
    puntos.push({
      clave: claveDe(c.tema),
      titulo: c.tema,
      motivo: 'contradiccion',
      versiones: datos.map((x) => ({ de: lugarDe(x), dice: x.valor })),
      opciones: [...new Set(datos.map((x) => x.valor))],
    });
  }
  for (const r of d.respuestas) {
    if (!r.pregunta || SIN_PREGUNTA.includes(r.pregunta)) continue;
    const clase = claseDe(d.clases ?? [], r.pregunta);
    const posibles = opcionesDe(d.clases ?? [], r.pregunta);
    const { opcion } = partirRespuesta(r.respuesta, posibles);
    // «No se sabe» en una pregunta de detalle no frena, salvo que alguna respuesta posible perjudique: hay que definir qué se dice.
    const motivo: MotivoDeRevision | null = r.sin_dato ? (clase?.clave || posibles.some((o) => o.perjudica) ? 'sin_confirmar' : null) : una(r.duda) ? 'duda' : opcion?.perjudica ? 'perjudica' : null;
    if (!motivo || (!r.sin_dato && !una(r.respuesta))) continue;
    // Si ya está dicho con qué no coincide, el porqué de la pregunta lo repetiría.
    const contexto = una(r.duda) ? '' : una(clase?.porque);
    puntos.push({
      clave: claveDe(r.pregunta),
      titulo: r.pregunta,
      motivo,
      versiones: [
        ...(contexto ? [{ de: 'Por qué se preguntó', dice: contexto }] : []),
        { de: DE_QUIEN[r.origen ?? ''] ?? 'La respuesta', dice: r.sin_dato ? 'No se sabe' : una(r.respuesta) },
        ...(una(r.duda) ? [{ de: 'Lo que hay que mirar', dice: una(r.duda) }] : []),
      ],
      // Lo que perjudica se reconoce o se deja marcado: no se ofrece decir lo contrario de lo que contó el cliente.
      opciones: [...new Set([...(r.sin_dato ? [] : [una(r.respuesta)]), ...(motivo === 'perjudica' ? [] : posibles.map((o) => o.texto).filter((t) => t !== opcion?.texto))])],
    });
  }
  return puntos.map((p) => ({ ...p, elegida: elegidaDe(d.decisiones, p.clave, p.versiones) }));
}

/** Las decisiones del problema con este punto resuelto, o de nuevo sin decidir si el valor es null. */
export function conRevision(decisiones: Record<string, string> | null | undefined, punto: PuntoDeRevision, valor: string | null): Record<string, string> {
  const { [punto.clave]: _, ...resto } = decisiones ?? {};
  return valor?.trim() ? { ...resto, [punto.clave]: JSON.stringify({ valor: valor.trim(), sobre: huella(punto.versiones) }) } : resto;
}

/** Para la IA: qué dar por cierto y qué no se afirma ni se niega. */
export function bloqueDeRevision(puntos: PuntoDeRevision[]): string {
  if (puntos.length === 0) return '';
  const lineas = puntos.map((p) => {
    const versiones = p.versiones.map((v) => `${v.de}: «${v.dice}»`).join('; ');
    return p.elegida && p.elegida !== COMPLETAR ? `- ${p.titulo} EL ABOGADO DECIDIÓ: «${p.elegida}». (Había: ${versiones})` : `- ${p.titulo} SIN DECIDIR. ${versiones}`;
  });
  return `<revision_del_abogado>\n${lineas.join('\n')}\nLo que el abogado decidió vale más que el relato, las respuestas, las cartas y cualquier otro papel: seguilo y no sostengas otra versión. Lo que está SIN DECIDIR no se da por cierto ni por falso: no lo reconozcas, no lo niegues y no apoyes en eso ningún argumento. Si es un escrito, en su lugar va una marca [completar: …] que diga qué falta definir.\n</revision_del_abogado>`;
}

/** Lo que se le avisa al abogado junto con el escrito. */
export function avisosDeRevision(puntos: PuntoDeRevision[]): string[] {
  return puntos.filter((p) => !p.elegida || p.elegida === COMPLETAR).map((p) => `Falta definir: ${p.titulo} El escrito no debería afirmarlo ni negarlo. Buscá la marca y completala antes de presentar.`);
}

type Lectura = PromiseLike<{ data: unknown; error: { message: string } | null }>;
type Base = { from: (tabla: string) => { select: (columnas: string) => { eq: (columna: string, valor: string) => { maybeSingle: () => Lectura } } } };

/** Los puntos del problema, leídos en el servidor. Sin la migración no hay datos de los papeles y siguen los de las respuestas. */
export async function revisionDelProblema(admin: unknown, problemaId: string, respuestas: RespuestaParaRevisar[]): Promise<PuntoDeRevision[]> {
  const base = admin as Base;
  const { data, error } = await base.from('problemas').select('consulta_id, decisiones, clases_preguntas').eq('id', problemaId).maybeSingle();
  if (error) throw error;
  const p = data as { consulta_id: string; decisiones: Record<string, string> | null; clases_preguntas: ClaseGuardada[] | null } | null;
  if (!p) return [];
  const r = await base.from('consultas').select('datos_papeles').eq('id', p.consulta_id).maybeSingle();
  if (r.error) console.error('datos_papeles', r.error.message);
  return puntosDeRevision({ papeles: (r.data as { datos_papeles?: unknown } | null)?.datos_papeles, clases: p.clases_preguntas, respuestas, decisiones: p.decisiones });
}
