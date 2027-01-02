// Al pedir un dato que falta, lo que se dijo de eso en la entrevista. Sin IA: se
// buscan las oraciones que lo nombran, y decide el abogado.

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** No se dicen en una entrevista, o no se reconocen con una búsqueda. */
const DE_IDENTIDAD = /\b(dni|cuit|cuil|matricula|domicilio (constituido|electronico|real)|nombre (del cliente|del letrado))\b/;

/** De qué es el dato, y cómo se lo suele decir. El lugar se busca con las mayúsculas puestas. */
const TEMAS: [RegExp, RegExp][] = [
  [/\b(localidad|ciudad|distrito|ultimo domicilio)\b/, /(?<![.?!] )\b[Ee]n (?!Enero|Febrero|Marzo|Abril|Mayo|Junio|Julio|Agosto|Septiembre|Octubre|Noviembre|Diciembre)[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+/],
  [/\b(ocupacion|empleador|trabaja(ba)?|tareas|oficio)\b/, /\b([Tt]rabaj[oaá]|[Ss]oy [a-zñ]{5,})/],
  [/\btestigos?\b/, /\b([Tt]estig|vio\b|compañer|vecin|estaba presente)/],
  [/\b(mediacion)\b/, /\b[Mm]ediaci/],
  [/\b(reclamos?|intimacion|telegrama)\b/, /\b([Rr]eclam|[Tt]elegrama|[Cc]arta documento|[Mm]ostrador)/],
];

const VACIAS = new Set('segun nombre apellido domicilio fecha numero monto cliente demandado demandada actora actor exacta constancia existe existen tiene tienen cuando cuanto quien desde hasta sobre datos documento documentos conservan posterior primer segundo tercer persona propio'.split(' '));

/** Las oraciones, sin la hora ni quién habla. Cada respuesta lleva la pregunta que la antecede. */
function oraciones(material: string): string[] {
  const sueltas = material
    .replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]\s*/g, '')
    .replace(/Hablante \d+:\s*/g, '')
    .split(/\n+|(?<=[.?!])\s+/)
    .map((x) => x.trim())
    .filter((x) => x.length > 2);
  return sueltas.flatMap((x, i) => (x.endsWith('?') ? [] : [sueltas[i - 1]?.endsWith('?') ? `${sueltas[i - 1]} ${x}` : x]));
}

const corta = (t: string) => (t.length > 220 ? `${t.slice(0, 220).replace(/\s\S*$/, '')}…` : t);

/** Hasta dos oraciones que hablan de lo que pide la marca; vacío si no se dijo nada. */
export function loQueSeDijo(pendiente: string, material: string): string[] {
  const pide = llano(pendiente);
  if (!material.trim() || DE_IDENTIDAD.test(pide)) return [];
  const todas = oraciones(material);
  const tema = TEMAS.find(([dato]) => dato.test(pide));
  if (tema) return [...new Set(todas.filter((o) => tema[1].test(o)).map(corta))].slice(0, 2);
  const raices = [...new Set((pide.match(/[a-zñ]{5,}/g) ?? []).filter((x) => !VACIAS.has(x)).map((x) => x.slice(0, 7)))];
  const nota = (o: string) => raices.filter((r) => llano(o).includes(r)).length;
  // Una sola palabra en común, si el dato trae varias, suele ser casualidad.
  const minimo = raices.length > 2 ? 2 : 1;
  return [...new Set(todas.map((o) => ({ o, n: nota(o) })).filter((x) => raices.length && x.n >= minimo).sort((a, b) => b.n - a.n).map((x) => corta(x.o)))].slice(0, 2);
}
