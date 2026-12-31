// Cuando la IA guarda la lectura (caché), el uso viene partido: lo que se leyó de
// nuevo, lo que se guardó, que sale más caro, y lo que se aprovechó, que sale mucho
// más barato. `uso_ia` tiene una sola columna de entrada, y con ella se descuentan los
// créditos: acá se pasa todo a la entrada común que cuesta lo mismo.

export type UsoConCache = {
  input_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation?: { ephemeral_1h_input_tokens?: number | null } | null;
};

/** Lo aprovechado cuesta la décima parte en Haiku y la vigésima en Sonnet y Opus (31/12/2026). */
const LEIDO = (modelo: string) => (modelo.includes('haiku') ? 0.1 : 0.05);
const GUARDADO_5_MINUTOS = 1.25;
const GUARDADO_1_HORA = 2;

export function entradaConCache(modelo: string, u: UsoConCache): number {
  const guardado = u.cache_creation_input_tokens ?? 0;
  const unaHora = Math.min(guardado, u.cache_creation?.ephemeral_1h_input_tokens ?? 0);
  return Math.round(u.input_tokens + (guardado - unaHora) * GUARDADO_5_MINUTOS + unaHora * GUARDADO_1_HORA + (u.cache_read_input_tokens ?? 0) * LEIDO(modelo));
}
