// Deja de una página oficial solo la norma, en un HTML simple: párrafos,
// títulos, negritas, tablas y enlaces. Sin scripts, estilos, imágenes ni menús.
// El texto no se toca.

export type SitioOriginal = 'argentina' | 'infoleg';

/** Los sitios de los que se guarda copia: publican las normas con licencia CC BY 4.0. */
export function sitioOriginal(url: string | null | undefined): SitioOriginal | null {
  const m = /^https:\/\/([^/?#:@]+)\//i.exec(url?.trim() ?? '');
  const h = m?.[1].toLowerCase();
  if (h === 'www.argentina.gob.ar') return 'argentina';
  if (h === 'servicios.infoleg.gob.ar') return 'infoleg';
  return null;
}

const TITULOS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
const INLINE = ['strong', 'b', 'em', 'i', 'u', 'sup', 'sub'];
const TABLA = ['table', 'thead', 'tbody', 'tr', 'td', 'th'];
const OTROS = ['ul', 'ol', 'li', 'pre', 'blockquote'];
const SE_QUEDAN = new Set([...TITULOS, ...INLINE, ...TABLA, ...OTROS]);
const ETIQUETA = /<(\/?)([a-z][a-z0-9:]*)((?:\s+(?:"[^"]*"|'[^']*'|[^'">])*)?|\/)>/gi;

const atributo = (atributos: string, nombre: string) => {
  const m = new RegExp(`(?:^|\\s)${nombre}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(atributos);
  return m ? (m[1] ?? m[2] ?? m[3]) : null;
};

function enlace(atributos: string, base: string): string {
  const href = atributo(atributos, 'href')?.replace(/&amp;/g, '&').trim();
  if (!href || href.startsWith('#')) return '<a>';
  try {
    const u = new URL(href, base);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '<a>';
    return `<a href="${u.href.replace(/&/g, '&amp;').replace(/"/g, '%22')}" target="_blank" rel="noopener noreferrer">`;
  } catch {
    return '<a>';
  }
}

/** La parte de la página donde está la norma. */
function recortar(pagina: string, sitio: SitioOriginal): string {
  if (sitio === 'argentina') {
    const articulo = pagina.search(/<article\b/i);
    const hasta = pagina.indexOf('</article>', articulo);
    if (articulo < 0 || hasta < 0) throw new Error('la página oficial no trae el texto');
    // El título de la norma, no el del encabezado del sitio.
    const main = Math.max(0, pagina.lastIndexOf('<main', articulo));
    const titulo = pagina.slice(main, articulo).search(/<h[12]\b/i);
    const desde = titulo < 0 ? articulo : main + titulo;
    return pagina.slice(desde, hasta).replace(/<h3 class="sr-only">[\s\S]*?<\/h3>/i, '');
  }
  const cuerpo = /<body\b[^>]*>([\s\S]*)/i.exec(pagina);
  if (!cuerpo) throw new Error('la página oficial no trae el texto');
  return cuerpo[1].replace(/<\/body>[\s\S]*$/i, '');
}

export function limpiarOriginal(pagina: string, url: string): string {
  const sitio = sitioOriginal(url);
  if (!sitio) throw new Error('sitio sin copia');
  const parte = recortar(pagina.replace(/<!--[\s\S]*?-->/g, ''), sitio)
    .replace(/<(script|style|noscript|iframe|object|svg|form|select|title)\b[\s\S]*?<\/\1\s*>/gi, '');

  // Dentro de una tabla o de un texto con formato fijo, el salto de línea queda
  // como está; en el resto abre un párrafo, para poder ubicar cada artículo.
  let fijo = 0;
  let salida = '';
  let desde = 0;
  const texto = (t: string) => t.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  for (const m of parte.matchAll(ETIQUETA)) {
    salida += texto(parte.slice(desde, m.index));
    desde = m.index + m[0].length;
    const cierra = m[1] === '/';
    const nombre = m[2].toLowerCase();
    if (nombre === 'table' || nombre === 'pre') fijo = Math.max(0, fijo + (cierra ? -1 : 1));
    if (nombre === 'br') salida += fijo ? '<br>' : '</p><p>';
    else if (nombre === 'p' || nombre === 'div') {
      const titulo = !cierra && /^titulo/.test(atributo(m[3], 'class') ?? '');
      if (fijo && nombre === 'div') salida += cierra ? '<br>' : '';
      else salida += cierra ? '</p>' : titulo ? '<p class="titulo">' : '<p>';
    } else if (nombre === 'a') salida += cierra ? '</a>' : enlace(m[3], url);
    else if (SE_QUEDAN.has(nombre)) {
      const unidas = ['td', 'th'].includes(nombre) && !cierra
        ? ['colspan', 'rowspan'].map((k) => [k, atributo(m[3], k)]).filter(([, v]) => v && /^\d{1,3}$/.test(v)).map(([k, v]) => ` ${k}="${v}"`).join('')
        : '';
      salida += `<${cierra ? '/' : ''}${nombre}${unidas}>`;
    }
  }
  salida += texto(parte.slice(desde));
  let previa;
  do {
    previa = salida;
    salida = salida.replace(/<p(?: class="titulo")?>(?:\s|&nbsp;)*<\/p>/g, '');
  } while (salida !== previa);
  salida = salida.replace(/[ \t\r]*\n\s*\n\s*/g, '\n').trim();
  if (salida.replace(/<[^>]*>/g, '').trim().length < 80) throw new Error('la página oficial no trae el texto');
  return salida;
}
