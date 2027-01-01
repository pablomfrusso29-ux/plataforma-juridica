// El texto de un Word (.docx), sin IA: un párrafo por cada párrafo, con la
// numeración automática escrita («1.», «a)», «PRIMERO»), que en el archivo no
// está como texto. Lo que queda afuera se avisa. Lo usa el servidor.

/** El tipo con el que se guarda un .docx. Se repite en el bucket «documentos». */
export const MIME_WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Por qué no se pudo leer, para mostrarle al abogado. */
export class WordIlegible extends Error {}

/** unzipSync de fflate. Va como parámetro porque el servidor y las pruebas lo importan distinto. */
type Descomprimir = (datos: Uint8Array, opciones: { filter: (f: { name: string; originalSize: number }) => boolean }) => Record<string, Uint8Array>;

/** Un archivo chico puede descomprimirse en uno enorme: se corta antes. */
const MAX_DESCOMPRIMIDO = 40 * 1024 * 1024;
/** Una imagen de este tamaño (8 cm de lado, en EMU) ya puede ser una hoja pegada y no un logo. */
const IMAGEN_GRANDE = 8 * 360_000;

// --- El XML ---------------------------------------------------------------------------

type Nodo = { n: string; a: Record<string, string>; h: Nodo[]; t: string };

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const sinEntidades = (t: string) =>
  t.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w+));/gi, (todo, hexa, decimal, nombre) => {
    if (nombre) return ENTIDADES[nombre] ?? todo;
    const codigo = hexa ? parseInt(hexa, 16) : Number(decimal);
    return codigo > 0 && codigo <= 0x10ffff ? String.fromCodePoint(codigo) : '';
  });

function leerXml(xml: string): Nodo {
  const raiz: Nodo = { n: '', a: {}, h: [], t: '' };
  const pila = [raiz];
  for (const [parte] of xml.matchAll(/<!--[\s\S]*?-->|<[^>]*>|[^<]+/g)) {
    const actual = pila[pila.length - 1];
    if (parte[0] !== '<') actual.t += sinEntidades(parte);
    else if (parte[1] === '/') {
      if (pila.length > 1) pila.pop();
    } else if (parte[1] !== '?' && parte[1] !== '!') {
      const nodo: Nodo = { n: /^<([^\s/>]+)/.exec(parte)?.[1] ?? '', a: {}, h: [], t: '' };
      for (const [, k, v1, v2] of parte.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) nodo.a[k] = sinEntidades(v1 ?? v2);
      actual.h.push(nodo);
      if (!parte.endsWith('/>')) pila.push(nodo);
    }
  }
  return raiz;
}

const hijo = (x: Nodo | undefined, ...ruta: string[]) => ruta.reduce<Nodo | undefined>((y, n) => y?.h.find((h) => h.n === n), x);
const valor = (x: Nodo | undefined, ...ruta: string[]) => hijo(x, ...ruta)?.a['w:val'];
const entero = (x: string | undefined, si: number) => (x !== undefined && /^-?\d+$/.test(x) ? Number(x) : si);
/** Una marca como <w:caps/>: está prendida salvo que diga que no. */
const prendida = (x: Nodo | undefined, n: string) => {
  const marca = hijo(x, n);
  return !!marca && !['0', 'false', 'off', 'none'].includes(marca.a['w:val'] ?? '1');
};

// --- La numeración automática ------------------------------------------------------------

