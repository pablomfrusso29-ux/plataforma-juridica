// Armado de un escrito por bloques, sin IA: cada bloque es un texto fijo con
// lugares para los datos del caso. De acá salen los renglones para la pantalla,
// con cada dato, faltante y norma identificado, y el texto plano para Word y PDF.
//
// En las plantillas:
//   {{clave}}        un dato del caso ({{^clave}} lo pone con mayúscula inicial)
//   [[norma|texto]]  la cita de una norma, que se puede abrir

export type Parte =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'dato'; texto: string }
  /** Falta el dato: `clave` dice qué campo hay que completar. */
  | { tipo: 'falta'; texto: string; clave: string }
  | { tipo: 'norma'; texto: string; norma: string };

export type Renglon = {
  clase: 'titulo' | 'subtitulo' | 'parrafo' | 'item';
  partes: Parte[];
  /** De qué bloque salió, para poder señalarlo. */
  bloque?: string;
};

/** El valor de una clave, o cuál es el campo que falta completar para tenerlo. */
export type Dato = { valor: string } | { falta: string; etiqueta: string };

const LUGAR = /\{\{(\^?)([a-z_]+)\}\}|\[\[([^|\]]+)\|([^\]]+)\]\]/g;

const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function componer(plantilla: string, dato: (clave: string) => Dato): Parte[] {
  const partes: Parte[] = [];
  let desde = 0;
  const texto = (t: string) => {
    const anterior = partes.at(-1);
    // Si el dato ya termina en punto, no se repite el de la plantilla.
    const limpio = anterior?.tipo === 'dato' && anterior.texto.endsWith('.') && t.startsWith('.') ? t.slice(1) : t;
    if (limpio) partes.push({ tipo: 'texto', texto: limpio });
  };
  for (const m of plantilla.matchAll(LUGAR)) {
    texto(plantilla.slice(desde, m.index));
    desde = m.index + m[0].length;
    if (m[3]) {
      partes.push({ tipo: 'norma', norma: m[3], texto: m[4] });
      continue;
    }
    const d = dato(m[2]);
    if ('falta' in d) {
      partes.push({ tipo: 'falta', clave: d.falta, texto: `[completar: ${d.etiqueta}]` });
      continue;
    }
    let valor = m[1] ? conMayuscula(d.valor) : d.valor;
    // «de el niño» se escribe «del niño», y «a el empleador», «al empleador».
    const anterior = partes.at(-1);
    if (anterior?.tipo === 'texto' && /(^|\s)(de|a) $/i.test(anterior.texto) && valor.startsWith('el ')) {
      anterior.texto = `${anterior.texto.slice(0, -1)}l `;
      valor = valor.slice(3);
    }
    partes.push({ tipo: 'dato', texto: valor });
  }
  texto(plantilla.slice(desde));
  return partes;
}

export const textoDe = (r: Renglon) => r.partes.map((p) => p.texto).join('');

/** El cuerpo como texto plano, con un renglón en blanco antes de cada título. */
export function textoPlano(renglones: Renglon[]): string {
  return renglones.map((r, i) => (i > 0 && r.clase === 'titulo' ? '\n' : '') + textoDe(r)).join('\n');
}

/** Los campos que faltan, en el orden en que aparecen y sin repetir. */
export function camposQueFaltan(renglones: Renglon[]): string[] {
  return [...new Set(renglones.flatMap((r) => r.partes.flatMap((p) => (p.tipo === 'falta' ? [p.clave] : []))))];
}

const MONTO = /^\$?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;

/** «220.000», «$ 220000» o «220000,50» en pesos; null si no es un monto. */
export function leerMonto(texto: string): number | null {
  const m = texto.trim().match(MONTO);
  return m ? Number(`${m[1].replace(/\./g, '')}.${m[2] ?? 0}`) : null;
}

/** «$ 220.000». Lo que no es un monto (p. ej. «30% de sus ingresos») queda como está. */
export function escribirMonto(texto: string | number): string {
  const n = typeof texto === 'number' ? texto : leerMonto(texto);
  if (n === null) return String(texto).trim();
  const [entero, centavos] = n.toFixed(2).split('.');
  return `$ ${entero.replace(/\B(?=(\d{3})+$)/g, '.')}${centavos === '00' ? '' : `,${centavos}`}`;
}
