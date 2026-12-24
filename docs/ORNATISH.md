# HABIT — hostingga o‘rnatish

Kerak bo‘ladi: PHP 8.2+ (`pdo_mysql`, `openssl`, `curl`, `mbstring`), MySQL 5.7+ yoki MariaDB 10.3+, Apache (`mod_rewrite`), **HTTPS** va cron.

## 1. Fayllarni yuklash

`habit-release.zip` ichida ikki papka bor:

| Papka | Qayerga |
|---|---|
| `public_html/` ichidagi hamma narsa (yashirin `.htaccess` bilan) | domen ildiziga, odatda `~/public_html/` |
| `habit-backend/` | `public_html` **yoniga**, ya’ni `~/habit-backend/` |

Backend shunda internetdan umuman ochilmaydi. Hosting faqat `public_html` ichiga yozishga ruxsat bersa, `habit-backend` papkasini uning ichiga qo‘ying — `.htaccess` uni yopadi (faqat Apache/LiteSpeed’da).

HABIT domen yoki subdomen ildizida turishi kerak (`habit.uz` yoki `app.sayt.uz`; `sayt.uz/habit` emas).

## 2. Ma’lumotlar bazasi

1. Hosting panelida baza va foydalanuvchi yarating.
2. phpMyAdmin → bazani tanlang → **Import** → `habit-backend/database/schema.sql`.

## 3. Sozlash

`habit-backend/.env.example` faylidan `.env` nusxa oling va to‘ldiring:

- `APP_URL` — to‘liq manzil, albatta `https://` bilan;
- `DB_*` — baza ma’lumotlari;
- `VAPID_*` — bildirishnoma kalitlari:

```bash
php ~/habit-backend/notifications/generate_vapid.php
```

SSH bo‘lmasa, shu buyruqni istalgan kompyuterda ishga tushirib, natijani ko‘chirsangiz ham bo‘ladi.
`VAPID_SUBJECT` ga haqiqiy pochtangizni yozing (`mailto:siz@domen.uz`), Apple buni tekshiradi.
Kalitlarni keyin almashtirmang: barcha qurilmalar bildirishnomani qaytadan yoqishiga to‘g‘ri keladi.

## 4. Cron (eslatmalar uchun shart)

Panelning **Cron Jobs** bo‘limida har daqiqaga:

```
* * * * * /usr/bin/php /home/USER/habit-backend/cron/send_notifications.php >> /home/USER/habit-cron.log 2>&1
```

`USER` va PHP yo‘lini o‘zingiznikiga almashtiring (buyruq qatoridagi PHP ham 8.2+ bo‘lsin). Hosting 5 daqiqadan tez-tez ruxsat bermasa, `*/5 * * * *` ham ishlaydi, eslatma 5 daqiqagacha kechikadi. 15 daqiqadan ortiq kechikkan eslatma yuborilmaydi.

## 5. Tekshirish

1. `https://domen/api/push/key` — `{"public_key":"B..."}` chiqishi kerak. `null` bo‘lsa, VAPID kalitlari yozilmagan.
2. iPhone’da Safari orqali saytni oching → Ulashish → **Bosh ekranga qo‘shish** → ilovani Bosh ekrandan oching.
3. Hisob yarating → Sozlamalar → Eslatmalar → yoqing → **Sinab ko‘rish**.

Bildirishnoma kelmasa: iOS 16.4+ ekanini, ilova Safari’dan emas, Bosh ekrandan ochilganini, server `web.push.apple.com` ga ulana olishini va PHP xatolar jurnalidagi `[HABIT push]` qatorlarini tekshiring.

## Yangilash

Yangi `public_html/` va `habit-backend/` fayllarini ustidan yozing, `.env` ga tegmang. Foydalanuvchilarda “Yangi versiya tayyor” xabari chiqadi.

## Nginx

`.htaccess` Nginx’da ishlamaydi. `habit-backend` albatta veb-ildizdan tashqarida bo‘lsin:

```nginx
root /var/www/habit/public_html;
location / { try_files $uri /index.html; }
location = /sw.js { add_header Cache-Control "no-cache"; }
location /api {
    include fastcgi_params;
    fastcgi_param SCRIPT_FILENAME $document_root/api/index.php;
    fastcgi_pass unix:/run/php/php8.3-fpm.sock;
}
```
