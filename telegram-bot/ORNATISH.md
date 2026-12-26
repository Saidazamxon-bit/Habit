# Botni o'rnatish

Kerak: PHP 8.0+ (curl, mbstring, pdo_mysql), MySQL/MariaDB, HTTPS sayt.

1. **Fayllarni** hostingga yuklang, masalan `public_html/bot/`.
2. Hosting panelida **MySQL baza** yarating.
3. `config.sample.php` nusxasini **`config.php`** deb saqlang: token, admin ID va baza ma'lumotlarini yozing.
4. Brauzerda `https://saytingiz.uz/bot/install.php` ni oching. «TAYYOR» chiqqach, **`install.php` ni o'chiring**.
5. **Cron** (har daqiqada): `* * * * * php /to'liq/yo'l/bot/cron.php`. API buyurtmalari holati va ommaviy xabar shu orqali ishlaydi.
6. Botga `/start` yuboring, «⚙️ Admin panel» tugmasini bosing.

Nginx bo'lsa `.htaccess` ishlamaydi: `lib`, `data`, `tests` papkalari va `config.php` ni tashqaridan yoping.

## Birinchi sozlash
- **Sozlamalar:** do'kon nomi, matnlar, yordam username, eng kam to'ldirish, Stars kursi.
- **To'lov turlari:** karta qo'shing va yoqing. Mijoz chek yuboradi, siz tasdiqlaysiz. Stars to'lovi avtomatik.
- **Xizmatlar:** narx kiriting, keyin yoqing. Namuna xizmatlar o'chiq turadi.
- **Premium emoji:** «Yoqish»ni bosing. Botni @BotFather'da yaratgan akkauntda Telegram Premium bo'lishi kerak. Bo'lmasa oddiy emojilar qoladi.

## Bajarish usullari
| Usul | Qanday ishlaydi |
|---|---|
| Qo'lda | Buyurtma adminga keladi |
| Kalit/kod ombori | Kod xaridorga darhol beriladi |
| API | Ta'minotchiga avtomatik yuboriladi |
| Premium / Sovg'a | Telegram orqali, botning o'z Stars balansidan. Qabul qiluvchi botga /start bosgan bo'lishi kerak |

## API ulash (tugmalar bilan)
JSON API'si bor istalgan saytni ulash mumkin. API'si yo'q saytni ulab bo'lmaydi. Kerakli manzil va maydon nomlari saytning API hujjatida bo'ladi.

1. «🔌 API ulash» → «➕ API qo'shish»: nom va buyurtma manzili.
2. «🔑 API kalit» va «🔐 Kalit turi».
3. «🛒 Buyurtma»: maydonlarni hujjatdagidek yozing, masalan `service = {service}`. Javobda buyurtma raqami qayerda kelishini ko'rsating (`data.id`).
4. «📊 Holat»: manzil (`https://.../{external_id}`), bajarildi va bekor qiymatlari.
5. «📚 Katalog»: xizmatlar ro'yxati manzili. «🧪 Sinash» javobdagi maydon nomlarini ko'rsatadi.
6. «💱 Kurs va ustama»: API dollarda bo'lsa kursni, keyin foydangizni foizda kiriting.
7. «➕ Xizmatlarni ko'chirish»: bittalab yoki hammasini. Ko'chgan xizmat o'chiq turadi, tekshirib yoqasiz.

Narxlar har soatda API'dan yangilanadi. API'dan yo'qolgan xizmat o'zi o'chadi va sizga xabar keladi.

API aniq rad etsa pul mijozga qaytadi. Javob kelmasa buyurtma «Tekshirilmoqda» bo'ladi va adminga xabar boradi: buyurtma o'tgan bo'lishi mumkin, shu sabab pul o'zi qaytmaydi.

## Yangilash
Fayllarni almashtiring (`config.php` va `data` qolsin), `install.php` ni qayta oching, keyin o'chiring.
