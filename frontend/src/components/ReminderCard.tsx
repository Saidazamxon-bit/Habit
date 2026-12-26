import type { Weekday } from '../types';
import { TimeField } from './pickers';
import { Switch, WeekdayPicker } from './ui';

interface ReminderProps {
  title: string;
  text: string;
  enabled: boolean;
  time: string;
  days: Weekday[];
  onEnabled: (v: boolean) => void;
  onTime: (v: string) => void;
  onDays: (v: Weekday[]) => void;
}
export function Reminder({ title, text, enabled, time, days, onEnabled, onTime, onDays }: ReminderProps) {
  return (
    <div className="card px-4">
      <div className="flex min-h-16 items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[15px] font-medium break-words">{title}</p>
          <p className="text-[13px] text-sub">{text}</p>
        </div>
        <Switch label={title} checked={enabled} onChange={onEnabled} />
      </div>
      {enabled && (
        <div className="border-t border-line pb-4">
          <TimeField label="Vaqti" value={time} onChange={onTime} />
          <WeekdayPicker label={`${title}: kunlar`} value={days} onChange={onDays} />
        </div>
      )}
    </div>
  );
}