const UNIDADES = ['', 'Primero', 'Segundo', 'Tercero', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo', 'Octavo', 'Noveno'];
const DECENAS = ['', 'Décimo', 'Vigésimo', 'Trigésimo', 'Cuadragésimo', 'Quincuagésimo', 'Sexagésimo', 'Septuagésimo', 'Octogésimo', 'Nonagésimo'];

function romano(n: number): string {
  const valores: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let salida = '';
  for (const [v, letra] of valores) for (; n >= v; n -= v) salida += letra;
  return salida;
}

function enFormato(n: number, formato: string): string {
  // Después de la «z», Word repite la letra: aa, bb.
  const letra = () => (n > 0 && n < 1000 ? String.fromCharCode(97 + ((n - 1) % 26)).repeat(Math.ceil(n / 26)) : String(n));
  switch (formato) {
    case 'none':
      return '';
    case 'lowerLetter':
      return letra();
    case 'upperLetter':
      return letra().toUpperCase();
    case 'lowerRoman':
      return n > 0 && n < 5000 ? romano(n).toLowerCase() : String(n);
    case 'upperRoman':
      return n > 0 && n < 5000 ? romano(n) : String(n);
    case 'decimalZero':
      return String(n).padStart(2, '0');
    case 'ordinal':
      return `${n}º`;
    case 'ordinalText':
      return n > 0 && n < 100 ? [DECENAS[Math.floor(n / 10)], UNIDADES[n % 10]].filter(Boolean).join(' ') : `${n}º`;
    default:
      return String(n);
  }
}

type Numeracion = (p: Nodo) => string;

/** Devuelve la función que da el número de cada párrafo. Hay que llamarla en orden. */
function numerador(numeracion: Nodo | undefined, hojaDeEstilos: Nodo | undefined): Numeracion {
  const estilos = new Map((hojaDeEstilos?.h ?? []).filter((x) => x.n === 'w:style').map((x) => [x.a['w:styleId'], x]));
  const comun = [...estilos.values()].find((x) => x.a['w:type'] === 'paragraph' && ['1', 'true', 'on'].includes(x.a['w:default']))?.a['w:styleId'];
  const moldes = new Map((numeracion?.h ?? []).filter((x) => x.n === 'w:abstractNum').map((x) => [x.a['w:abstractNumId'], x]));
  const listas = new Map((numeracion?.h ?? []).filter((x) => x.n === 'w:num').map((x) => [x.a['w:numId'], x]));
  const niveles = (x: Nodo | undefined) => (x?.h ?? []).filter((h) => h.n === 'w:lvl');
  const nivel = (x: Nodo | undefined, i: number) => niveles(x).find((h) => h.a['w:ilvl'] === String(i));

  /** La lista y el nivel que fija un estilo, o aquel en el que se basa. */
  function delEstilo(id: string | undefined): { lista?: string; nivel?: string; estilo?: string } {
    const vistos = new Set<string>();
    let nivelSuelto: string | undefined;
    while (id && !vistos.has(id)) {
      vistos.add(id);
      const numPr = hijo(estilos.get(id), 'w:pPr', 'w:numPr');
      nivelSuelto ??= valor(numPr, 'w:ilvl');
      const lista = valor(numPr, 'w:numId');
      if (lista) return { lista, nivel: nivelSuelto, estilo: id };
      id = valor(estilos.get(id), 'w:basedOn');
    }
    return {};
  }

  function moldeDe(lista: Nodo | undefined): Nodo | undefined {
    const molde = moldes.get(valor(lista, 'w:abstractNumId') ?? '');
    const enlace = valor(molde, 'w:numStyleLink');
    if (!enlace || niveles(molde).length) return molde;
    return moldes.get(valor(listas.get(delEstilo(enlace).lista ?? ''), 'w:abstractNumId') ?? '') ?? molde;
  }

  // Las listas que salen del mismo molde siguen la misma cuenta, salvo que una diga desde dónde arranca.
  const cuentas = new Map<Nodo, (number | undefined)[]>();
  const empezadas = new Set<string>();

  return (p) => {
    const suyo = hijo(p, 'w:pPr', 'w:numPr');
    const heredado = delEstilo(valor(p, 'w:pPr', 'w:pStyle') ?? comun);
    const id = valor(suyo, 'w:numId') ?? heredado.lista;
    const lista = listas.get(id ?? '');
    const molde = moldeDe(lista);
    if (!id || !lista || !molde) return '';
    const porEstilo = niveles(molde).find((x) => heredado.estilo && valor(x, 'w:pStyle') === heredado.estilo)?.a['w:ilvl'];
    const n = Math.min(8, Math.max(0, entero(valor(suyo, 'w:ilvl') ?? heredado.nivel ?? porEstilo, 0)));
    const cambio = (i: number) => lista.h.find((x) => x.n === 'w:lvlOverride' && x.a['w:ilvl'] === String(i));
    const regla = (i: number) => hijo(cambio(i), 'w:lvl') ?? nivel(molde, i);
    const arranque = (i: number) => entero(valor(cambio(i), 'w:startOverride') ?? valor(regla(i), 'w:start'), 1);

    const cuenta = cuentas.get(molde) ?? [];
    cuentas.set(molde, cuenta);
    if (!empezadas.has(id)) {
      empezadas.add(id);
      for (let i = 0; i < 9; i++) if (valor(cambio(i), 'w:startOverride') !== undefined) cuenta[i] = undefined;
    }
    for (let i = 0; i < n; i++) cuenta[i] ??= arranque(i);
    cuenta[n] = cuenta[n] === undefined ? arranque(n) : cuenta[n] + 1;
    for (let i = n + 1; i < 9; i++) {
      // Un nivel puede decir que no vuelve a empezar, o recién con uno de más arriba.
      const vuelve = entero(valor(regla(i), 'w:lvlRestart'), i);
      if (vuelve > 0 && n < vuelve) cuenta[i] = undefined;
    }

    const actual = regla(n);
    if (!actual) return '';
    if (valor(actual, 'w:numFmt') === 'bullet') return '•';
    const enArabigos = prendida(actual, 'w:isLgl');
    const texto = (valor(actual, 'w:lvlText') ?? '').replace(/%([1-9])/g, (_, d) => {
      const formato = valor(regla(d - 1), 'w:numFmt') ?? 'decimal';
      return enFormato(cuenta[d - 1] ?? arranque(d - 1), enArabigos && d - 1 < n ? 'decimal' : formato);
    });
    return (prendida(hijo(actual, 'w:rPr'), 'w:caps') ? texto.toLocaleUpperCase('es') : texto).trim();
  };
}

// --- El texto -----------------------------------------------------------------------------

const contiene = (x: Nodo, es: (y: Nodo) => boolean): boolean => x.h.some((h) => es(h) || contiene(h, es));
const tieneLetras = (x: Nodo) => contiene(x, (y) => y.n === 'w:t' && !!y.t.trim());

/** Lo borrado con control de cambios, y la segunda copia que Word guarda de cada cuadro de texto. */
const AFUERA = new Set(['w:del', 'w:moveFrom', 'mc:Fallback', 'w:pPr', 'w:rPr']);

type Visto = { cambios: boolean; oculto: boolean; imagenes: boolean; notas: string[] };

function parrafosDe(x: Nodo, numero: Numeracion, visto: Visto): string[] {
  const salida: string[] = [];
  /** Junta el texto de un párrafo. Los cuadros de texto que trae adentro van después, como párrafos propios. */
  function texto(nodo: Nodo, aparte: string[]): string {
    let t = '';
    for (const h of nodo.h) {
      if (h.n === 'w:ins' || h.n === 'w:del' || h.n === 'w:moveFrom' || h.n === 'w:moveTo') visto.cambios = true;
      if (h.n === 'wp:extent' && Math.min(entero(h.a.cx, 0), entero(h.a.cy, 0)) >= IMAGEN_GRANDE && contiene(nodo, (y) => y.n === 'a:blip')) visto.imagenes = true;
      if (AFUERA.has(h.n)) continue;
      if (h.n === 'w:r') {
        const formato = hijo(h, 'w:rPr');
        if (prendida(formato, 'w:vanish')) {
          if (tieneLetras(h)) visto.oculto = true;
          continue;
        }
        const suyo = texto(h, aparte);
        t += prendida(formato, 'w:caps') ? suyo.toLocaleUpperCase('es') : suyo;
      } else if (h.n === 'w:t' || h.n === 'm:t') t += h.t;
      else if (h.n === 'w:tab') t += '\t';
      else if (h.n === 'w:br' || h.n === 'w:cr') t += '\n';
      else if (h.n === 'w:noBreakHyphen') t += '-';
      else if (h.n === 'w:footnoteReference' || h.n === 'w:endnoteReference') {
        visto.notas.push(`${h.n === 'w:footnoteReference' ? 'pie' : 'final'}:${h.a['w:id']}`);
        t += ` [nota ${visto.notas.length}]`;
      } else if (h.n === 'w:txbxContent') aparte.push(...parrafosDe(h, numero, visto));
      else t += texto(h, aparte);
    }
    return t;
  }
  for (const h of x.h) {
    if (h.n === 'w:p') {
      const aparte: string[] = [];
      const t = texto(h, aparte).trim();
      const marca = hijo(h, 'w:pPr', 'w:rPr');
      const borrado = !!hijo(marca, 'w:del') || !!hijo(marca, 'w:moveFrom');
      if (borrado || hijo(marca, 'w:ins')) visto.cambios = true;
      // Un párrafo borrado entero no gasta número; uno vacío, sí.
      const suNumero = borrado && !t ? '' : numero(h);
      if (t) salida.push([suNumero, t].filter(Boolean).join(' '));
      salida.push(...aparte);
    } else if (h.n === 'w:tr') {
      if (hijo(h, 'w:trPr', 'w:del')) {
        visto.cambios = true;
        continue;
      }
      if (hijo(h, 'w:trPr', 'w:ins')) visto.cambios = true;
      const celdas = h.h.map((c) => parrafosDe({ ...h, h: [c] }, numero, visto)).filter((c) => c.length);
      // Una fila de datos va en un renglón. Si la tabla solo acomoda el texto, cada párrafo va aparte.
      if (celdas.every((c) => c.length === 1)) {
        if (celdas.length) salida.push(celdas.map((c) => c[0]).join(' | '));
      } else salida.push(...celdas.flat());
    } else if (!AFUERA.has(h.n)) {
      if (h.n === 'w:ins' || h.n === 'w:moveTo') visto.cambios = true;
      salida.push(...parrafosDe(h, numero, visto));
    }
  }
  return salida;
}

const ABRE_AVISO = '[Del Word: ';

/** El texto del Word. Si algo quedó afuera, arranca con un renglón que lo dice: ver separarAviso. */
export function textoDeWord(bytes: Uint8Array, descomprimir: Descomprimir): string {
  // Así empiezan los .doc de antes de 2007 y los .docx con contraseña.
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new WordIlegible('El Word tiene contraseña o es de una versión vieja. Abrilo, guardalo como .docx sin contraseña y volvé a subirlo.');
  const danado = 'El Word está dañado o no se puede abrir. Abrilo, guardalo de nuevo y volvé a subirlo.';
  let archivos: Record<string, Uint8Array>;
  let total = 0;
  try {
    archivos = descomprimir(bytes, { filter: (f) => /^(\[Content_Types\]|word\/[^/]+)\.xml$/i.test(f.name) && (total += f.originalSize) <= MAX_DESCOMPRIMIDO });
  } catch {
    throw new WordIlegible(danado);
  }
  if (total > MAX_DESCOMPRIMIDO) throw new WordIlegible('El Word es demasiado grande. Subí solo el contrato.');
  const abrir = (ruta: string) => (archivos[ruta] ? leerXml(new TextDecoder().decode(archivos[ruta])) : undefined);
  // Los nombres suelen ser siempre los mismos, pero el que vale es el que dice este índice.
  const indice = hijo(abrir('[Content_Types].xml'), 'Types')?.h ?? [];
  const parte = (tipo: string, usual: string, raiz: string) =>
    hijo(abrir(indice.find((x) => x.a.ContentType?.endsWith(`.${tipo}+xml`))?.a.PartName?.replace(/^\//, '') ?? '') ?? abrir(`word/${usual}.xml`), raiz);

  const cuerpo = hijo(parte('document.main', 'document', 'w:document'), 'w:body');
  if (!cuerpo) throw new WordIlegible(danado);
  const visto: Visto = { cambios: false, oculto: false, imagenes: false, notas: [] };
  const numero = numerador(parte('numbering', 'numbering', 'w:numbering'), parte('styles', 'styles', 'w:styles'));
  const parrafos = parrafosDe(cuerpo, numero, visto);
  if (!parrafos.some((p) => /\p{L}/u.test(p))) throw new WordIlegible('El Word no tiene texto. Si son fotos pegadas, guardalo como PDF y subilo.');

  if (visto.notas.length) {
    const notas = { pie: parte('footnotes', 'footnotes', 'w:footnotes'), final: parte('endnotes', 'endnotes', 'w:endnotes') };
    for (const [i, nota] of [...visto.notas].entries()) {
      const [donde, id] = nota.split(':');
      const suya = notas[donde as 'pie' | 'final']?.h.find((x) => x.a['w:id'] === id);
      if (suya) parrafos.push(`[Nota ${i + 1}] ${parrafosDe(suya, () => '', visto).join(' ')}`);
    }
  }
  const comentarios = parte('comments', 'comments', 'w:comments');
  const avisos = [
    visto.cambios && 'tiene cambios marcados sin aceptar y se leyó como si estuvieran aceptados',
    comentarios && tieneLetras(comentarios) && 'tiene comentarios al margen que no se leyeron',
    visto.oculto && 'tiene texto oculto que no se leyó',
    visto.imagenes && 'tiene imágenes que no se leyeron',
  ].filter(Boolean);
  // La base no guarda el carácter nulo.
  const texto = parrafos.join('\n\n').replaceAll('\0', '');
  return avisos.length ? `${ABRE_AVISO}${avisos.join('; ')}.]\n\n${texto}` : texto;
}

/** Aparta el aviso con el que puede empezar el texto de un Word: no es parte del contrato. */
export function separarAviso(texto: string): { aviso: string | null; texto: string } {
  const fin = texto.startsWith(ABRE_AVISO) ? texto.indexOf(']\n\n') : -1;
  return fin < 0 ? { aviso: null, texto } : { aviso: texto.slice(ABRE_AVISO.length, fin), texto: texto.slice(fin + 3) };
}
