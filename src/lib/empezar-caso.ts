// Empezar un caso: abre el recorrido en la entrevista.
import { router } from 'expo-router';

import { actualizarConsulta, consultaDelCaso, crearConsultaParaAnalizar, consultaSinEmpezar } from './datos';

/** Hasta que se validen los problemas, el caso no tiene nombre propio. */
export const TITULO_PROVISORIO = 'Caso nuevo';

/** Una consulta sin nada cargado, donde van la entrevista o lo que mandó el cliente. */
export const consultaVacia = async (clienteId: string, casoId: string | null = null): Promise<string> =>
  (await consultaSinEmpezar(clienteId, casoId, TITULO_PROVISORIO)) ??
  (await crearConsultaParaAnalizar({ cliente_id: clienteId, caso_id: casoId, titulo: TITULO_PROVISORIO, relato: null })).id;

/** Si quedó uno abierto sin nada cargado se usa ese, para no dejar vacíos en la lista. */
export async function empezarCaso(clienteId: string, casoId: string | null = null, reemplazar = false): Promise<void> {
  const id = await consultaVacia(clienteId, casoId);
  const destino = { pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId: id } } as const;
  if (reemplazar) router.replace(destino);
  else router.push(destino);
}

/**
 * Analiza un caso que ya está abierto. Si ya tenía su análisis sigue en ese, y
 * si no, abre uno. `hechos` es lo que la app ya sabe (la cédula recién agendada):
 * se suma al relato una sola vez, sin tocar lo que escribió el abogado.
 */
export async function analizarElCaso(clienteId: string, casoId: string, hechos: string | null = null): Promise<void> {
  const ya = await consultaDelCaso(casoId);
  let id = ya?.id;
  if (!ya) {
    id = (await crearConsultaParaAnalizar({ cliente_id: clienteId, caso_id: casoId, titulo: TITULO_PROVISORIO, relato: hechos })).id;
  } else if (hechos && !ya.relato?.includes(hechos)) {
    await actualizarConsulta(ya.id, { relato: [ya.relato?.trim(), hechos].filter(Boolean).join('\n\n') });
  }
  // Va siempre a la entrevista: ahí se ve lo que se cargó y se suma lo que falta.
  router.push({ pathname: '/clientes/[clienteId]/consultas/[consultaId]', params: { clienteId, consultaId: id!, ...(hechos ? { paso: '1' } : {}) } }, { withAnchor: true });
}
