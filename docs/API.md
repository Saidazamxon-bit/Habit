# HABIT REST API

Asos: `/api`. So‘rov va javoblar JSON (UTF-8). Kirish `habit_session` cookie orqali (HttpOnly, SameSite=Lax, HTTPS’da Secure).

`GET` dan boshqa har bir so‘rovda `X-Habit-Client: web` sarlavhasi shart (CSRF himoyasi).

Xato: `{"error":{"code":"validation","message":"…","fields":{"title":"…"}}}`.
Kodlar: 401 kirilmagan, 403 sarlavha yo‘q, 404 topilmadi yoki boshqaniki, 422 noto‘g‘ri ma’lumot, 429 urinishlar ko‘p, 5xx server. Javobi bo‘lmagan amallar 204 qaytaradi.

`PUT` so‘rovlari idempotent: `id` (UUID) mijozda yaratiladi, yozuv yo‘q bo‘lsa yaratiladi, bor bo‘lsa yangilanadi. Shu sabab oflayn navbat xavfsiz qayta yuboriladi.

| Metod | Manzil | Tana / izoh |
|---|---|---|
| POST | `/auth/register` | `name, email, password, timezone?` → `user` |
| POST | `/auth/login` | `email, password` → `user` |
| POST | `/auth/logout` | `endpoint?` — shu qurilmaning push obunasi ham o‘chadi |
| GET | `/auth/me` | → `user` |
| PUT | `/profile` | `name, email, timezone, password` (parol faqat pochta o‘zgarsa) |
| PUT | `/profile/password` | `current_password, password`; boshqa sessiyalar yopiladi |
| GET | `/sync` | Hammasi: `user, habits, completions, goals, notifications` |
| GET | `/habits` | |
| PUT | `/habits/{id}` | `title, description, icon, color, frequency (daily/weekdays/weekly), weekdays [1–7], weekly_target, target, start_date, schedule_history, is_active, reminder_enabled, reminder_time, reminder_weekdays` |
| PUT | `/habits/order` | `ids: [...]` |
| DELETE | `/habits/{id}` | tarixi bilan |
| PUT | `/habits/{id}/completions/{YYYY-MM-DD}` | `count, target`; `count: 0` — bekor qilish |
| GET | `/goals` | vazifalari bilan |
| PUT, DELETE | `/goals/{id}` | `title, description, category (personal/work/education/health/finance), start_date, deadline, progress, status (active/paused/completed)` |
| PUT, DELETE | `/goal-tasks/{id}` | `goal_id, title, is_completed, position` |
| GET, PUT | `/notifications/settings` | `enabled, habits_enabled, morning_*, evening_*` |
| GET | `/push/key` | VAPID ochiq kaliti |
| POST, DELETE | `/push/subscriptions` | `PushSubscription.toJSON()` / `endpoint` |
| POST | `/push/test` | sinov bildirishnomasi |
| GET, POST | `/backup` | zaxira olish / to‘liq tiklash (hammasi yoki hech narsa) |
| DELETE | `/data` | odat va maqsadlarni tozalash |

`completions` ixcham: `[habit_id, sana, count, target]`. Vazifalari bor maqsadning `progress` qiymatini server hisoblaydi.
