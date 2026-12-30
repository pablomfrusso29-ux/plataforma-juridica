// La única forma de empezar un caso: abre el recorrido en la entrevista.
import { router } from 'expo-router';

import { crearConsultaParaAnalizar, consultaSinEmpezar } from './datos';

/** Hasta que se validen los problemas, el caso no tiene nombre propio. */
export const TITULO_PROVISORIO = 'Caso nuevo';

/** Si quedó uno abierto sin nada cargado se usa ese, para no dejar vacíos en la lista. */
export async function empezarCaso(clienteId: string, casoId: string | null = null, reemplazar = false): Promise<void> {
  const id =
    (await consultaSinEmpezar(clienteId, casoId, TITULO_PROVISORIO)) ??
    (await crearConsultaParaAnalizar({ cliente_id: clienteId, caso_id: casoId, titulo: TITULO_PROVISORIO, relato: null })).id;
  const destino = { pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId: id } } as const;
  if (reemplazar) router.replace(destino);
  else router.push(destino);
}
