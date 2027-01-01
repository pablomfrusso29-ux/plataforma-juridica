// Cuánto cuesta la IA de toda la app, para el panel de administración. La base
// manda los consumos ya sumados por grupo y acá se pasan a dólares, con los
// mismos precios que el contador de créditos.
import { dolaresDe } from './saldoIA';

export type GrupoDeUso = {
  tipo: string;
  modelo: string | null;
  /** Cada pedido pasó los 100.000 tokens de entrada: en Haiku cambia el precio. */
  largo: boolean;
  pedidos: number;
  /** Minutos, si es audio. */
  cantidad: number;
  entrada: number;
  salida: number;
  busquedas: number;
};
export type UsoDelMes = GrupoDeUso & { mes: string };
export type UsoDeCuenta = GrupoDeUso & { cuenta: string; plan: string };

export type Renglon = { nombre: string; dolares: number; pedidos: number };

export const costoDe = (g: GrupoDeUso): number =>
  dolaresDe({ tipo: g.tipo, cantidad: g.cantidad, modelo: g.modelo, tokens_entrada: g.entrada, tokens_salida: g.salida, busquedas_web: g.busquedas }, g.largo);

function sumarPor<T extends GrupoDeUso>(grupos: T[], nombre: (g: T) => string): Renglon[] {
  const filas = new Map<string, Renglon>();
  for (const g of grupos) {
    const n = nombre(g);
    const f = filas.get(n) ?? { nombre: n, dolares: 0, pedidos: 0 };
    f.dolares += costoDe(g);
    f.pedidos += g.pedidos;
    filas.set(n, f);
  }
  return [...filas.values()].sort((a, b) => b.dolares - a.dolares);
}

const TIPOS: Record<string, string> = {
  analisis: 'Análisis y escritos',
  fuentes: 'Búsqueda de normas y fallos',
  resumen: 'Resúmenes de entrevistas',
  cedula: 'Cédulas y proveídos',
  audio: 'Transcripción de audio',
};

/** «claude-sonnet-5-6» → «Sonnet 5.6» */
export function nombreDelModelo(modelo: string | null): string {
  if (!modelo) return 'Sin dato';
  const m = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/.exec(modelo);
  if (m) return `${m[1].charAt(0).toUpperCase()}${m[1].slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ''}`;
  return modelo.startsWith('deepgram') ? 'Deepgram (audio)' : modelo;
}

export const porTrabajo = (g: GrupoDeUso[]) => sumarPor(g, (x) => TIPOS[x.tipo] ?? x.tipo);
export const porModelo = (g: GrupoDeUso[]) => sumarPor(g, (x) => nombreDelModelo(x.modelo));
export const porCuenta = (g: UsoDeCuenta[]) => sumarPor(g, (x) => x.cuenta);
export const totalDe = (g: GrupoDeUso[]) => g.reduce((s, x) => s + costoDe(x), 0);

/** Los últimos meses hasta `hoy` (2027-01), del más viejo al más nuevo, desde el primero con uso. */
export function meses(uso: UsoDelMes[], hoy: string): string[] {
  const primero = uso.map((u) => u.mes).sort()[0] ?? hoy;
  const lista: string[] = [];
  let [a, m] = primero.split('-').map(Number);
  for (let mes = primero; mes <= hoy && lista.length < 12; mes = `${a}-${String(m).padStart(2, '0')}`) {
    lista.push(mes);
    if (++m > 12) [a, m] = [a + 1, 1];
  }
  return lista;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** «2027-01» → «Enero 2027» */
export function nombreDelMes(mes: string): string {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1].charAt(0).toUpperCase()}${MESES[m - 1].slice(1)} ${a}`;
}

/** US$ con centavos hasta cien; después, enteros. Lo que no llega a un centavo se dice. */
export function dolares(n: number): string {
  if (n > 0 && n < 0.01) return 'menos de US$ 0,01';
  const d = n > 0 && n < 100 ? 2 : 0;
  return `US$ ${n.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
}
