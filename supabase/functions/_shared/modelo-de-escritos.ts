/**
 * Con qué modelo se redacta cada escrito. Sonnet en los que se compararon a
 * ciegas con Opus y quedaron igual de bien (decisión de Pablo del 30/12/2026).
 * Los demás, como las demandas y los recursos, siguen con Opus.
 */
const CON_SONNET = ['contestacion-demanda', 'carta-documento', 'nota'];

export const modeloDelEscrito = (tipo: string) => (CON_SONNET.includes(tipo) ? 'claude-sonnet-5-6' : 'claude-opus-5-5');
