// Lo que la estrategia recomienda pedir tiene que llegar al escrito: quien
// redacta lee el detalle de cada paso, no solo el título del que lo motiva.

type Paso = {
  paso?: string;
  detalle?: string | null;
  escrito?: string | null;
  opciones?: unknown[];
  solo_con?: string | null;
  /** A qué reclamos sirve. Falta con un solo reclamo y en los análisis viejos. */
  reclamos?: string[] | null;
};

const una = (t: unknown) => (typeof t === 'string' ? t.replace(/\s+/g, ' ').trim() : '');
const llano = (t: string) => una(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const RENGLON = /^Reclamos de este escrito: (.+?)(?:\. No pidas acá.*|\.)?$/m;

/** Los reclamos que eligió el abogado para este escrito; null si van todos o no se eligió. */
export function reclamosDelEscrito(indicaciones: string | null | undefined): string[] | null {
  const lista = (RENGLON.exec(indicaciones ?? '')?.[1] ?? '').split(';').map(una).filter(Boolean);
  return lista.length ? lista : null;
}

/** Los que van en otro escrito, según las mismas indicaciones. */
export function reclamosAparte(indicaciones: string | null | undefined): string[] {
  const lista = /^Reclamos de este escrito: .+?\. No pidas acá, porque va por separado: (.+?)(?:\. |\.?$)/m.exec(indicaciones ?? '')?.[1] ?? '';
  return lista.split(';').map(una).filter(Boolean);
}

/** Los pasos que dicen algo sobre este escrito. Los que tienen opciones van con las decisiones. */
function pasosDelEscrito(estrategia: unknown, decisiones: Record<string, string> | null | undefined, tipo: string, reclamos: string[] | null): Paso[] {
  const van = new Set(reclamos?.map(llano));
  const elegidas = Object.values(decisiones ?? {});
  return ((Array.isArray(estrategia) ? estrategia : []) as Paso[]).filter(
    (x) =>
      una(x?.paso) &&
      una(x.detalle) &&
      !x.opciones?.length &&
      (!x.escrito || x.escrito === tipo) &&
      (!x.solo_con || elegidas.includes(x.solo_con)) &&
      (!reclamos || !x.reclamos?.length || x.reclamos.some((r) => van.has(llano(r)))),
  );
}

export function bloqueDeEstrategia(
  estrategia: unknown,
  decisiones: Record<string, string> | null | undefined,
  tipo: string,
  estructura: string,
  reclamos: string[] | null,
): string {
  // Una contestación se defiende con sus defensas; lo que no lleva petitorio no pide medidas.
  if (tipo === 'contestacion-demanda' || !/petitorio/i.test(estructura)) return '';
  const pasos = pasosDelEscrito(estrategia, decisiones, tipo, reclamos);
  if (!pasos.length) return '';
  return `<estrategia>\n${pasos.map((x) => `- ${una(x.paso)}: ${una(x.detalle)}`).join('\n')}
Son las notas del estudio sobre qué conviene hacer: no las nombres ni las copies, y no cuentes en el escrito lo que advierten en contra del cliente.
Cada cosa que recomiendan pedirle a quien decide, también las medidas urgentes, provisorias o cautelares y las accesorias (inscripciones, prohibiciones, oficios), va en tres lugares: el objeto, el punto que la funda y el petitorio, cada una en su propio inciso. Antes de terminar, repasá los pasos uno por uno y fijate que no falte ninguna.
No pidas las que no corresponden a este escrito: los trámites previos o de otra vía, las de un reclamo que va por separado y las que el abogado no eligió. Si una recomendada queda afuera por otro motivo, por ejemplo porque ninguna fuente de la lista la sostiene, decilo en faltantes con «Confirmá: ». Las indicaciones, la revisión y las decisiones del abogado mandan sobre estas notas.
</estrategia>`;
}
