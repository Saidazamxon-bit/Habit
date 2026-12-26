# HABIT — Har kuni yaxshiroq.

Odatlar, maqsadlar va shaxsiy intizom uchun iPhone’ga mo‘ljallangan PWA. Interfeys to‘liq o‘zbekcha.

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts, Lucide
- **Backend:** PHP 8.2+ (tashqi kutubxonasiz), MySQL, REST API, Web Push (VAPID) va cron

| Hujjat | |
|---|---|
| [docs/ORNATISH.md](docs/ORNATISH.md) | Hostingga o‘rnatish, bildirishnomalar, cron |
| [docs/API.md](docs/API.md) | REST API |
| [backend/database/schema.sql](backend/database/schema.sql) | Baza sxemasi |

## Ikki xil build

- **Lokal (standart, Vercel’dagi):** hisob yo‘q, hamma narsa qurilmaning IndexedDB xotirasida, internetsiz ishlaydi. Faqat eslatmalar (nomi, vaqti, kunlari) `/api` dagi kichik push serverga yuboriladi: Vercel Functions + Queues (vaqtida yuborish) + Blob (har bir telefon uchun bitta fayl). Kerakli muhit o‘zgaruvchilari: `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `BLOB_READ_WRITE_TOKEN`; test: `npm test`. Moliya bo‘limi (balans, kirim-chiqim, jamg‘armalar) va Namoz bo‘limi faqat shu versiyada. Namoz vaqtlarini (Andijon) telefon AlAdhan ochiq API’sidan o‘zi oladi va joriy hamda keyingi oyni saqlab qo‘yadi (`src/services/prayer.ts`). `cd frontend && npm run build`
- **Server bilan:** `VITE_BACKEND=true` — hisob, sinxronlash va push eslatmalar (PHP + MySQL). Quyidagi bo‘limlar shu versiya haqida.

## Ishlab chiqish

```bash
cp backend/.env.example backend/.env        # baza va VAPID kalitlari; APP_URL=http://localhost:5173
mysql habit < backend/database/schema.sql
php -S 127.0.0.1:8000 backend/api/index.php # API

cd frontend && npm install && VITE_BACKEND=true npm run dev   # http://localhost:5173
```

Service Worker va bildirishnomalar faqat build qilingan versiyada ishlaydi.

## Testlar

```bash
cd frontend && npm test
DB_NAME=habit_test DB_USER=... DB_PASSWORD=... php backend/tests/run.php   # bazani tozalab yuboradi, nomi _test bilan tugashi shart
```

## Reliz

```bash
scripts/build-release.sh   # habit-release.zip — hostingga yuklashga tayyor
```

## Qanday ishlaydi

- **Oflayn:** har bir o‘zgarish avval qurilmaga (IndexedDB) yoziladi, so‘ng navbat bilan serverga yuboriladi (`frontend/src/services/store.ts`).
- **Statistika** faqat haqiqiy yozuvlardan hisoblanadi (`frontend/src/utils/stats.ts`). Jadval o‘zgarsa, o‘tgan kunlar eski jadval bo‘yicha qoladi.
- **“Haftalik maqsad”** odatlari aniq kunga bog‘lanmagan: kunlik foizga faqat bajarilgan kuni kiradi.
- **Eslatmalarni** server yuboradi (`backend/cron/send_notifications.php`); bajarilgan odat haqida eslatilmaydi.
