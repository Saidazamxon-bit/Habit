import { saveNotifications } from '../services/actions';
import { enablePush, isIOS, pushStatus, usePushStatus } from '../services/push';
import { useData } from '../services/store';
import { toast } from '../services/toast';

/** Turns notifications on the first time a reminder is switched on. Must run directly in the tap. */
export async function askForPush() {
  if (pushStatus() !== 'off') return;
  try {
    if (await enablePush()) {
      saveNotifications({ enabled: true });
      toast('Bildirishnomalar yoqildi');
    }
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Bildirishnomalarni yoqib bo‘lmadi.', 'error');
  }
}

/** Says why a reminder would not arrive; nothing when all is well. */
export function PushHint() {
  const status = usePushStatus();
  const enabled = useData((d) => d.notifications.enabled);
  if (status === 'unknown' || (status === 'on' && enabled)) return null;
  const text =
    status === 'needs-install'
      ? 'iPhone’da bildirishnoma faqat Bosh ekranga o‘rnatilgan ilovada keladi.'
      : status === 'denied'
        ? isIOS ? 'Ruxsat berilmagan: iPhone Sozlamalari → Bildirishnomalar → HABIT ni yoqing.' : 'Brauzer sozlamalarida HABIT uchun bildirishnomalarga ruxsat bering.'
        : status === 'unsupported'
          ? 'Bu qurilma bildirishnomalarni qo‘llab-quvvatlamaydi.'
          : 'Kelishi uchun Sozlamalar → Eslatmalar bo‘limida bildirishnomalarni yoqing.';
  return <p className="mt-3 text-[13px] leading-relaxed text-sub">{text}</p>;
}
