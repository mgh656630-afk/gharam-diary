# موقع غرام ♥

## 1) Firebase (مجاني، بدون بطاقة)
1. افتح console.firebase.google.com ثم Create project (عطّل Analytics).
2. **Build → Authentication → Get started** ثم فعّل **Email/Password**.
3. من **Users → Add user**: بريد (أي بريد) وكلمة مرور قوية. انسخ **User UID**.
4. **Build → Firestore Database → Create database** بوضع Production.
5. تبويب **Rules**: الصق محتوى `firestore.rules` وضع الـ UID مكان `PUT_YOUR_UID_HERE` ثم **Publish**.
6. **Project settings ⚙ → Your apps → </>** وسجّل تطبيق ويب، وانسخ `apiKey` و`authDomain` و`projectId` و`appId`.
7. في `config.js`: الصق القيم الأربع، واكتب بريد الخطوة 3 في `ADMIN_EMAIL`.

## 2) النشر على GitHub Pages
1. أنشئ مستودعاً باسم عشوائي (مثلاً `x7k2-m9`).
2. **Add file → Upload files** وارفع: index.html, style.css, app.js, store.js, config.js
3. **Settings → Pages → Deploy from a branch → main / root → Save**.
4. بعد دقيقة يظهر الرابط. حوّله إلى رمز QR بأي مولّد QR ثابت (Static).

(أو Vercel: أنشئ مشروعاً من المستودع نفسه واضغط Deploy.)

## 3) الاستخدام
- دخول الأدمن: **5 نقرات سريعة على القلب في أسفل الصفحة**، أو أضف `?admin=true` للرابط.
- على موبايلك اكتب كلمة المرور فقط. اضغط "تسجيل الخروج" إن استعملت جهازاً غير جهازك.

## ملاحظة خصوصية
- لا يستطيع أحد **التعديل** غير حسابك (القواعد تمنع ذلك في الخادم).
- **القراءة** متاحة لمن يملك الرابط أو مفاتيح المشروع، فالموقع غير مفهرس لكنه ليس سرّياً تماماً.
  لا تضع صوراً أو كلاماً لا تحتملان أن يراه غريب. مستودع GitHub العام يكشف المفاتيح؛
  للخصوصية الأكبر ارفع من مستودع **Private** على Vercel.
- مفتاح `apiKey` ليس كلمة سر، وظهوره في الكود طبيعي.
