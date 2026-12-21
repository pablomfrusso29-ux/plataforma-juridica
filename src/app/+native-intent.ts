// Cuando otra app comparte un archivo con esta (por ejemplo, un audio de
// WhatsApp), el sistema abre un enlace con host «expo-sharing». Se lo manda a
// la pantalla que pregunta a qué caso o consulta va.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (new URL(path).hostname === 'expo-sharing') return '/compartido';
  } catch {
    // no es una URL completa: se sigue con la ruta tal cual
  }
  return path;
}
