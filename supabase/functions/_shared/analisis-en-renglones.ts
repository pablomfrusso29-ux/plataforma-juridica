// El análisis de un problema como un texto de renglones, para que el diálogo con la
// IA lo corrija igual que a un escrito. Cada campo es un renglón. Los títulos de los
// pasos, las defensas y las opciones no son renglones: las decisiones del abogado
// quedan guardadas con ese título, y cambiarlo las perdería.
import { parrafosDe, type Cambio } from './dialogo.ts';

export type PartesDelAnalisis = {
  estrategia: unknown[] | null;
  riesgos: string[] | null;
  contraargumentos: { argumento: string; respuesta: string }[] | null;
};

type Ruta = (string | number)[];
type Campo = { ruta: Ruta; que: string; texto: string };
type Grupo = { titulo: string; campos: Campo[] };

const cadena = (x: unknown) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '');
type Objeto = Record<string, unknown>;

const DE_LA_DEFENSA = [['sostiene', 'qué sostiene'], ['requiere', 'qué hay que tener'], ['en_contra', 'en contra'], ['admite', 'qué admite'], ['si_va', 'si se plantea'], ['si_se_calla', 'si se calla']];
const DE_LA_OPCION = [['requiere', 'qué pide'], ['a_favor', 'a favor'], ['en_contra', 'en contra'], ['detalle', 'cómo']];

function gruposDe(p: PartesDelAnalisis): Grupo[] {
  const grupos: Grupo[] = [];
  const campos = (x: Objeto, ruta: Ruta, nombres: string[][]): Campo[] => nombres.flatMap(([clave, que]) => (cadena(x[clave]) ? [{ ruta: [...ruta, clave], que, texto: cadena(x[clave]) }] : []));
  (p.estrategia ?? []).forEach((x, i) => {
    if (typeof x === 'string') {
      grupos.push({ titulo: `Paso: ${cadena(x)}`, campos: [] });
      return;
    }
    const paso = x as Objeto;
    grupos.push({ titulo: `Paso: ${cadena(paso.paso)}`, campos: campos(paso, ['estrategia', i], [['detalle', 'detalle']]) });
    ((paso.defensas as Objeto[]) ?? []).forEach((d, j) =>
      grupos.push({ titulo: `Defensa ${d.rol === 'principal' ? 'principal' : d.rol === 'aparte' ? 'que va aparte' : 'en subsidio'}: ${cadena(d.titulo)}`, campos: campos(d, ['estrategia', i, 'defensas', j], DE_LA_DEFENSA) }),
    );
    ((paso.opciones as Objeto[]) ?? []).forEach((o, j) => grupos.push({ titulo: `Opción: ${cadena(o.titulo)}`, campos: campos(o, ['estrategia', i, 'opciones', j], DE_LA_OPCION) }));
  });
  (p.contraargumentos ?? []).forEach((c, i) =>
    grupos.push({ titulo: 'Lo que va a decir la otra parte', campos: campos(c as unknown as Objeto, ['contraargumentos', i], [['argumento', 'qué va a decir'], ['respuesta', 'cómo cubrirlo']]) }),
  );
  const riesgos = (p.riesgos ?? []).flatMap((r, i) => (cadena(r) ? [{ ruta: ['riesgos', i], que: 'riesgo', texto: cadena(r) }] : []));
  if (riesgos.length) grupos.push({ titulo: 'Riesgos', campos: riesgos });
  return grupos;
}

const camposDe = (p: PartesDelAnalisis) => gruposDe(p).flatMap((g) => g.campos);

/** Un campo por renglón: el renglón de un cambio es el lugar en esta lista. */
export const textoDelAnalisis = (p: PartesDelAnalisis) =>
  camposDe(p)
    .map((c) => c.texto)
    .join('\n');

/** El análisis como lo lee la IA. */
export function analisisNumerado(p: PartesDelAnalisis): string {
  const numeros = parrafosDe(textoDelAnalisis(p)).map((x) => x.numero);
  let i = 0;
  return gruposDe(p)
    .map((g) => [`## ${g.titulo}`, ...g.campos.map((c) => `[P${numeros[i++]}] (${c.que}) ${c.texto}`)].join('\n'))
    .join('\n\n');
}

/** Dónde está cada renglón, para mostrarle al abogado qué parte cambia. */
export function lugarEnElAnalisis(p: PartesDelAnalisis, c: Cambio): string | null {
  for (const g of gruposDe(p)) {
    const campo = g.campos.find((x) => x.texto === c.antes);
    if (campo) return campo.ruta[0] === 'riesgos' ? 'Riesgo' : `${g.titulo}, ${campo.que}`;
  }
  return null;
}

/** Los que se pueden hacer: agregar y borrar, solo en los riesgos. */
export function soloLosPosibles(p: PartesDelAnalisis, cambios: Cambio[]): Cambio[] {
  const campos = camposDe(p);
  return cambios.flatMap((c) => {
    if (c.accion !== 'reemplazar' && campos[c.linea]?.ruta[0] !== 'riesgos') return [];
    const etiqueta = `(${campos[c.linea]?.que}) `;
    const texto = cadena(c.texto.startsWith(etiqueta) ? c.texto.slice(etiqueta.length) : c.texto);
    return c.accion !== 'borrar' && (!texto || texto === c.antes) ? [] : [{ ...c, texto }];
  });
}

/** El análisis con el cambio hecho o deshecho, o null si ese lugar ya no está como cuando se propuso. */
export function cambiarAnalisis(p: PartesDelAnalisis, c: Cambio, deshacer = false): PartesDelAnalisis | null {
  const n = structuredClone(p);
  const buscar = (texto: string) => {
    const iguales = camposDe(p).filter((x) => x.texto === texto);
    return iguales[Math.min(c.vez, iguales.length - 1)] ?? null;
  };
  const poner = (campo: Campo | null, texto: string) => {
    if (!campo) return null;
    let x = n as unknown as Record<string | number, unknown>;
    for (const k of campo.ruta.slice(0, -1)) x = x[k] as Record<string | number, unknown>;
    x[campo.ruta[campo.ruta.length - 1]] = texto;
    return n;
  };
  if (c.accion === 'reemplazar') return deshacer ? poner(buscar(c.texto), c.antes) : poner(buscar(c.antes), c.texto);
  const riesgos = [...(n.riesgos ?? [])];
  const donde = (texto: string) => riesgos.findIndex((r) => cadena(r) === texto);
  if (c.accion === 'borrar') {
    if (deshacer) riesgos.push(c.antes);
    else if (donde(c.antes) < 0) return null;
    else riesgos.splice(donde(c.antes), 1);
  } else if (deshacer) {
    if (donde(c.texto) < 0) return null;
    riesgos.splice(donde(c.texto), 1);
  } else {
    const i = donde(c.antes);
    riesgos.splice(i < 0 ? riesgos.length : i + 1, 0, c.texto);
  }
  return { ...n, riesgos };
}
