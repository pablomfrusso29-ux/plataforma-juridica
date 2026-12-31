// El diálogo con la IA sobre un texto ya escrito: la IA propone cambios por
// párrafo y el abogado los acepta o los descarta. Acá está lo que no gasta IA:
// numerar, aplicar, deshacer, mostrar la diferencia y buscar lo que quedó viejo.
// Lo usan la app y el servidor.

export type Accion = 'reemplazar' | 'insertar_despues' | 'borrar';

/** Como lo devuelve la IA: con el número del párrafo que vio. */
export type CambioCrudo = { parrafo: string; accion: Accion; texto: string; motivo: string };

/** Listo para mostrar: lleva el texto original, para no pisar lo que el abogado cambió después. */
export type Cambio = {
  linea: number;
  /** Cuántos párrafos iguales tiene antes. */
  vez: number;
  accion: Accion;
  antes: string;
  texto: string;
  motivo: string;
};

const lineasDe = (texto: string) => texto.split('\n');

/** Los párrafos con texto, numerados desde 1, con el renglón donde están. */
export function parrafosDe(texto: string): { numero: number; linea: number; texto: string }[] {
  return lineasDe(texto)
    .map((t, linea) => ({ linea, texto: t }))
    .filter((x) => x.texto.trim())
    .map((x, i) => ({ numero: i + 1, ...x }));
}

/** El texto como lo lee la IA. */
export const numerar = (texto: string) =>
  parrafosDe(texto)
    .map((p) => `[P${p.numero}] ${p.texto.trim()}`)
    .join('\n\n');

