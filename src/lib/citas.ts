// Citas verificables: cómo se muestra el documento oficial de cada fuente al
// lado de su cita, según lo que permite cada sitio.
//
// Lo que se probó con cada sitio oficial (23/12/2026):
//   - Procuración del Tesoro (api.ptn.gob.ar): el PDF se puede mostrar dentro
//     de la app y abre en la página exacta (#page=N).
//   - Corte Suprema (sjconsulta.csjn.gov.ar): el documento se puede mostrar
//     dentro de la app, pero no abre en una página elegida.
//   - Juris, Tierra del Fuego (juris.justierradelfuego.gov.ar): no deja
//     mostrarse dentro de la app. Se abre en otra pestaña, en la página exacta.
// Ningún bloqueo se esquiva: si un sitio no deja embeberse, se abre aparte.
// Los demás sitios se abren aparte hasta probarlos.
import type { FuenteProblema } from './tipos';

export type Sitio = {
  nombre: string;
  /** El sitio deja mostrar el documento dentro de la app (iframe en la web). */
  embebible: boolean;
  /** El documento abre en una página elegida con #page=N. */
  conPagina: boolean;
};

const SITIOS: { host: RegExp; sitio: Sitio }[] = [
  // El Código comentado, que se sirve desde la propia app.
  { host: /^plataforma-juridica\.expo\.app$/i, sitio: { nombre: 'Código comentado (Infojus)', embebible: true, conPagina: true } },
  { host: /(^|\.)ptn\.gob\.ar$/i, sitio: { nombre: 'Procuración del Tesoro', embebible: true, conPagina: true } },
  { host: /(^|\.)csjn\.gov\.ar$/i, sitio: { nombre: 'Corte Suprema', embebible: true, conPagina: false } },
  { host: /^juris\.justierradelfuego\.gov\.ar$/i, sitio: { nombre: 'Juris, Tierra del Fuego', embebible: false, conPagina: true } },
  { host: /(^|\.)justierradelfuego\.gov\.ar$/i, sitio: { nombre: 'Poder Judicial de Tierra del Fuego', embebible: false, conPagina: true } },
  { host: /(^|\.)legistdf\.gob\.ar$/i, sitio: { nombre: 'Legislatura de Tierra del Fuego', embebible: false, conPagina: true } },
  { host: /(^|\.)infoleg\.gob\.ar$/i, sitio: { nombre: 'InfoLEG', embebible: false, conPagina: false } },
  { host: /(^|\.)saij\.gob\.ar$/i, sitio: { nombre: 'SAIJ', embebible: false, conPagina: false } },
  { host: /(^|\.)infojus\.gob\.ar$/i, sitio: { nombre: 'Infojus', embebible: false, conPagina: true } },
  { host: /(^|\.)boletinoficial\.gob\.ar$/i, sitio: { nombre: 'Boletín Oficial', embebible: false, conPagina: false } },
  { host: /(^|\.)tierradelfuego\.gob\.ar$/i, sitio: { nombre: 'Gobierno de Tierra del Fuego', embebible: false, conPagina: true } },
  { host: /(^|\.)argentina\.gob\.ar$/i, sitio: { nombre: 'argentina.gob.ar', embebible: false, conPagina: false } },
];

/**
 * Enlaces al Tribunal de Cuentas: quedan fuera de los análisis (no se borran
 * de la Biblioteca). La Edge Function usa la misma expresión.
 */
export const HOSTS_TRIBUNAL_DE_CUENTAS = /(^|\.)tcptdf((-my)?\.sharepoint\.com|\.gob\.ar)$/i;

