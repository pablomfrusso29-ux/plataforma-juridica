/**
 * Los datos de quien presta el servicio, para la política de privacidad y los
 * términos de uso. Los pasa Pablo. Se ven en páginas públicas, y este repositorio
 * también es público: se cargan cuando él confirma cuáles quiere mostrar.
 */
export const RESPONSABLE: Record<'nombre' | 'cuit' | 'domicilio' | 'correo', string | null> = {
  nombre: null,
  cuit: null,
  domicilio: null,
  correo: null,
};

/** Cambia cuando cambia el texto: es lo que queda anotado al aceptarlos. */
export const VERSION_LEGAL = '2026-12-30';

/**
 * Pasa a true cuando los dos textos no tienen ninguna marca «[completar: …]» y
 * los revisó un especialista.
 */
const TEXTOS_REVISADOS = false;

/** Mientras no estén listos, las dos páginas salen como borrador y al crear la cuenta no se pide aceptarlas. */
export const textosListos = TEXTOS_REVISADOS && Object.values(RESPONSABLE).every(Boolean);

const NOMBRE = { nombre: 'nombre o razón social', cuit: 'CUIT', domicilio: 'domicilio', correo: 'correo de contacto' };
export const dato = (d: keyof typeof RESPONSABLE) => RESPONSABLE[d] ?? `[completar: ${NOMBRE[d]}]`;