/** Descarta lo que no se puede aplicar: un párrafo que no existe, repetido o un cambio vacío. */
export function prepararCambios(texto: string, crudos: CambioCrudo[]): Cambio[] {
  const porNumero = new Map(parrafosDe(texto).map((p) => [p.numero, p]));
  const vistos = new Set<string>();
  const cambios: Cambio[] = [];
  for (const c of crudos) {
    // A veces devuelve «46» o «[P46]» en lugar de «P46».
    const numero = /^\s*\[?P?(\d+)\]?\s*$/i.exec(c.parrafo)?.[1];
    const p = numero ? porNumero.get(Number(numero)) : undefined;
    if (!p) continue;
    const nuevo = c.accion === 'borrar' ? '' : c.texto.replace(/^\s*\[?P\d+\]\s*/i, '').trim();
    if (c.accion !== 'borrar' && (!nuevo || (c.accion === 'reemplazar' && nuevo === p.texto.trim()))) continue;
    const clave = `${p.linea}-${c.accion === 'insertar_despues' ? 'mas' : 'uno'}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const vez = lineasDe(texto).slice(0, p.linea).filter((l) => l === p.texto).length;
    cambios.push({ linea: p.linea, vez, accion: c.accion, antes: p.texto, texto: nuevo, motivo: c.motivo.trim() });
  }
  return cambios;
}

/** El renglón que tiene ese texto. Si hay varios iguales, el mismo de la lista; si alguno ya cambió, el último que queda. */
function ubicar(lineas: string[], c: Cambio): number {
  const iguales = lineas.flatMap((l, i) => (l === c.antes ? [i] : []));
  return iguales[Math.min(c.vez, iguales.length - 1)] ?? -1;
}

/** El texto con el cambio, o null si ese párrafo ya no está como cuando se propuso. */
export function aplicarCambio(texto: string, c: Cambio): string | null {
  const lineas = lineasDe(texto);
  const i = ubicar(lineas, c);
  if (i < 0) return null;
  if (c.accion === 'reemplazar') lineas[i] = c.texto;
  else if (c.accion === 'insertar_despues') lineas.splice(i + 1, 0, '', ...lineasDe(c.texto));
  // Con el párrafo se va el renglón en blanco que lo separa.
  else lineas.splice(i, lineas[i + 1]?.trim() === '' ? 2 : 1);
  return lineas.join('\n');
}

/** Aplica los que se pueden. Los demás vuelven en `sinLugar`, para avisarlo. */
export function aplicarCambios(texto: string, cambios: Cambio[]): { texto: string; sinLugar: Cambio[] } {
  const sinLugar: Cambio[] = [];
  // De abajo para arriba, para que insertar o borrar no corra a los que faltan.
  // En un mismo párrafo, primero lo que se agrega después: busca el texto de antes.
  const orden = [...cambios].sort((a, b) => b.linea - a.linea || Number(b.accion === 'insertar_despues') - Number(a.accion === 'insertar_despues'));
  for (const c of orden) {
    const nuevo = aplicarCambio(texto, c);
    if (nuevo === null) sinLugar.push(c);
    else texto = nuevo;
  }
  return { texto, sinLugar };
}

// --- La diferencia, palabra por palabra ---------------------------------------------

export type Tramo = { que: 'igual' | 'sale' | 'entra'; texto: string };

export function diferencia(antes: string, ahora: string): Tramo[] {
  const a = antes.split(/\s+/).filter(Boolean);
  const b = ahora.split(/\s+/).filter(Boolean);
  const largo = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) largo[i][j] = a[i] === b[j] ? largo[i + 1][j + 1] + 1 : Math.max(largo[i + 1][j], largo[i][j + 1]);
  const tramos: { que: Tramo['que']; palabras: string[] }[] = [];
  const poner = (que: Tramo['que'], palabra: string) => {
    const ultimo = tramos[tramos.length - 1];
    if (ultimo?.que === que) ultimo.palabras.push(palabra);
    else tramos.push({ que, palabras: [palabra] });
  };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      poner('igual', a[i++]);
      j++;
    } else if (i < a.length && (j >= b.length || largo[i + 1][j] >= largo[i][j + 1])) poner('sale', a[i++]);
    else poner('entra', b[j++]);
  }
  return tramos.map((t) => ({ que: t.que, texto: t.palabras.join(' ') }));
}

// --- Lo que quedó viejo --------------------------------------------------------------

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MONTO = /\$\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?/g;
// «4 de diciembre» y también «4 y del 23 de diciembre».
const FECHA_LARGA = new RegExp(`\\b(?:(\\d{1,2})(?:º|°)? y (?:del? |el )?)?(\\d{1,2})(?:º|°)? de (${MESES.join('|')})\\b`, 'gi');
const FECHA_CORTA = /\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/g;

/** Los montos y las fechas de un texto, escritos siempre igual. Las fechas, sin el año. */
export function datosEn(texto: string): Set<string> {
  const datos = new Set<string>();
  for (const m of texto.matchAll(MONTO)) datos.add(`$${m[1]}`);
  for (const m of texto.matchAll(FECHA_LARGA)) {
    const mes = MESES.indexOf(m[3].toLowerCase()) + 1;
    if (m[1]) datos.add(`${Number(m[1])}/${mes}`);
    datos.add(`${Number(m[2])}/${mes}`);
  }
  for (const m of texto.matchAll(FECHA_CORTA)) if (Number(m[1]) <= 31 && Number(m[2]) <= 12) datos.add(`${Number(m[1])}/${Number(m[2])}`);
  return datos;
}

const frases = (t: string) => t.split(/(?<=[.;:])\s+/);

export type Viejo = { dato: string; parrafo: string };

/**
 * Los párrafos que nadie tocó y siguen nombrando un monto o una fecha que cambió.
 * Con `sumado`, cuentan además los datos que en lo nuevo quedaron en la misma frase
 * que uno recién agregado: si se suma un segundo pago, hay que mirar dónde se habla
 * solo del primero.
 */
export function loQueQuedoViejo(antes: string, ahora: string, { sumado = false } = {}): Viejo[] {
  const previos = parrafosDe(antes).map((p) => p.texto);
  const actuales = parrafosDe(ahora).map((p) => p.texto);
  const eran = new Set(previos);
  const son = new Set(actuales);
  const salieron = previos.filter((p) => !son.has(p));
  const entraron = actuales.filter((p) => !eran.has(p));
  if (salieron.length === 0) return [];

  const habia = datosEn(antes);
  const enLoNuevo = datosEn(entraron.join('\n'));
  const buscar = new Set([...datosEn(salieron.join('\n'))].filter((d) => !enLoNuevo.has(d)));
  const nuevos = new Set([...enLoNuevo].filter((d) => !habia.has(d)));
  if (sumado)
    for (const f of entraron.flatMap(frases)) {
      const suyos = [...datosEn(f)];
      if (suyos.some((d) => nuevos.has(d))) for (const d of suyos) if (!nuevos.has(d)) buscar.add(d);
    }

  return actuales
    .filter((p) => eran.has(p))
    .flatMap((parrafo) => {
      const suyos = datosEn(parrafo);
      const dato = [...buscar].find((d) => suyos.has(d));
      return dato && ![...suyos].some((d) => nuevos.has(d)) ? [{ dato, parrafo }] : [];
    });
}

// --- Cuándo conviene rehacer ---------------------------------------------------------

/** Qué parte del texto cambia, de 0 a 1. */
export function parteQueCambia(texto: string, cambios: Cambio[]): number {
  const total = parrafosDe(texto).reduce((n, p) => n + p.texto.length, 0);
  if (!total) return 0;
  const tocado = cambios.reduce((n, c) => n + (c.accion === 'insertar_despues' ? c.texto.length : c.antes.length), 0);
  return Math.min(1, tocado / total);
}

export type Alcance = 'consulta' | 'puntual' | 'varios' | 'rehacer';

/** Por qué conviene rehacer, o null. Es un aviso: decide el abogado. */
export function porQueRehacer(d: { alcance: Alcance; parte: number; gastado: number; rehacer: number }): string | null {
  if (d.alcance === 'rehacer') return 'Cambia algo central, y corregir por partes dejaría contradicciones.';
  if (d.parte > 1 / 3) return 'El cambio toca más de un tercio del texto.';
  if (d.gastado >= d.rehacer * 0.8) return 'Esta charla ya gastó casi lo mismo que rehacer.';
  return null;
}
