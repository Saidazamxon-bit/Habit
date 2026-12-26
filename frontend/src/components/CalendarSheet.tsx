import { useState } from 'react';
import { saveNotifications } from '../services/actions';
import { confirmAdded, forgetStale, sendTest, sendToCalendar, useCalendar } from '../services/calendar';
import { isIOS } from '../services/push';
import { useData } from '../services/store';
import { toast } from '../services/toast';
import type { Reminder as CalendarReminder } from '../utils/calendar';
import { Reminder } from './ReminderCard';
import { Sheet } from './Sheet';
import { Button, Switch } from './ui';

/** Reminders of the local version: they ring from the phone's own calendar. */
export default function CalendarSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Eslatmalar">
      <Body />
    </Sheet>
  );
}

const STEPS = isIOS
  ? ['“Fayllarga saqlash” (Save to Files) ni tanlang va saqlang.', '“Fayllar” (Files) ilovasida saqlangan faylni bosib oching.', '“Hammasini qo‘shish” (Add All) ni bosing.']
  : ['Yuklab olingan faylni oching.', 'Taqvim ilovasini tanlang va saqlang.'];

function Body() {
  const s = useData((d) => d.notifications);
  const habits = useData((d) => d.habits);
  const { all, pending, unconfirmed, stale } = useCalendar();
  const [busy, setBusy] = useState(false);
  const withReminder = habits.filter((h) => h.is_active && h.reminder_enabled).length;

  const waiting = pending.length === 0 && unconfirmed.length > 0;

  const send = async (list: CalendarReminder[] | 'test') => {
    setBusy(true);
    try {
      if (await (list === 'test' ? sendTest() : sendToCalendar(list))) toast('Endi faylni ochib, taqvimga qo‘shing.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Xatolik yuz berdi.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h3 className="text-[16px] font-semibold">{pending.length ? `${pending.length} ta eslatma taqvimga qo‘shilmagan` : waiting ? 'Oxirgi qadam qoldi' : all.length ? 'Eslatmalar taqvimda' : 'Eslatma yo‘q'}</h3>
        <p className="mt-1.5 text-[14px] leading-relaxed text-sub">
          {waiting ? 'Fayl saqlangan bo‘lsa ham, uni ochib taqvimga qo‘shmaguningizcha signal kelmaydi.' : 'Eslatmalar telefoningiz taqvimi orqali keladi: ilova yopiq bo‘lsa ham, internetsiz ham.'}
        </p>
        {all.length > 0 && (
          <>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-[14px] leading-relaxed text-sub">
              {STEPS.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
            <div className="mt-4 space-y-2.5">
              {waiting && <Button onClick={confirmAdded}>Taqvimga qo‘shdim</Button>}
              {pending.length > 0 ? (
                <Button busy={busy} onClick={() => void send(pending)}>Taqvimga qo‘shish</Button>
              ) : (
                <Button variant="secondary" busy={busy} onClick={() => void send(all)}>Qayta yuborish</Button>
              )}
            </div>
          </>
        )}
      </div>

      <div className="card p-5">
        <h3 className="text-[16px] font-semibold">Signal kelishini tekshirish</h3>
        <p className="mt-1.5 text-[14px] leading-relaxed text-sub">
          5 daqiqadan keyin bir marta chaladigan sinov signali. Uni ham yuqoridagi qadamlar bilan qo‘shasiz.
          {isIOS && ' Kelmasa, telefon Sozlamalarida Taqvim (Calendar) uchun bildirishnomalarni yoqing.'}
        </p>
        <div className="mt-4">
          <Button variant="secondary" busy={busy} onClick={() => void send('test')}>Sinov signali</Button>
        </div>
      </div>

      {stale.length > 0 && (
        <div className="card p-5">
          <h3 className="text-[16px] font-semibold">Taqvimdan o‘chiring</h3>
          <p className="mt-1.5 text-[14px] leading-relaxed text-sub">Bular o‘zgargan yoki o‘chirilgan. Taqvimda ochib, takrorlanuvchi tadbirni butunlay o‘chiring, aks holda signal berishda davom etadi.</p>
          <ul className="mt-3 space-y-1 text-[15px]">
            {stale.map((r) => (
              <li key={r.sig} className="break-words">
                HABIT: {r.title} · {r.time}
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <Button variant="secondary" onClick={() => forgetStale(stale)}>O‘chirdim</Button>
          </div>
        </div>
      )}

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
            {withReminder ? `${withReminder} ta odatda eslatma bor.` : 'Hozircha hech bir odatda eslatma yo‘q.'} Vaqti har bir odatning o‘zida sozlanadi.
          </p>
        </div>
        <Switch label="Odat eslatmalari" checked={s.habits_enabled} onChange={(habits_enabled) => saveNotifications({ habits_enabled })} />
      </div>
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
    </div>
  );
}
