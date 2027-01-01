// De qué tipo de demanda es un caso, por lo que dice su materia, su título y lo
// que pide. La app lo usa para avisar los tipos sin revisar, y el servidor, para
// elegir la guía y las normas de base: «civil» sola no dice si es un choque o una
// sucesión.
export type TipoDeDemanda = 'despido' | 'danos' | 'cobro' | 'divorcio' | 'alimentos' | 'compensacion' | 'sucesion' | 'amparo';

const SENALES: [TipoDeDemanda, RegExp][] = [
  ['despido', /\bdespid|\bdespedid/],
  ['danos', /\bdanos\b|\baccidente|\bchoque\b|\bsiniestro\b/],
  ['cobro', /\bcobr(o|ar)\b|\bimpag|\bfacturas?\b/],
  ['divorcio', /\bdivorci/],
  ['alimentos', /\baliment/],
  ['compensacion', /\bcompensacion economica/],
  ['sucesion', /\bsucesi|\bsucesori|\bherenci|\bhereder/],
  // Casi nadie lo llama amparo en la entrevista: lo que se cuenta es que la obra social no cubre.
  ['amparo', /\bamparo\b|\b(obra social|prepaga)\b|\bcobertura (de salud|medica)\b/],
];

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export type DelCaso = { titulo?: string | null; pretension?: string | null; materia?: string | null };

/** Todos los tipos que nombra el caso. */
export function tiposDeDemanda(p: DelCaso): TipoDeDemanda[] {
  const t = llano([p.materia, p.titulo, p.pretension].filter(Boolean).join('\n'));
  const tipos = SENALES.filter(([, senal]) => senal.test(t)).map(([tipo]) => tipo);
  // Lo que se debe por un despido no es un cobro de pesos, y los aportes a la obra social no son un amparo.
  if (tipos.includes('despido')) return tipos.filter((x) => x !== 'cobro' && x !== 'amparo');
  // El accidente de trabajo y los sueldos impagos tienen su propio régimen.
  if (/\blaboral|\btrabajo\b/.test(llano(p.materia ?? ''))) return tipos.filter((x) => !['cobro', 'amparo', 'danos'].includes(x));
  return tipos;
}

type GuiaDeMateria = { materia: string; alias: string[] };

/** Las guías de la materia del caso y las de su tipo de demanda, que llevan el nombre del tipo. */
export function guiasDelTipo<G extends GuiaDeMateria>(guias: G[], p: DelCaso): G[] {
  const m = llano(p.materia ?? '');
  const tipos: string[] = tiposDeDemanda(p);
  return guias.filter((g) => tipos.includes(g.materia) || (!!m && g.alias.some((a) => m.includes(a))));
}
