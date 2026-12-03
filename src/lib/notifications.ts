import type { Settings } from '../types';

type N = typeof import('expo-notifications');
let cached: N | null | undefined;
/** Chargé à la demande : sans le module (build de diagnostic), les notifications sont simplement inactives. */
function notif(): N | null {
  if (cached === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cached = require('expo-notifications') as N;
    } catch {
      cached = null;
    }
  }
  return cached;
}

/**
 * Notifications locales uniquement (programmées sur l'iPhone, sans serveur) :
 * elles marchent avec un compte Apple gratuit.
 * iOS ne laisse pas une app tourner à heure fixe en arrière-plan : la notification
 * reprend le dernier état calculé, et le bilan complet se lance à l'ouverture.
 */

const DAILY_ID = 'bilan-du-soir';

export function initNotifications(): void {
  const Notifications = notif();
  if (!Notifications) return;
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
  const Notifications = notif();
  if (!Notifications) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** (Re)programme la notification quotidienne avec un aperçu du dernier bilan. */
export async function scheduleDaily(settings: Settings, teaser?: string): Promise<boolean> {
  const Notifications = notif();
  if (!Notifications) return false;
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
