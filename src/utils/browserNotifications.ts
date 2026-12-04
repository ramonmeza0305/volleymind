import type { CoachNotificationItem } from '../types/volleymind';

export type BrowserNotificationState = NotificationPermission | 'unsupported';

export function getBrowserNotificationPermission(): BrowserNotificationState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export function showCoachBrowserNotification(
  item: CoachNotificationItem,
  onClick?: () => void
): void {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return;
  }
  if (Notification.permission !== 'granted') {
    return;
  }

  try {
    const notification = new Notification(item.titulo, {
      body: item.detalle,
      icon: '/pwa-192x192.png',
      tag: item.id,
    });
    notification.onclick = () => {
      try {
        window.focus();
        notification.close();
      } catch {
        // Ignore focus errors in restricted frames
      }
      onClick?.();
    };
  } catch {
    // Some embedded contexts restrict direct Notification construction
  }
}
