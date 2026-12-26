export class Invalid extends Error {}
const need = (ok) => {
  if (!ok) throw new Invalid('Ma’lumot noto‘g‘ri.');
};
const str = (v, max, min = 0) => {
  need(typeof v === 'string' && v.length >= min && v.length <= max);
  return v;
};

/** Only real push services: the server must not be usable for calling arbitrary addresses. */
const HOSTS = /(^|\.)(push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$|^fcm\.googleapis\.com$/;
export function checkEndpoint(v) {
  str(v, 1000, 1);
  need(URL.canParse(v));
  const u = new URL(v);
  need(u.protocol === 'https:' && u.port === '' && !u.username && HOSTS.test(u.hostname));
  return v;
}

export function check(body) {
  need(body !== null && typeof body === 'object');
  const s = body.subscription;
  need(s && typeof s === 'object' && s.keys && typeof s.keys === 'object');
  const key = (v, max) => {
    need(/^[\w+/=-]+$/.test(str(v, max, 16)));
    return v;
  };
  const subscription = { endpoint: checkEndpoint(s.endpoint), keys: { p256dh: key(s.keys.p256dh, 120), auth: key(s.keys.auth, 40) } };
  const timezone = str(body.timezone, 64, 1);
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
  } catch {
    need(false);
  }
  need(Array.isArray(body.reminders) && body.reminders.length <= 400);
  const reminders = body.reminders.map((r) => {
    need(r !== null && typeof r === 'object');
    need(/^([01]\d|2[0-3]):[0-5]\d$/.test(str(r.time, 5)));
    need(Array.isArray(r.days) && r.days.length > 0 && r.days.length <= 7 && r.days.every((d) => Number.isInteger(d) && d >= 1 && d <= 7));
    need(/^\d{4}-\d\d-\d\d$/.test(str(r.start, 10)) && !Number.isNaN(Date.parse(`${r.start}T00:00:00Z`)));
    const end = r.end === undefined ? {} : { end: str(r.end, 10) };
    need(!end.end || (/^\d{4}-\d\d-\d\d$/.test(end.end) && !Number.isNaN(Date.parse(`${end.end}T00:00:00Z`))));
    need(/^\/(?!\/)/.test(str(r.url, 200, 1)));
    return { id: str(r.id, 64, 1), title: str(r.title, 120, 1), text: str(r.text, 200), time: r.time, days: r.days, start: r.start, ...end, url: r.url };
  });
  return { subscription, timezone, reminders };
}
