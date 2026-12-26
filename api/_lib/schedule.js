/*
 * When does each reminder ring? Pure functions, no network.
 * A reminder: { id, title, text, time: 'HH:MM', days: [1..7, 1 = Monday], start: 'YYYY-MM-DD', url },
 * optionally with a last day `end`
 */
const DAY = 86_400_000;
const HOUR = 3_600_000;
/** The queue keeps a message for at most 7 days, so longer waits are cut into steps. */
export const MAX_WAIT = 6 * DAY;

const formats = new Map();
function local(ms, tz) {
  let f = formats.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    formats.set(tz, f);
  }
  return Object.fromEntries(f.formatToParts(ms).map((p) => [p.type, Number(p.value)]));
}
const offset = (ms, tz) => {
  const p = local(ms, tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
};
/** The moment a wall clock in tz shows this date and time. */
function instant(dayMs, time, tz) {
  const [h, m] = time.split(':').map(Number);
  const wall = dayMs + h * HOUR + m * 60_000;
  const guess = wall - offset(wall, tz);
  return wall - offset(guess, tz);
}
const localDay = (ms, tz) => {
  const p = local(ms, tz);
  return Date.UTC(p.year, p.month - 1, p.day);
};
const rings = (r, dayMs) => dayMs >= Date.parse(`${r.start}T00:00:00Z`) && (!r.end || dayMs <= Date.parse(`${r.end}T00:00:00Z`)) && r.days.includes(new Date(dayMs).getUTCDay() || 7);

function nextOf(r, tz, after) {
  const first = Math.max(localDay(after, tz), Date.parse(`${r.start}T00:00:00Z`));
  for (let i = 0; i <= 7; i++) {
    const day = first + i * DAY;
    if (!rings(r, day)) continue;
    const at = instant(day, r.time, tz);
    if (at > after) return at;
  }
  return null;
}

/** The first moment after `after` at which something rings, or null. */
export function nextAt(reminders, tz, after) {
  const times = reminders.map((r) => nextOf(r, tz, after)).filter((t) => t !== null);
  return times.length ? Math.min(...times) : null;
}

export function dueAt(reminders, tz, at) {
  const day = localDay(at, tz);
  return reminders.filter((r) => rings(r, day) && instant(day, r.time, tz) === at);
}
