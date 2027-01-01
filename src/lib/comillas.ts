// Los escritos salen con comillas rectas (""), como las prefiere el estudio. La
// Biblioteca y la interfaz siguen con las angulares, y lo presentado no se toca.
export const comillasRectas = (t: string) => t.replace(/[«»“”]/g, '"');
