-- رسالة واحدة لكل غايب في كل جلسة. ما فيها اسم ولا رقم مكشوف
CREATE TABLE IF NOT EXISTS job (
  id  TEXT PRIMARY KEY,           -- الأسبوع|الجلسة|الطالب، فما تتكرر الرسالة لنفس الجلسة
  w   TEXT NOT NULL,
  k   TEXT NOT NULL,
  s   TEXT NOT NULL,
  st  TEXT NOT NULL,              -- wait تنتظر موعدها، tap تنتظر ضغطة المشرف، sending، sent، got وصلت، read انقرت، fail، off
  why TEXT,                       -- سبب الحالة
  due INTEGER,                    -- موعد الإرسال
  box TEXT,                       -- الرقم والاسم الأول والبرنامج واليوم، مقفلة. تنمسح بعد الإرسال أو الإلغاء
  pk  TEXT,                       -- بصمة الرقم، عشان كلمة «إيقاف»
  mid TEXT,                       -- رقم الرسالة عند واتساب
  n   INTEGER NOT NULL DEFAULT 0, -- عدد المحاولات
  at  INTEGER,                    -- وقت الإرسال
  ts  INTEGER NOT NULL            -- آخر تغيير
);
CREATE INDEX IF NOT EXISTS job_due ON job (st, due);
CREATE INDEX IF NOT EXISTS job_key ON job (w, k);
CREATE INDEX IF NOT EXISTS job_mid ON job (mid);
CREATE INDEX IF NOT EXISTS job_pk ON job (pk);
CREATE INDEX IF NOT EXISTS job_at ON job (at);
CREATE INDEX IF NOT EXISTS job_ts ON job (ts);

-- الأرقام اللي طلبت «إيقاف» (بصمات فقط)
CREATE TABLE IF NOT EXISTS stop (p TEXT PRIMARY KEY, ts INTEGER NOT NULL);

-- واتساب ممكن يخفي رقم المرسل ويعطينا معرّف بداله. هنا بصمة المعرّف مع بصمة الرقم
CREATE TABLE IF NOT EXISTS uid (u TEXT PRIMARY KEY, p TEXT NOT NULL);

-- إعدادات الخدمة: on، mode، pause
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
