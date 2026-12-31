import { router } from 'expo-router';

import type { JuicioSeguido } from '@/lib/seguimiento';

const ruta = (j: JuicioSeguido) => ({ clienteId: j.casos.cliente_id, casoId: j.casos.id, id: j.id });

/** Es la misma ficha que se abre desde Clientes. */
export const irALaFicha = (j: JuicioSeguido) =>
  router.push({ pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]', params: ruta(j) }, { withAnchor: true });

export const irAlEscrito = (j: JuicioSeguido, modelo: 'impulsa-proceso' | 'pide-caducidad' | 'pronto-despacho') =>
  router.push(
    { pathname: '/clientes/[clienteId]/casos/[casoId]/expedientes/[id]/escritos/[escritoId]', params: { ...ruta(j), escritoId: 'nuevo', modelo } },
    { withAnchor: true },
  );
