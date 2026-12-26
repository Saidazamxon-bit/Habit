# Botni o'rnatish

1. `bot.zip` ni hostingning `public_html` papkasiga yuklang va shu yerda oching (Extract). `bot` papkasi paydo bo'ladi.
2. Brauzerda `https://saytingiz.uz/bot/` ni oching.
3. @BotFather bergan **tokenni** kiriting va «O'rnatish»ni bosing.
4. «Admin bo'lish» tugmasini bosib, botda **Start** bosing. Tamom.

Kerak: PHP 8.0+, https sayt. Yetishmagan narsa bo'lsa, sahifaning o'zi aytadi. MySQL shart emas.

**Cron** ixtiyoriy, lekin tavsiya qilinadi: buyrug'i o'rnatish oxirida ko'rsatiladi.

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
Yangi fayllarni eskisining ustiga yuklang. `config.php` va `data` papkasiga tegmang, `install.php` ni yuklamang. Baza o'zi yangilanadi.

## Zaxira nusxa
`config.php` va `data` papkasini (MySQL bo'lsa bazani ham) vaqti-vaqti bilan yuklab oling.
