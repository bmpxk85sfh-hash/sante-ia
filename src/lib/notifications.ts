import * as Notifications from 'expo-notifications';
import type { Settings } from '../types';

/**
 * Notifications locales uniquement (programmées sur l'iPhone, sans serveur) :
 * elles marchent avec un compte Apple gratuit.
 * iOS ne laisse pas une app tourner à heure fixe en arrière-plan : la notification
 * reprend le dernier état calculé, et le bilan complet se lance à l'ouverture.
 */

const DAILY_ID = 'bilan-du-soir';

export function initNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** (Re)programme la notification quotidienne avec un aperçu du dernier bilan. */
export async function scheduleDaily(settings: Settings, teaser?: string): Promise<boolean> {
  await Notifications.cancelScheduledNotificationAsync(DAILY_ID).catch(() => {});
  if (!settings.notifEnabled) return false;
  if (!(await ensurePermission())) return false;
  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_ID,
    content: {
      title: 'Ton bilan du soir',
      body: teaser ?? 'Ouvre Santé IA pour voir ton analyse sommeil + activité.',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: settings.notifHour,
      minute: settings.notifMinute,
    },
  });
  return true;
}