function hostDe(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = /^https?:\/\/([^/?#:]+)/i.exec(url.trim());
  return m ? m[1].toLowerCase() : null;
}

export function esDelTribunalDeCuentas(url: string | null | undefined): boolean {
  const h = hostDe(url);
  return !!h && HOSTS_TRIBUNAL_DE_CUENTAS.test(h);
}

export function sitioDe(url: string | null | undefined): Sitio | null {
  const h = hostDe(url);
  if (!h) return null;
  return SITIOS.find((s) => s.host.test(h))?.sitio ?? { nombre: h.replace(/^www\./, ''), embebible: false, conPagina: false };
}

/** Sus PDF se dejan mostrar adentro; en el tablero igual se prefiere el texto de la base. */
const PDF_SE_VE_ADENTRO = /(^|\.)legistdf\.gob\.ar$/i;

/**
 * Si en la ficha vale la pena el visor al lado del texto. No, cuando el sitio
 * prohíbe mostrarse dentro de otra página (argentina.gob.ar manda
 * X-Frame-Options): el navegador deja un cuadro gris y no avisa del error.
 * Un sitio que no está en la lista se intenta mostrar.
 */
export function seVeAdentro(url: string): boolean {
  const h = hostDe(url);
  if (!h) return false;
  if (PDF_SE_VE_ADENTRO.test(h)) return /\.pdf(?=$|[?#])/i.test(url);
  return SITIOS.find((s) => s.host.test(h))?.sitio.embebible ?? true;
}

/** Página del documento, si el enlace la trae (#page=N). */
export function paginaDe(url: string | null | undefined): number | null {
  const m = url ? /#(?:.*&)?page=(\d+)/i.exec(url) : null;
  const n = m ? Number(m[1]) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** El enlace abierto en la página indicada, si el sitio lo permite. */
export function urlEnPagina(url: string, pagina: number | null, sitio: Sitio | null = sitioDe(url)): string {
  if (!pagina || !sitio?.conPagina) return url;
  const base = url.replace(/#.*$/, '');
  return `${base}#page=${pagina}`;
}

/**
 * El PDF para el visor del navegador: sin la columna de miniaturas y ajustado
 * al ancho, para que se lea. Los visores que no conocen estas opciones las ignoran.
 */
export function urlParaVisor(url: string): string {
  if (!/\.pdf(?=$|[?#])/i.test(url)) return url;
  return `${url}${url.includes('#') ? '&' : '#'}navpanes=0&view=FitH`;
}

export type ModoVisor =
  /** El texto oficial está en nuestra base (artículo, CCyC, sumario validado). */
  | { tipo: 'texto'; texto: string }
  /** El documento oficial se muestra dentro de la app. */
  | { tipo: 'embebido'; url: string; sitio: Sitio }
  /** El sitio no deja mostrarlo adentro: se abre en otra pestaña. */
  | { tipo: 'externo'; url: string; sitio: Sitio }
  | { tipo: 'sin_documento' };

/**
 * Cómo mostrar el documento de una fuente. Si el sitio deja embeberse, se
 * prefiere el documento oficial; si no, el texto de nuestra base, y si no hay,
 * el enlace para abrirlo aparte.
 */
export function modoVisor(f: Pick<FuenteProblema, 'url' | 'texto' | 'regla' | 'origen' | 'pagina'> & Partial<Pick<FuenteProblema, 'fuente_tipo'>>, web: boolean): ModoVisor {
  const sitio = sitioDe(f.url);
  // La del enlace es la hoja del PDF; la guardada es la impresa, y en un libro no coinciden.
  const url = f.url ? urlEnPagina(f.url, paginaDe(f.url) ?? f.pagina, sitio) : null;
  // Con la página del fallo guardada, se ve el pasaje marcado ahí mismo; el original queda en su botón.
  if (f.fuente_tipo === 'fallo' && f.texto) return { tipo: 'texto', texto: f.texto };
  if (url && sitio?.embebible && web) return { tipo: 'embebido', url, sitio };
  const texto = f.texto ?? (f.origen !== 'web' ? f.regla : null);
  if (texto) return { tipo: 'texto', texto };
  if (url && sitio) return { tipo: sitio.embebible ? 'embebido' : 'externo', url, sitio };
  return { tipo: 'sin_documento' };
}

/** Pliega un carácter sin cambiar el largo: minúsculas y comillas iguales. */
function plegarCaracter(c: string): string {
  if ('«»“”"'.includes(c)) return '"';
  if ('‘’'.includes(c)) return "'";
  const m = c.toLowerCase();
  return m.length === 1 ? m : c;
}

/** Colapsa los espacios y pliega cada carácter; guarda la posición original de cada uno. */
function aplanar(texto: string): { plano: string; posiciones: number[] } {
  const posiciones: number[] = [];
  let plano = '';
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    // El guion de corte de palabra no se ve: el pasaje copiado no lo trae.
    if (c === '\u00AD') continue;
    if (/\s/.test(c)) {
      if (plano.length === 0 || plano.endsWith(' ')) continue;
      plano += ' ';
    } else {
      plano += plegarCaracter(c);
    }
    posiciones.push(i);
  }
  return { plano, posiciones };
}

function plegar(s: string): string {
  return aplanar(s.normalize('NFC')).plano.trim();
}

const LARGO_MINIMO_PASAJE = 12;

/**
 * El pasaje tiene que estar copiado literalmente de un texto real de la fuente
 * (se toleran espacios, mayúsculas y comillas distintas). La Edge Function
 * aplica la misma regla antes de guardarlo.
 */
export function pasajeEstaEn(pasaje: string | null | undefined, textos: (string | null | undefined)[]): boolean {
  const p = plegar(pasaje ?? '');
  if (p.length < LARGO_MINIMO_PASAJE) return false;
  return textos.some((t) => !!t && plegar(t).includes(p));
}

export type Tramo = { texto: string; marcado: boolean };

/**
 * Parte el texto para marcar el pasaje citado. Si el pasaje no aparece, el
 * texto queda entero y sin marcar.
 */
export function partirPorPasaje(texto: string, pasaje: string | null | undefined): Tramo[] {
  const p = plegar(pasaje ?? '');
  if (p.length < LARGO_MINIMO_PASAJE) return [{ texto, marcado: false }];
  const { plano, posiciones } = aplanar(texto);
  const desde = plano.indexOf(p);
  if (desde < 0) return [{ texto, marcado: false }];
  const ini = posiciones[desde];
  const fin = posiciones[desde + p.length - 1] + 1;
  return [
    { texto: texto.slice(0, ini), marcado: false },
    { texto: texto.slice(ini, fin), marcado: true },
    { texto: texto.slice(fin), marcado: false },
  ].filter((t) => t.texto.length > 0);
}

/** Línea de quién y dónde: «Corte Suprema · p. 11». */
export function dondeLeer(f: Pick<FuenteProblema, 'url' | 'pagina' | 'organo'>): string {
  const sitio = sitioDe(f.url);
  const pagina = f.pagina ?? paginaDe(f.url);
  return [f.organo || sitio?.nombre, pagina ? `p. ${pagina}` : null].filter(Boolean).join(' · ');
}

/**
 * Nombre corto de una norma para la lista de fuentes: «Ley 141, art. 26» y,
 * aparte, el resto del título. Si el título no tiene esa forma, queda entero.
 */
export function nombreCorto(titulo: string): { corto: string; resto: string | null } {
  const m = /^(Ley|Decreto)\b(?:\s+(?:provincial|nacional|territorial))?\s+(?:N\.?\s?[º°]\s*)?(\d[\d./]*)\s+[—–-]\s+(.+),\s+(arts?\.\s.+)$/i.exec(titulo.trim());
  return m ? { corto: `${m[1]} ${m[2]}, ${m[4]}`, resto: m[3] } : { corto: titulo, resto: null };
}

/** El nombre corto y, en los fallos, la fecha: un mismo expediente puede tener más de uno. */
export function nombreConFecha(f: Pick<FuenteProblema, 'titulo' | 'clase' | 'fecha'>): string {
  const { corto } = nombreCorto(f.titulo);
  return f.clase === 'Fallos' && f.fecha ? `${corto} (${f.fecha.slice(0, 10).split('-').reverse().join('/')})` : corto;
}
