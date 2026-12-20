import { VOCES, type Voz } from './tesauro-voces';

export { VOCES, type Voz };

/** Minúsculas y sin tildes, para buscar sin importar cómo se escribió. */
export function normalizar(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

const PORNOMBRE = new Map(VOCES.map((v) => [normalizar(v.voz), v]));

/** La voz del tesauro con ese nombre, o null si no está en el tesauro. */
export function vozDelTesauro(nombre: string): Voz | null {
  return PORNOMBRE.get(normalizar(nombre)) ?? null;
}

/** Voces del tesauro que contienen todas las palabras buscadas (por voz, materia o código). */
export function buscarVoces(texto: string, limite = 8): Voz[] {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [];
  const res: Voz[] = [];
  for (const v of VOCES) {
    const donde = normalizar(`${v.voz} ${v.materia} ${v.codigo}`);
    if (palabras.every((p) => donde.includes(p))) {
      res.push(v);
      if (res.length >= limite) break;
    }
  }
  // Primero las que empiezan con lo buscado.
  const q = normalizar(texto);
  return res.sort((a, b) => Number(normalizar(b.voz).startsWith(q)) - Number(normalizar(a.voz).startsWith(q)));
}
