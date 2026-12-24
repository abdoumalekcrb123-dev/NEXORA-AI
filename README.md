# NEXORA AI 3.0

## 1. الخادم (من مجلد worker)
    npx wrangler login
    npx wrangler kv namespace create KV      # ضع المعرّف في wrangler.toml
    npx wrangler deploy
    npx wrangler secret put ADMIN_TOKEN      # رمز طويل لك وحدك
    npx wrangler secret put APP_TOKEN        # رمز طويل آخر للتطبيق
ثم افتح https://YOUR-WORKER/admin وأضف مفتاح OpenAI.

## 2. التطبيق
ارفع المشروع (مع مجلد .github المخفي) إلى GitHub، ثم في Settings > Secrets and variables > Actions:
- Variable: API_URL = رابط الخادم بدون / في آخره
- Secret: APP_TOKEN = نفس رمز التطبيق
شغّل Build APK من تبويب Actions ونزّل الملف.

## ملاحظات
- APP_TOKEN يمكن استخراجه من APK، لذلك الحماية الفعلية هي الحدود اليومية. ضع أيضاً حد إنفاق في حساب OpenAI.
- العدّاد في KV تقريبي تحت الضغط؛ للدقة استعمل Durable Objects.
- الحد مرتبط بعنوان IP. الصورة تُحسب بخمسة طلبات.
- Android 10 فما فوق.

## Premium
في /admin اضغط «إنشاء كود Premium» وأرسل الكود للمستخدم، فيدخله من زر ⭐. الكود يرتبط بأول جهاز. الدفع يتم خارج التطبيق؛ وإذا نشرته في Google Play فراجع قواعد Play Billing أولاً.

## توقيع النسخة النهائية (مرة واحدة)
    keytool -genkeypair -keystore release.jks -alias nexora -keyalg RSA -validity 10000
    base64 -w0 release.jks
أضف الناتج في Secret باسم KEYSTORE_B64، وكلمة السر في KS_PASSWORD. احتفظ بنسخة من release.jks: بدونه لا يمكن تحديث التطبيق.
