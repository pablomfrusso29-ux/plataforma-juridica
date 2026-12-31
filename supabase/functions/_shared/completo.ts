// Si un escrito llegó al final. La IA puede cortar antes por el tope de largo o
// cerrar mal al retomarlo: esto lo controla sobre el texto, en el servidor antes
// de darlo por listo y en la app cada vez que se lo mira.

/** Los que van a un juez o a la Administración y terminan pidiendo algo. */
const CON_PETITORIO = [
  'reclamo-administrativo',
  'descargo',
  'recurso-reconsideracion',
  'recurso-jerarquico',
  'apelacion-sancion',
  'recurso-revision',
  'impugnacion',
  'pedido-suspension',
  'demanda',
  'contestacion-demanda',
  'demanda-lesividad',
];
/** De esos, los que además no se pueden presentar sin ofrecer la prueba. */
const CON_PRUEBA = ['demanda', 'contestacion-demanda', 'demanda-lesividad'];

const llano = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const NUMERADO = /^([ivxlc]+|\d+)\s*[.)°-]\s*/;

/** Los títulos de capítulo, sin su número: renglones cortos, numerados o en mayúsculas, que no son una oración. */
const capitulos = (texto: string) =>
  texto
    .split('\n')
    .map((x) => x.replace(/[*#_]/g, '').trim())
    .filter((x) => x.length > 0 && x.length <= 90 && (x === x.toLocaleUpperCase('es') || (NUMERADO.test(llano(x)) && !x.endsWith('.'))))
    .map((x) => llano(x).replace(NUMERADO, ''));

const esPrueba = (tipo: string) => {
  const ajena = tipo === 'contestacion-demanda' ? /\b(actora?|demandante|contrari[ao]|contraparte)\b/ : /\b(demandad[ao]|contrari[ao]|contraparte)\b/;
  // El encabezado que resume el escrito («CONTESTA DEMANDA. OFRECE PRUEBA») no es el capítulo.
  return (x: string) => /^(la |su |ofrec\w+ |de la )?(prueba|medios (de prueba|probatorios))/.test(x) && !ajena.test(x);
};

/** Un renglón que termina a mitad de frase: una coma, un signo de más o una palabra que pide otra. */
const A_MITAD = /([,;(¿?«-]|(^|\s)(de|del|la|el|los|las|que|y|o|en|por|para|con|a|al))$/i;

/** Si llegó a la última parte. Es lo que decide si hay que seguir escribiendo. */
export function llegoAlFinal(texto: string, tipo: string): boolean {
  const t = texto.trim();
  if (!t || A_MITAD.test(t)) return false;
  return !CON_PETITORIO.includes(tipo) || capitulos(t).some((x) => /\b(petitorio|petitum|peticion(es)?)\b/.test(x)) || /sera justicia|proveer de conformidad/.test(llano(t.slice(-600)));
}

/** Las partes que le faltan, en palabras para el abogado. Vacío si está entero. */
export function partesQueFaltan(texto: string, tipo: string): string[] {
  if (!texto.trim()) return ['todo el texto'];
  const final = llegoAlFinal(texto, tipo);
  return [
    ...(CON_PRUEBA.includes(tipo) && !capitulos(texto).some(esPrueba(tipo)) ? ['la prueba que se ofrece'] : []),
    ...(final ? [] : [CON_PETITORIO.includes(tipo) ? 'el petitorio con el cierre' : 'el final: el texto termina a mitad de una frase']),
  ];
}

const INICIO = 'El escrito quedó incompleto';
export const esAvisoDeIncompleto = (x: string) => x.startsWith(INICIO);

const enLista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0]);

export function avisoDeIncompleto(faltan: string[]): string | null {
  return faltan.length ? `${INICIO}: falta ${enLista(faltan)}. No lo presentes así: volvé a redactarlo o completalo a mano.` : null;
}

/** Lo bien escrito, para retomar desde ahí: saca el último párrafo si no cierra. */
export function hastaDondeSirve(texto: string): string {
  const parrafos = texto.trim().split(/\n{2,}/);
  while (parrafos.length > 1 && !/[.»)\]”"]$/.test(parrafos[parrafos.length - 1].trim())) parrafos.pop();
  return parrafos.join('\n\n');
}
