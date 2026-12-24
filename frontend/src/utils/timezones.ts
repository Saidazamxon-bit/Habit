export const TIMEZONES: Record<string, string> = {
  'Asia/Tashkent': 'Toshkent',
  'Asia/Samarkand': 'Samarqand',
  'Asia/Almaty': 'Olmaota',
  'Asia/Bishkek': 'Bishkek',
  'Asia/Dushanbe': 'Dushanbe',
  'Asia/Ashgabat': 'Ashxobod',
  'Asia/Baku': 'Boku',
  'Europe/Moscow': 'Moskva',
  'Europe/Istanbul': 'Istanbul',
  'Asia/Riyadh': 'Ar-Riyod',
  'Asia/Dubai': 'Dubay',
  'Asia/Kolkata': 'Dehli',
  'Asia/Shanghai': 'Pekin',
  'Asia/Seoul': 'Seul',
  'Asia/Tokyo': 'Tokio',
  'Europe/Berlin': 'Berlin',
  'Europe/Warsaw': 'Varshava',
  'Europe/London': 'London',
  'America/New_York': 'Nyu-York',
  'America/Chicago': 'Chikago',
  'America/Los_Angeles': 'Los-Anjeles',
};
export const timezoneName = (tz: string) => TIMEZONES[tz] ?? tz.split('/').at(-1)!.replaceAll('_', ' ');

/** "+05:00" */
export function timezoneOffset(tz: string): string {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')!.value;
  return part === 'GMT' ? '+00:00' : part.slice(3);
}
