// Avisos de vencimientos en el teléfono (notificaciones locales). No pasan
// por ningún servidor: se programan en el propio teléfono cada vez que se
// abre la agenda.
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import { planDeAvisos, type CaducidadParaAviso, type VencimientoParaAviso } from './plan';

export * from './plan';

export const avisosDisponibles = true;
export const calendarioDisponible = false;

const CANAL = 'vencimientos';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function prepararCanal() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL, {
      name: 'Vencimientos',
      description: 'Avisos la víspera y el día de cada vencimiento',
      importance: AndroidImportance.HIGH,
    });
  }
}

export type EstadoAvisos = 'activos' | 'denegados' | 'sin_pedir' | 'no_disponible';

export async function estadoAvisos(): Promise<EstadoAvisos> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted || p.ios?.status === IosAuthorizationStatus.PROVISIONAL) return 'activos';
  return p.canAskAgain ? 'sin_pedir' : 'denegados';
}

/** Pide permiso (si hace falta). Devuelve si quedaron activos. */
export async function activarAvisos(): Promise<boolean> {
  await prepararCanal();
  const actual = await Notifications.getPermissionsAsync();
  if (actual.granted) return true;
  const r = await Notifications.requestPermissionsAsync();
  return r.granted;
}

/** Reprograma todos los avisos según la agenda. Si no hay permiso, no hace nada. */
export async function sincronizarAvisos(vencimientos: VencimientoParaAviso[], caducidades: CaducidadParaAviso[]): Promise<number> {
  if ((await estadoAvisos()) !== 'activos') return 0;
  await prepararCanal();
  await Notifications.cancelAllScheduledNotificationsAsync();
  const plan = planDeAvisos(vencimientos, new Date(), caducidades);
  for (const a of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: a.id,
      content: { title: a.titulo, body: a.cuerpo, data: { ruta: '/' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: a.cuando, channelId: CANAL },
    });
  }
  return plan.length;
}

export async function descargarCalendario(): Promise<boolean> {
  return false;
}
