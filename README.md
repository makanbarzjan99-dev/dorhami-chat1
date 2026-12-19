# دورهمی چت (Dorhami Chat) — پیام‌رسان وب اختصاصی فارسی

یک وب‌اپلیکیشن پیام‌رسان کاملاً راست‌به‌چپ (RTL)، تم تیره، واکنش‌گرا و با قابلیت نصب روی گوشی (PWA) که با **Supabase** بدون نیاز به سرور اختصاصی روی **Vercel / Netlify / GitHub Pages** اجرا می‌شود.

## ساختار پوشه‌ها و فایل‌ها
```text
dorhami-chat/
├── index.html           # صفحه اصلی پیام‌رسان
├── manifest.json        # فایل پیکربندی PWA (نصب روی صفحه اصلی گوشی)
├── sw.js                # سرویس‌ورکر برای پشتیبانی PWA
├── supabase-schema.sql  # اسکریپت ساخت جداول، امنیت RLS و Realtime در Supabase
├── css/
│   └── styles.css       # استایل تم تیره و واکنش‌گرا
├── js/
│   ├── config.js        # محل قرار دادن کلیدهای Supabase و رنگ‌ها
│   ├── backend.js       # اتصال به Supabase (Auth + Realtime + Presence) + حالت دمو
│   └── app.js           # منطق رابط کاربری
└── icons/
    ├── icon-192.svg
    └── icon-512.svg
```

## راهنمای مرحله‌به‌مرحله راه‌اندازی رایگان (حدود ۵ دقیقه)

### گام ۱: ساخت پروژه رایگان در Supabase
1. وارد [supabase.com](https://supabase.com) شوید و یک پروژه جدید رایگان (Free Tier) بسازید.
2. از منوی سمت چپ وارد **SQL Editor** شوید، محتوای فایل `supabase-schema.sql` را کپی کرده و روی **Run** کلیک کنید.
   - برای تغییر کد دعوت گروه، مقدار `'DOOSTAN2026'` را قبل از اجرا در خط ۱۳ فایل SQL تغییر دهید.
3. از منوی سمت چپ به **Authentication -> Providers -> Email** بروید و گزینه **Confirm email** را **خاموش (OFF)** کنید تا دوستانتان فقط با نام کاربری، رمز عبور و کد دعوت بدون نیاز به تایید ایمیل وارد شوند.

### گام ۲: قرار دادن کلیدها در پروژه
1. در پنل Supabase به مسیر **Project Settings -> API** بروید.
2. مقادیر **Project URL** و **anon public key** را کپی کنید.
3. فایل `js/config.js` را باز کرده و مقادیر `SUPABASE_URL` و `SUPABASE_ANON_KEY` را جایگزین کنید.

### گام ۳: انتشار رایگان و دریافت لینک برای دوستان
یکی از روش‌های زیر را انتخاب کنید (همه رایگان و دارای HTTPS برای PWA هستند):
- **Netlify Drop (سریع‌ترین روش):** وارد [app.netlify.com/drop](https://app.netlify.com/drop) شوید و پوشه `dorhami-chat` را داخل صفحه بکشید و رها کنید. ظرف چند ثانیه لینک عمومی HTTPS آماده است.
- **Vercel / GitHub Pages:** پوشه را در یک مخزن GitHub آپلود کنید و در Vercel یا تنظیمات GitHub Pages (شاخه `main`) منتشر کنید.

پس از باز کردن لینک در موبایل (Chrome در اندروید یا Safari در iOS)، گزینه **Add to Home Screen** را بزنید تا مثل یک اپلیکیشن مستقل روی گوشی نصب شود.
