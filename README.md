# PULSE 5 — كونسول في المتصفح

واجهة على ستايل كونسول حديث (شاشة بدء، صف ألعاب أفقي، أصوات)، ألعاب حقيقية بتشتغل بمحاكيات
EmulatorJS في المتصفح، و الموبايل يبقى الدراع عن طريق QR + WebRTC.

- الشاشة الكبيرة: الواجهة + اللعب، من غير أي أزرار تحكم على الشاشة.
- الموبايل: يفتح `controller.html` و يكتب الكود اللي على الشاشة (أو يصوّر الـQR) → يبقى دراع كامل
  (D-pad + أنالوج + أزرار + L1/R1/L2/R2 + Start/Select).

## الملفات
- `index.html` — واجهة الكونسول (الرئيسية) + منطق الربط.
- `play.html` — صفحة المحاكي (بتتحمّل جوه iframe من الرئيسية، عشان الاتصال بالدراع ميتقطعش).
- `controller.html` + `controller.js` — الدراع على الموبايل.
- `data.js` — كتالوج الألعاب (الاسم، النظام، ملف اللعبة، الترخيص، المصدر).
- `app.js` — الواجهة و التنقّل و الأصوات و توصيل الأزرار للمحاكي.
- `style.css` — التصميم.
- `peerjs.min.js` + `qrcode.min.js` — نسخ محلية من مكتبتين (MIT) عشان الموقع يشتغل من غير CDN.
- ملفات الألعاب في جذر الريبو (`nova.nes`, `christmas-craze.smc`, ...).
- `about.html` — مصادر الألعاب و تراخيصها.

## تشغيل محلي
```
python3 -m http.server 8080
```

## إضافة لعبة
حط ملف اللعبة في الريبو، ضيف سطر في `data.js` بنفس الشكل، و حدّث `about.html`.

## الألعاب و الترخيص
كل ملف لعبة هنا لازم يكون ليه ترخيص منشور من صاحبه بيسمح بإعادة توزيع الملف التنفيذي.
المعروض حالياً:
- Nova the Squirrel (NES) — GPL-3.0 — الكود المصدري: https://github.com/NovaSquirrel/NovaTheSquirrel
- Tank Battle / Breakout / Snake Arena / Space Shooter / Pong / Battle 4Tris (Mega Drive) — MIT — https://github.com/monteslu/retro-homebrew-games

ألعاب اتشالت لعدم وجود ترخيص منشور (Alter Ego، Lan Master، Zooming Secretary، Chase، Christmas Craze، Uwol، Minicraft GBA)
و لينك مصدرها الرسمي موجود في `about.html`.
