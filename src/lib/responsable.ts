/**
 * Los datos de quien presta el servicio, para la política de privacidad y los
 * términos de uso. Los pasa Pablo. Se ven en páginas públicas, y este repositorio
 * también es público: confirmó mostrarlos el 30/12/2026.
 */
export const RESPONSABLE: Record<'nombre' | 'cuit' | 'domicilio' | 'correo', string | null> = {
  nombre: 'Pablo Marcelo Federico Russo',
  cuit: '20-24264697-6',
  domicilio: 'Tierra de Vientos 2491, Depto. 2, Ushuaia, Tierra del Fuego',
  correo: 'pablomfrusso29@gmail.com',
};

/** Cambia cuando cambia el texto: es lo que queda anotado al aceptarlos. */
export const VERSION_LEGAL = '2026-12-31';

/**
 * Pasa a true cuando los dos textos no tienen ninguna marca «[completar: …]» y
 * los revisó un especialista.
 */
const TEXTOS_REVISADOS = false;

/** Mientras no estén listos, las dos páginas salen como borrador y al crear la cuenta no se pide aceptarlas. */
export const textosListos = TEXTOS_REVISADOS && Object.values(RESPONSABLE).every(Boolean);

const NOMBRE = { nombre: 'nombre o razón social', cuit: 'CUIT', domicilio: 'domicilio', correo: 'correo de contacto' };
export const dato = (d: keyof typeof RESPONSABLE) => RESPONSABLE[d] ?? `[completar: ${NOMBRE[d]}]`;
