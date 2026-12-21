/** Minúsculas y sin tildes, para buscar sin importar cómo se escribió. */
export function normalizar(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
