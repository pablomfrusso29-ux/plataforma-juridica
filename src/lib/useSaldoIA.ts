// El saldo de créditos que ven el contador, el aviso y la pantalla de compra. Es
// uno solo para toda la app. Lo gastado sale de `uso_ia`; el plan elegido y las
// compras de prueba quedan solo en este dispositivo, sin tocar la base.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { calcularSaldo, hayQueAvisar, INICIO_CONTADOR, planDe, PLANES, type Compra, type Gasto, type IdPlan, type Saldo, type UsoIA } from './saldoIA';
import { supabase } from './supabase';

/** Solo en la copia de prueba, hasta que se decidan los precios. */
export const CON_CREDITOS = !!process.env.EXPO_PUBLIC_COPIA;

type Prueba = { plan: IdPlan; compras: Compra[]; desde: string; soloSiQuedanPocos: boolean };
const PRUEBA_INICIAL: Prueba = { plan: 'profesional', compras: [], desde: INICIO_CONTADOR, soloSiQuedanPocos: false };

export type AvisoDeGasto = { gasto: Gasto; saldo: Saldo; responder: (sigue: boolean) => void };
export type EstadoSaldo = { userId: string | null; prueba: Prueba; usos: UsoIA[]; saldo: Saldo | null; aviso: AvisoDeGasto | null };
const VACIO: EstadoSaldo = { userId: null, prueba: PRUEBA_INICIAL, usos: [], saldo: null, aviso: null };

let estado = VACIO;
const oyentes = new Set<() => void>();
function poner(cambios: Partial<EstadoSaldo>) {
  estado = { ...estado, ...cambios };
  oyentes.forEach((f) => f());
}
const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => void oyentes.delete(f);
};

export const useSaldoIA = () => useSyncExternalStore(suscribir, () => estado, () => estado);

const claveDe = (userId: string) => `creditos-de-prueba-${userId}`;

async function leerPrueba(userId: string): Promise<Prueba> {
  try {
    const x = JSON.parse((await AsyncStorage.getItem(claveDe(userId))) ?? '{}') as Partial<Prueba>;
    return {
      plan: PLANES.some((p) => p.id === x.plan) ? x.plan! : PRUEBA_INICIAL.plan,
      compras: Array.isArray(x.compras) ? x.compras : [],
      desde: typeof x.desde === 'string' ? x.desde : INICIO_CONTADOR,
      soloSiQuedanPocos: x.soloSiQuedanPocos === true,
    };
  } catch {
    return PRUEBA_INICIAL;
  }
}

const POR_PAGINA = 1000;
async function leerUsos(userId: string): Promise<UsoIA[]> {
  const todos: UsoIA[] = [];
  for (let i = 0; ; i += POR_PAGINA) {
    const { data, error } = await supabase
      .from('uso_ia')
      .select('created_at, tipo, cantidad, modelo, tokens_entrada, tokens_salida, busquedas_web')
      .eq('user_id', userId)
      .gte('created_at', INICIO_CONTADOR)
      .order('id')
      .range(i, i + POR_PAGINA - 1);
    if (error) throw new Error(error.message);
    todos.push(...(data as UsoIA[]));
    if (data.length < POR_PAGINA) return todos;
  }
}

const saldoDe = (usos: UsoIA[], p: Prueba) => calcularSaldo({ usos, compras: p.compras, cupo: planDe(p.plan).creditos, desde: p.desde, ahora: new Date().toISOString() });

let pedido = 0;
/** Vuelve a leer lo gastado. Si falla, queda lo último que se supo. */
export async function refrescarSaldo(userId: string | null = estado.userId): Promise<void> {
  if (!CON_CREDITOS || !userId) return;
  const este = ++pedido;
  // Con otra cuenta no se muestra ni un momento el saldo de la anterior.
  if (estado.userId !== userId) poner({ ...VACIO, userId, prueba: await leerPrueba(userId) });
  try {
    const usos = await leerUsos(userId);
    if (este === pedido && estado.userId === userId) poner({ usos, saldo: saldoDe(usos, estado.prueba) });
  } catch (e) {
    console.warn('No se pudo leer el saldo de créditos', e);
  }
}

export function cambiarPrueba(cambios: Partial<Prueba>) {
  if (!estado.userId) return;
  const prueba = { ...estado.prueba, ...cambios };
  poner({ prueba, ...(estado.saldo ? { saldo: saldoDe(estado.usos, prueba) } : {}) });
  AsyncStorage.setItem(claveDe(estado.userId), JSON.stringify(prueba)).catch(() => {});
}

export const sumarDePrueba = (creditos: number) => cambiarPrueba({ compras: [...estado.prueba.compras, { creditos, fecha: new Date().toISOString() }] });

export const empezarDeNuevo = () => cambiarPrueba({ compras: [], desde: new Date().toISOString() });

/**
 * Antes de cada trabajo con IA: true si se puede empezar. Muestra el aviso solo
 * si hace falta. Si no se sabe el saldo, no frena el trabajo.
 */
export async function confirmarGasto(gasto: Gasto): Promise<boolean> {
  if (!CON_CREDITOS || !estado.saldo) return true;
  await refrescarSaldo();
  const { saldo, prueba } = estado;
  if (!saldo || !hayQueAvisar(saldo, gasto, prueba.soloSiQuedanPocos)) return true;
  estado.aviso?.responder(false);
  return new Promise((resolver) => {
    poner({
      aviso: {
        gasto,
        saldo,
        responder: (sigue) => {
          poner({ aviso: null });
          resolver(sigue);
        },
      },
    });
  });
}
