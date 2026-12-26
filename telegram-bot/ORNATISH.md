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

## API ulash
«🔌 API ulash» → nom → buyurtma manzili → API kalit → «Sozlama (JSON)»ni ta'minotchi hujjatiga moslang:

- `order.body` — yuboriladigan maydonlar, `order.type` — `json` yoki `form`
- `order.id_path` — javobda buyurtma raqami qayerda (`data.id` kabi)
- `order.ok_path` + `ok_value` — muvaffaqiyat belgisi (ixtiyoriy)
- `order.instant: true` — API darhol bajarsa; `result_path` — kod qayerda kelishi
- `status.url` — `https://.../{external_id}`, `path`, `done`, `failed`
- `balance.url`, `balance.path`

API aniq rad etsa pul mijozga qaytadi. Javob kelmasa buyurtma «Tekshirilmoqda» bo'ladi va adminga xabar boradi: buyurtma o'tgan bo'lishi mumkin, shu sabab pul o'zi qaytmaydi.
