import { useEffect, useState } from 'react';
import { nowIn } from '../utils/date';
import { useData } from '../services/store';

/** Today's date and hour in the user's timezone; follows midnight while the app stays open. */
export function useNow() {
  const timezone = useData((d) => d.user.timezone);
  const [now, setNow] = useState(() => nowIn(timezone));
  useEffect(() => {
    const update = () =>
      setNow((old) => {
        const next = nowIn(timezone);
        return next.date === old.date && next.hour === old.hour ? old : next;
      });
    update();
    const timer = setInterval(update, 20_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [timezone]);
  return now;
}
export const useToday = () => useNow().date;
