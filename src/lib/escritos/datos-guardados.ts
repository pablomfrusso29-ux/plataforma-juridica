// Lo que el abogado completó en un escrito se pone solo en los demás del mismo
// problema. Se guarda con las palabras de la marca, emparejadas: la IA puede
// decir «DNI del hijo» en uno y «DNI del niño» en otro. Ante la duda se
// ofrece escrito y lo confirma el abogado; no se manda a la IA.
import { MARCA_FALTA } from '../redaccion';
import { contenido, pendientesDelTexto, ponerDato } from './completar';

export type DatosGuardados = Record<string, string>;

const LARGO = 300;

/** «Nombre completo del niño» y «nombre y apellido del hijo» son lo mismo. */
export function claveDelDato(pendiente: string): string {
  return pendiente
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\bmenor de edad\b/g, 'hijo')
    .replace(/\b(hij[oa]|nin[oa])( (menor|hijo))?\b/g, 'hijo')
    .replace(/\b(demandad[oa]|contraparte|otra parte|parte demandada|parte contraria)\b/g, 'demandado')
    .replace(/\bnombres?( completos?| y apellidos?)\b/g, 'nombre')
    .replace(/\b(numero de )?(dni|documento)\b/g, 'dni')
    .replace(/\bdomicilio real\b/g, 'domicilio')
    .replace(/\b(inicio|comienzo) de la (convivencia|union)( convivencial)?\b/g, 'inicio convivencia')
    .replace(/\b(del|de|la|el|los|las|su|mi|en)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** El primer testigo es el mismo en los escritos del caso. Sobre qué declara en cada uno, lo confirma el abogado. */
const TESTIGO = /^(nombre|domicilio|dni) (primer|segundo|tercer|cuarto|quinto)o? testigo$/;
export const esDeTestigo = (pendiente: string) => TESTIGO.test(claveDelDato(pendiente));
export const AVISO_DE_TESTIGOS = 'Puse los testigos que completaste en otro escrito de este caso. Confirmá que cada uno pueda declarar lo que dice este.';

/** Identifican a una persona o a una cosa y no cambian de un escrito a otro. Lo demás, como un monto, se confirma. */
const NO_CAMBIA = /^(dni|cuit|cuil|nombre|apellido|domicilio|fecha nacimiento|fecha inicio (?:convivencia|union)|dominio|matricula|datos registrales|nomenclatura)\b(?!.*\b(testigos?|peritos?)\b)/;
/** «nombre y domicilio del taller»: pide más de una cosa. */
const DE_QUIEN = /^(?:dni|cuit|cuil|nombre|apellido|domicilio|dominio|matricula|fecha nacimiento|fecha inicio) \S+/;
export const sePoneSolo = (pendiente: string) => {
  const c = claveDelDato(pendiente);
  // «domicilio», sin decir de quién, no alcanza para ponerlo sin preguntar.
  return TESTIGO.test(c) || (NO_CAMBIA.test(c) && (DE_QUIEN.test(c) || /^(datos registrales|nomenclatura)/.test(c)));
};

/** Cada letra sigue siendo una: se puede cortar por el mismo lugar. */
const sinTilde = (t: string) => t.normalize('NFC').replace(/[áéíóúü]/gi, (x) => x.normalize('NFD')[0]).toLowerCase();

/** El nombre de pila va como lo escribió el abogado: «Iván» en un escrito e «Ivan» en otro parecen dos personas. */
function igualarNombres(texto: string, datos: DatosGuardados): string {
  const pilas = Object.entries(datos).flatMap(([k, v]) => (/^nombre (hijo|demandado)\b/.test(k) ? [v.trim().split(/\s+/)[0]] : [])).filter((x) => x.length > 2);
  if (!pilas.length) return texto;
  return texto.replace(/\p{L}+/gu, (x) => {
    const p = pilas.find((n) => n !== x && /^\p{Lu}/u.test(x) && sinTilde(n) === sinTilde(x));
    return p ? (x === x.toUpperCase() ? p.toUpperCase() : p) : x;
  });
}

/** Un DNI escrito donde va una fecha no se repite en los demás escritos: se vuelve a pedir, y lo nuevo reemplaza a lo guardado. */
function pareceLoQuePide(clave: string, valor: string): boolean {
  if (clave.startsWith('fecha ')) return /\b(1[89]|20)\d{2}\b|\b\d{1,2}[/-]\d{1,2}[/-]\d{2}\b/.test(valor);
  if (/^(dni|cuit|cuil) /.test(clave)) return valor.replace(/\D/g, '').length >= 6;
  return true;
}

/** Lo guardado para esa marca. `antes`: el texto que la precede, para no repetir el nombre de pila si solo falta el apellido. */
export function loGuardado(pendiente: string, datos: DatosGuardados, antes = ''): string {
  const clave = claveDelDato(pendiente);
  const igual = datos[clave]?.trim();
  if (igual) return pareceLoQuePide(clave, igual) ? igual : '';
  const entero = clave.startsWith('apellido ') ? datos[clave.replace('apellido', 'nombre')]?.trim() : '';
  const pila = /(\S+)\s+$/.exec(antes)?.[1];
  return entero && pila && sinTilde(entero).startsWith(`${sinTilde(pila)} `) ? entero.slice(pila.length).trim() : '';
}

/** Pone lo que no cambia; cuenta cuántos datos distintos puso. */
export function ponerLoGuardado(texto: string, datos: DatosGuardados): { texto: string; puestos: number } {
  let puestos = 0;
  let salida = texto;
  for (const p of Object.keys(datos).length ? pendientesDelTexto(texto) : []) {
    if (!sePoneSolo(p)) continue;
    const lugar = [...salida.matchAll(MARCA_FALTA)].find((m) => contenido(m[0]) === p)?.index ?? 0;
    const valor = loGuardado(p, datos, salida.slice(Math.max(0, lugar - 60), lugar));
    if (!valor) continue;
    salida = ponerDato(salida, p, valor);
    puestos++;
  }
  return { texto: igualarNombres(salida, datos), puestos };
}

export const conDato = (datos: DatosGuardados, pendiente: string, valor: string): DatosGuardados => {
  const clave = claveDelDato(pendiente);
  return clave && valor.trim() ? { ...datos, [clave]: valor.trim().slice(0, LARGO) } : datos;
};
