// Los cambios que propuso la IA en la charla de un escrito: cómo van a quedar y qué
// pasa al aceptarlos o deshacerlos. Nada se guarda acá.
import { aplicarCambio, deshacerCambio, type Cambio } from '../../../supabase/functions/_shared/dialogo';
import { acortarEnElEscrito } from '../citas-cortas';
import { comillasRectas } from '../comillas';
import type { EscritoProblema, FuenteProblema, MensajeDialogo } from '../tipos';

import type { DatosDelEscrito } from './completar';
import type { DatosGuardados } from './datos-guardados';
import { completarEscrito } from './texto-final';

/** La app acorta citas y completa datos en todo el escrito: el cambio se busca y se guarda igual a como se va a ver. */
export function comoQuedaElCambio(c: Cambio, e: Pick<EscritoProblema, 'tipo' | 'titulo'>, citadas: FuenteProblema[], texto: string, cargados: DatosDelEscrito, guardados: DatosGuardados): Cambio {
  return { ...c, antes: comillasRectas(c.antes), texto: completarEscrito(e, acortarEnElEscrito(c, citadas, texto), cargados, guardados).texto };
}

/** Hace o deshace los elegidos. Los que ya no tienen lugar vuelven en `sinLugar`, sin decidir. */
export function resolverCambios(texto: string, m: Pick<MensajeDialogo, 'cambios' | 'decisiones'>, indices: number[], deshacer: boolean, comoQueda: (c: Cambio) => Cambio): { texto: string; decisiones: MensajeDialogo['decisiones']; sinLugar: number[] } {
  const sinLugar: number[] = [];
  const decisiones = { ...m.decisiones };
  // De abajo para arriba: insertar o borrar no corre a los que faltan.
  for (const i of [...indices].sort((a, b) => m.cambios[b].linea - m.cambios[a].linea || Number(m.cambios[b].accion === 'insertar_despues') - Number(m.cambios[a].accion === 'insertar_despues'))) {
    const con = (deshacer ? deshacerCambio : aplicarCambio)(texto, comoQueda(m.cambios[i]));
    if (con === null) {
      sinLugar.push(i);
      continue;
    }
    texto = con;
    if (deshacer) delete decisiones[String(i)];
    else decisiones[String(i)] = 'aceptado';
  }
  return { texto, decisiones, sinLugar };
}
