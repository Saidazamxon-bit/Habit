import { useState } from 'react';
import { saveHabit, saveNotifications } from '../services/actions';
import { api } from '../services/api';
import { BACKEND } from '../services/config';
import { disablePush, enablePush, isIOS, usePushStatus } from '../services/push';
import { sendReminders, testReminder, useReminderSync } from '../services/reminders';
import { useData } from '../services/store';
import { toast } from '../services/toast';
import { PrayerNotify } from './PrayerSheet';
import { OwnReminders } from './OwnReminders';
import { Reminder } from './ReminderCard';
import { Sheet } from './Sheet';
import { Button, Switch } from './ui';

interface Props {
  open: boolean;
  onClose: () => void;
  onInstall: () => void;
}

export default function NotificationSheet({ open, onClose, onInstall }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="Bildirishnomalar">
      <Body onInstall={onInstall} />
    </Sheet>
  );
}

function Body({ onInstall }: { onInstall: () => void }) {
  const s = useData((d) => d.notifications);
  const habits = useData((d) => d.habits);
  const status = usePushStatus();
  const sync = useReminderSync();
  const [busy, setBusy] = useState(false);
  const on = status === 'on' && s.enabled;
  const active = habits.filter((h) => h.is_active);
  const withReminder = active.filter((h) => h.reminder_enabled).length;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Xatolik yuz berdi.', 'error');
    } finally {
      setBusy(false);
    }
  };
  const toggle = (next: boolean) =>
    run(async () => {
      if (!next) {
        saveNotifications({ enabled: false });
        await disablePush();
      } else if (await enablePush()) {
        saveNotifications({ enabled: true });
        if (!BACKEND) await sendReminders();
        toast('Bildirishnomalar yoqildi');
      } else {
        toast('Bildirishnomalarga ruxsat berilmadi.', 'error');
      }
    });

  if (status === 'needs-install') {
    return (
      <Notice title="Avval HABIT’ni o‘rnating" text="iPhone’da bildirishnomalar faqat Bosh ekranga qo‘shilgan ilovada ishlaydi (iOS 16.4 va undan yangi). O‘rnating, ilovani Bosh ekrandan oching va shu yerga qayting.">
        <Button onClick={onInstall}>O‘rnatish yo‘riqnomasi</Button>
      </Notice>
    );
  }
  if (status === 'unsupported') {
    return (
      <Notice
        title="Bu qurilmada ishlamaydi"
        text={isIOS ? 'Bildirishnomalar uchun iOS 16.4 yoki undan yangi versiya kerak. Sozlamalar → Umumiy → Dasturiy yangilanish orqali yangilang.' : 'Brauzeringiz bildirishnomalarni qo‘llab-quvvatlamaydi. Chrome, Edge yoki Firefox’ning yangi versiyasidan foydalaning.'}
      />
    );
  }

  return (
    <div className="space-y-4">
      {status === 'denied' ? (
        <Notice
          title="Ruxsat berilmagan"
          text={isIOS ? 'iPhone Sozlamalar → Bildirishnomalar → HABIT bo‘limini ochib, bildirishnomalarga ruxsat bering, so‘ng ilovani qayta oching.' : 'Brauzerning sayt sozlamalarida HABIT uchun bildirishnomalarga ruxsat bering va sahifani yangilang.'}
        />
      ) : (
        <div className="card px-4">
          <div className="flex min-h-16 items-center justify-between gap-4">
            <div>
              <p className="text-[16px] font-medium">Bildirishnomalar</p>
              <p className="text-[13px] text-sub">{on && !BACKEND && sync !== 'saved' ? (sync === 'saving' ? 'Saqlanmoqda…' : 'Internet kutilmoqda: o‘zgarishlar hali yuborilmadi') : on ? 'Bu qurilmada yoqilgan' : s.enabled ? 'Bu qurilmada yoqilmagan' : 'O‘chirilgan'}</p>
            </div>
            <Switch label="Bildirishnomalar" checked={on} disabled={busy} onChange={toggle} />
          </div>
        </div>
      )}

      {on && (
        <Button
          variant="secondary"
          busy={busy}
          onClick={() =>
            run(async () => {
              await (BACKEND ? api('POST', '/push/test') : testReminder());
              toast('Sinov bildirishnomasi yuborildi');
            })
          }
        >
          Sinab ko‘rish
        </Button>
      )}

      <fieldset disabled={!on} className={`space-y-4 transition-opacity ${on ? '' : 'opacity-45'}`}>
        {!BACKEND && <OwnReminders />}
        {!BACKEND && <PrayerNotify />}
        {!BACKEND && <h3 className="px-1 pt-1 text-[13px] font-medium text-sub">Kunlik va odatlar</h3>}
        <Reminder
          title="Ertalabki eslatma"
          text="Kunni reja bilan boshlang"
          enabled={s.morning_enabled}
          time={s.morning_time}
          days={s.morning_weekdays}
          onEnabled={(morning_enabled) => saveNotifications({ morning_enabled })}
          onTime={(morning_time) => saveNotifications({ morning_time })}
          onDays={(morning_weekdays) => saveNotifications({ morning_weekdays })}
        />
        <div className="card flex min-h-16 items-center justify-between gap-4 px-4 py-3">
          <div>
            <p className="text-[15px] font-medium">Odat eslatmalari</p>
            <p className="text-[13px] text-sub">
              {withReminder ? `${withReminder} ta odatda eslatma bor.` : 'Hozircha hech bir odatda eslatma yo‘q.'} {BACKEND ? 'Vaqti har bir odatning o‘zida sozlanadi.' : 'Pastdan keraklisini yoqing.'}
            </p>
          </div>
          <Switch label="Odat eslatmalari" checked={s.habits_enabled} onChange={(habits_enabled) => saveNotifications({ habits_enabled })} />
        </div>
        {!BACKEND &&
          s.habits_enabled &&
          active.map((h) => (
            <Reminder
              key={h.id}
              title={h.title}
              text="Odat"
              enabled={h.reminder_enabled}
              time={h.reminder_time}
              days={h.reminder_weekdays}
              onEnabled={(reminder_enabled) => saveHabit({ ...h, reminder_enabled })}
              onTime={(reminder_time) => saveHabit({ ...h, reminder_time })}
              onDays={(reminder_weekdays) => saveHabit({ ...h, reminder_weekdays })}
            />
          ))}
        <Reminder
          title="Kechki xulosa"
          text="Kun natijasini tekshiring"
          enabled={s.evening_enabled}
          time={s.evening_time}
          days={s.evening_weekdays}
          onEnabled={(evening_enabled) => saveNotifications({ evening_enabled })}
          onTime={(evening_time) => saveNotifications({ evening_time })}
          onDays={(evening_weekdays) => saveNotifications({ evening_weekdays })}
        />
      </fieldset>
    </div>
  );
}

function Notice({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="card p-5">
      <h3 className="text-[16px] font-semibold">{title}</h3>
      <p className="mt-1.5 text-[14px] leading-relaxed text-sub">{text}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
