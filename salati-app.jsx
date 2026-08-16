import React, { useState, useEffect, useCallback, useRef } from "react";

/* ----------------------------------------------------------------------
   صلاتي — تطبيق مواقيت الصلاة مع نظام اشتراكات وتأكيد تحويل يدوي
   يعتمد على window.storage للتخزين الدائم (مستخدمون، طلبات، إشعارات)
   وعلى Aladhan API لمواقيت الصلاة والتاريخ الهجري.
   ملاحظة: نظام تسجيل الدخول هنا مبسّط لأغراض العرض (بدون تشفير حقيقي
   لكلمة المرور) — لأي استخدام فعلي يجب ربطه بخادم مصادقة حقيقي.
------------------------------------------------------------------------*/

const TRANSFER_NUMBER = "01105187060";
const PLANS = {
  monthly: { label: "شهري", price: 50, days: 30 },
  yearly: { label: "سنوي", price: 500, days: 365 },
};
const ADMIN_SEED = { username: "admin", password: "admin123", phone: "00000000000" };
const MAX_IMAGE_BYTES = 1.6 * 1024 * 1024;

const PRAYER_LABELS = {
  Fajr: "الفجر", Sunrise: "الشروق", Dhuhr: "الظهر",
  Asr: "العصر", Maghrib: "المغرب", Isha: "العشاء",
};
const PRAYER_ICONS = {
  Fajr: "🌙", Sunrise: "🌅", Dhuhr: "☀️",
  Asr: "🌤️", Maghrib: "🌇", Isha: "✨",
};
const ORDERED_PRAYERS = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];

const SURAHS = [
  "الفاتحة","البقرة","آل عمران","النساء","المائدة","الأنعام","الأعراف","الأنفال","التوبة","يونس",
  "هود","يوسف","الرعد","إبراهيم","الحجر","النحل","الإسراء","الكهف","مريم","طه",
  "الأنبياء","الحج","المؤمنون","النور","الفرقان","الشعراء","النمل","القصص","العنكبوت","الروم",
  "لقمان","السجدة","الأحزاب","سبأ","فاطر","يس","الصافات","ص","الزمر","غافر",
  "فصلت","الشورى","الزخرف","الدخان","الجاثية","الأحقاف","محمد","الفتح","الحجرات","ق",
  "الذاريات","الطور","النجم","القمر","الرحمن","الواقعة","الحديد","المجادلة","الحشر","الممتحنة",
  "الصف","الجمعة","المنافقون","التغابن","الطلاق","التحريم","الملك","القلم","الحاقة","المعارج",
  "نوح","الجن","المزمل","المدثر","القيامة","الإنسان","المرسلات","النبأ","النازعات","عبس",
  "التكوير","الانفطار","المطففين","الانشقاق","البروج","الطارق","الأعلى","الغاشية","الفجر","البلد",
  "الشمس","الليل","الضحى","الشرح","التين","العلق","القدر","البينة","الزلزلة","العاديات",
  "القارعة","التكاثر","العصر","الهمزة","الفيل","قريش","الماعون","الكوثر","الكافرون","النصر",
  "المسد","الإخلاص","الفلق","الناس",
];

const MORNING_AZKAR = [
  "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.",
  "اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ.",
  "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ.",
  "حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ. (سبع مرات)",
  "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ. (ثلاث مرات)",
];
const EVENING_AZKAR = [
  "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.",
  "اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ وَإِلَيْكَ الْمَصِيرُ.",
  "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ. (ثلاث مرات)",
  "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ.",
  "رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا. (ثلاث مرات)",
];
const AFTER_PRAYER_AZKAR = [
  "أَسْتَغْفِرُ اللَّهَ (ثلاث مرات) اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ.",
  "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.",
  "سُبْحَانَ اللَّهِ (33 مرة)، وَالْحَمْدُ لِلَّهِ (33 مرة)، وَاللَّهُ أَكْبَرُ (33 مرة)، وَتَمَامُ الْمِائَةِ: لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ.",
  "اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.",
];
const SLEEP_AZKAR = [
  "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا.",
  "اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ.",
  "آيَةُ الْكُرْسِيِّ: اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ... (حتى آخرها).",
  "قُلْ هُوَ اللَّهُ أَحَدٌ، وَالْمُعَوِّذَتَانِ (ثلاث مرات مع النفث في الكفين ومسح الجسد).",
];
const WAKE_AZKAR = [
  "الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ.",
  "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، يُحْيِي وَيُمِيتُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.",
];
const FOOD_AZKAR = [
  "بِسْمِ اللَّهِ. (قبل الطعام)",
  "إِذَا نَسِيَ فِي أَوَّلِهِ: بِسْمِ اللَّهِ أَوَّلَهُ وَآخِرَهُ.",
  "الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ. (بعد الطعام)",
];
const TRAVEL_AZKAR = [
  "اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ.",
  "اللَّهُمَّ إِنَّا نَسْأَلُكَ فِي سَفَرِنَا هَذَا الْبِرَّ وَالتَّقْوَى، وَمِنَ الْعَمَلِ مَا تَرْضَى.",
  "اللَّهُمَّ أَنْتَ الصَّاحِبُ فِي السَّفَرِ، وَالْخَلِيفَةُ فِي الْأَهْلِ.",
];
const WUDU_AZKAR = [
  "بِسْمِ اللَّهِ. (عند بدء الوضوء)",
  "أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ. (بعد الفراغ من الوضوء)",
  "اللَّهُمَّ اجْعَلْنِي مِنَ التَّوَّابِينَ وَاجْعَلْنِي مِنَ الْمُتَطَهِّرِينَ.",
];
const AZKAR_CATEGORIES = [
  { id: "morning", label: "أذكار الصباح", icon: "☀️", list: MORNING_AZKAR },
  { id: "evening", label: "أذكار المساء", icon: "🌙", list: EVENING_AZKAR },
  { id: "afterPrayer", label: "أذكار بعد الصلاة", icon: "🕌", list: AFTER_PRAYER_AZKAR },
  { id: "sleep", label: "أذكار النوم", icon: "😴", list: SLEEP_AZKAR },
  { id: "wake", label: "أذكار الاستيقاظ", icon: "🌅", list: WAKE_AZKAR },
  { id: "food", label: "أذكار الطعام", icon: "🍽️", list: FOOD_AZKAR },
  { id: "travel", label: "أذكار السفر", icon: "🧳", list: TRAVEL_AZKAR },
  { id: "wudu", label: "أذكار الوضوء", icon: "💧", list: WUDU_AZKAR },
];

/* ------------------------------ الأدعية ------------------------------ */

const DUA_QURAN = [
  "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.",
  "رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي.",
  "رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَدُنْكَ رَحْمَةً.",
];
const DUA_MORNING = [
  "اللَّهُمَّ مَا أَصْبَحَ بِي مِنْ نِعْمَةٍ أَوْ بِأَحَدٍ مِنْ خَلْقِكَ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ.",
];
const DUA_EVENING = [
  "اللَّهُمَّ مَا أَمْسَى بِي مِنْ نِعْمَةٍ أَوْ بِأَحَدٍ مِنْ خَلْقِكَ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ.",
];
const DUA_RIZQ = [
  "اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ.",
  "اللَّهُمَّ بَارِكْ لِي فِي رِزْقِي وَوَسِّعْ لِي فِيهِ.",
];
const DUA_TRAVEL_EXTRA = [
  "اللَّهُمَّ هَوِّنْ عَلَيْنَا سَفَرَنَا هَذَا وَاطْوِ عَنَّا بُعْدَهُ.",
];
const DUA_HEALING = [
  "اللَّهُمَّ رَبَّ النَّاسِ أَذْهِبِ الْبَأْسَ، اشْفِ أَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ، شِفَاءً لَا يُغَادِرُ سَقَمًا.",
];
const DUA_PARENTS = [
  "رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا.",
  "اللَّهُمَّ اغْفِرْ لِي وَلِوَالِدَيَّ وَارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا.",
];
const DUA_GENERAL = [
  "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى.",
  "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ.",
];
const DUA_CATEGORIES = [
  { id: "duaQuran", label: "أدعية القرآن", icon: "📖", list: DUA_QURAN },
  { id: "duaMorning", label: "أدعية الصباح", icon: "☀️", list: DUA_MORNING },
  { id: "duaEvening", label: "أدعية المساء", icon: "🌙", list: DUA_EVENING },
  { id: "duaRizq", label: "أدعية الرزق", icon: "💰", list: DUA_RIZQ },
  { id: "duaTravel", label: "أدعية السفر", icon: "🧳", list: DUA_TRAVEL_EXTRA },
  { id: "duaHealing", label: "أدعية الشفاء", icon: "🌿", list: DUA_HEALING },
  { id: "duaParents", label: "أدعية الوالدين", icon: "🤲", list: DUA_PARENTS },
  { id: "duaGeneral", label: "أدعية عامة", icon: "✨", list: DUA_GENERAL },
];

/* ------------------------------ مناسبات هجرية ------------------------------ */

const HIJRI_OCCASIONS = {
  "1-1": "رأس السنة الهجرية",
  "1-10": "يوم عاشوراء",
  "3-12": "المولد النبوي الشريف",
  "7-27": "ذكرى الإسراء والمعراج",
  "8-15": "ليلة النصف من شعبان",
  "9-1": "بداية شهر رمضان المبارك",
  "9-27": "ليلة القدر (تقديرًا)",
  "10-1": "عيد الفطر المبارك",
  "12-9": "يوم عرفة",
  "12-10": "عيد الأضحى المبارك",
};

/* ---------------------------- أدوات مساعدة ---------------------------- */

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function toGregorian(d) {
  return d.toLocaleDateString("ar-EG", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}

function formatClock(d) {
  return d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
}

function qiblaBearing(lat, lng) {
  const kLat = (21.4225 * Math.PI) / 180;
  const kLng = (39.8262 * Math.PI) / 180;
  const lat1 = (lat * Math.PI) / 180;
  const lng1 = (lng * Math.PI) / 180;
  const dLng = kLng - lng1;
  const y = Math.sin(dLng);
  const x = Math.cos(lat1) * Math.tan(kLat) - Math.sin(lat1) * Math.cos(dLng);
  let brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

async function storageGetJSON(key, shared) {
  try {
    const r = await window.storage.get(key, shared);
    return r ? JSON.parse(r.value) : null;
  } catch {
    return null;
  }
}
async function storageSetJSON(key, value, shared) {
  try {
    await window.storage.set(key, JSON.stringify(value), shared);
    return true;
  } catch {
    return false;
  }
}

function favKey(user) {
  return `favorites:${user?.username || "guest"}`;
}
async function toggleFavorite(user, item) {
  const key = favKey(user);
  const list = (await storageGetJSON(key, false)) || [];
  const exists = list.some((f) => f.id === item.id);
  const next = exists ? list.filter((f) => f.id !== item.id) : [...list, item];
  await storageSetJSON(key, next, false);
  return next;
}
function copyText(str) {
  try {
    navigator.clipboard?.writeText(str);
    return true;
  } catch {
    return false;
  }
}
function shareText(str, title) {
  if (navigator.share) {
    navigator.share({ title: title || "صلاتي", text: str }).catch(() => {});
  } else {
    copyText(str);
  }
}

/* ------------------------------ شاشة البداية ------------------------------ */

function SplashScreen({ calcMethod, setCalcMethod, onFinish }) {
  const [step, setStep] = useState(0); // 0=welcome, 1=location, 2=notifications, 3=method
  const [locStatus, setLocStatus] = useState(null); // null | 'granted' | 'denied'
  const [notifStatus, setNotifStatus] = useState(null);

  const METHODS = [
    { id: 5, label: "الهيئة المصرية العامة للمساحة" },
    { id: 4, label: "جامعة أم القرى — مكة المكرمة" },
    { id: 3, label: "الرابطة الإسلامية لأمريكا الشمالية" },
    { id: 2, label: "الجمعية الإسلامية لأمريكا الشمالية (ISNA)" },
  ];

  function askLocation() {
    if (!navigator.geolocation) { setLocStatus("denied"); return; }
    navigator.geolocation.getCurrentPosition(
      () => setLocStatus("granted"),
      () => setLocStatus("denied"),
      { timeout: 6000 }
    );
  }

  function askNotifications() {
    if (!("Notification" in window)) { setNotifStatus("denied"); return; }
    Notification.requestPermission().then((perm) => {
      setNotifStatus(perm === "granted" ? "granted" : "denied");
    });
  }

  return (
    <div className="splash-screen">
      {step === 0 && (
        <div className="splash-step">
          <div className="splash-logo">☾</div>
          <div className="splash-title">صلاتي</div>
          <div className="splash-sub">رفيقك اليومي للصلاة والقرآن والأذكار</div>
          <button className="splash-cta" onClick={() => setStep(1)}>ابدأ الآن</button>
        </div>
      )}
      {step === 1 && (
        <div className="splash-step">
          <div className="splash-icon">📍</div>
          <div className="splash-h">تحديد الموقع</div>
          <div className="splash-p">نحتاج موقعك لحساب مواقيت الصلاة واتجاه القبلة بدقة.</div>
          {locStatus === "granted" && <div className="splash-status ok">✓ تم تفعيل الموقع</div>}
          {locStatus === "denied" && <div className="splash-status warn">لم يتم منح الإذن — يمكنك إدخال المدينة يدويًا لاحقًا.</div>}
          <button className="splash-cta" onClick={askLocation}>السماح بالوصول للموقع</button>
          <button className="splash-skip" onClick={() => setStep(2)}>متابعة</button>
        </div>
      )}
      {step === 2 && (
        <div className="splash-step">
          <div className="splash-icon">🔔</div>
          <div className="splash-h">الإشعارات</div>
          <div className="splash-p">فعّل الإشعارات لتنبيهك بمواعيد الصلاة والأذكار.</div>
          {notifStatus === "granted" && <div className="splash-status ok">✓ تم تفعيل الإشعارات</div>}
          {notifStatus === "denied" && <div className="splash-status warn">لم يتم منح الإذن — يمكنك تفعيلها لاحقًا من الإعدادات.</div>}
          <button className="splash-cta" onClick={askNotifications}>السماح بالإشعارات</button>
          <button className="splash-skip" onClick={() => setStep(3)}>متابعة</button>
        </div>
      )}
      {step === 3 && (
        <div className="splash-step">
          <div className="splash-icon">🕌</div>
          <div className="splash-h">طريقة حساب الصلاة</div>
          <div className="splash-p">اختر الطريقة المعتمدة في منطقتك.</div>
          <div className="splash-methods">
            {METHODS.map((m) => (
              <button
                key={m.id}
                className={`splash-method ${calcMethod === m.id ? "active" : ""}`}
                onClick={() => setCalcMethod(m.id)}
              >
                {calcMethod === m.id ? "◉" : "○"} {m.label}
              </button>
            ))}
          </div>
          <button className="splash-cta" onClick={onFinish}>دخول التطبيق</button>
        </div>
      )}
      <div className="splash-dots">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`splash-dot ${step === i ? "active" : ""}`} />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ App ------------------------------ */

export default function App() {
  const [theme, setTheme] = useState("light");
  const [view, setView] = useState("home");
  const [booting, setBooting] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [notifs, setNotifs] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [subscribeFlow, setSubscribeFlow] = useState(null); // 'monthly' | 'yearly' | null
  const [showSplash, setShowSplash] = useState(true);
  const [calcMethod, setCalcMethod] = useState(5);

  const showToast = useCallback((msg) => {
    setToast(msg);
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => setToast(null), 3200);
  }, []);

  /* seed admin + boot */
  useEffect(() => {
    (async () => {
      const admin = await storageGetJSON(`user:${ADMIN_SEED.username}`, true);
      if (!admin) {
        await storageSetJSON(
          `user:${ADMIN_SEED.username}`,
          {
            username: ADMIN_SEED.username, password: ADMIN_SEED.password, phone: ADMIN_SEED.phone,
            role: "admin", plan: "free", planStart: null, planEnd: null, createdAt: Date.now(),
          },
          true
        );
        const idx = (await storageGetJSON("userIndex", true)) || [];
        if (!idx.includes(ADMIN_SEED.username)) await storageSetJSON("userIndex", [...idx, ADMIN_SEED.username], true);
      }
      setBooting(false);
    })();
  }, []);

  const refreshNotifs = useCallback(async (username) => {
    if (!username) return setNotifs([]);
    const list = (await storageGetJSON(`notif:${username}`, true)) || [];
    setNotifs(list.slice().reverse());
  }, []);

  useEffect(() => {
    if (currentUser) refreshNotifs(currentUser.username);
  }, [currentUser, refreshNotifs]);

  /* expiry check */
  useEffect(() => {
    if (!currentUser || currentUser.role === "admin") return;
    if (currentUser.plan !== "free" && currentUser.planEnd && Date.now() > currentUser.planEnd) {
      (async () => {
        const fresh = { ...currentUser, plan: "free", planStart: null, planEnd: null };
        await storageSetJSON(`user:${currentUser.username}`, fresh, true);
        setCurrentUser(fresh);
        showToast("انتهت مدة اشتراكك، تم التحويل إلى الخطة المجانية.");
      })();
    }
  }, [currentUser, showToast]);

  async function markNotifsRead() {
    if (!currentUser) return;
    const list = (await storageGetJSON(`notif:${currentUser.username}`, true)) || [];
    const updated = list.map((n) => ({ ...n, read: true }));
    await storageSetJSON(`notif:${currentUser.username}`, updated, true);
    setNotifs(updated.slice().reverse());
  }

  const unreadCount = notifs.filter((n) => !n.read).length;

  function logout() {
    setCurrentUser(null);
    setView("home");
    showToast("تم تسجيل الخروج.");
  }

  if (showSplash) {
    return (
      <div className={`app-root ${theme}`} dir="rtl">
        <style>{CSS}</style>
        <SplashScreen
          calcMethod={calcMethod}
          setCalcMethod={setCalcMethod}
          onFinish={() => setShowSplash(false)}
        />
      </div>
    );
  }

  if (booting) {
    return (
      <div className={`app-root ${theme}`}>
        <style>{CSS}</style>
        <div className="boot-screen">
          <div className="boot-mark">☾</div>
          <div>جارِ التحميل…</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`app-root ${theme}`} dir="rtl">
      <style>{CSS}</style>

      <TopBar
        theme={theme} setTheme={setTheme}
        currentUser={currentUser}
        unreadCount={unreadCount}
        onBell={() => { setNotifOpen((o) => !o); if (!notifOpen) markNotifsRead(); }}
        onAuth={() => setAuthOpen(true)}
        onLogout={logout}
        setView={setView}
      />

      {notifOpen && (
        <NotifPanel notifs={notifs} onClose={() => setNotifOpen(false)} />
      )}

      <main className="main-area">
        {view === "home" && (
          <HomeView
            currentUser={currentUser}
            onSubscribeClick={() => {
              if (!currentUser) { setAuthOpen(true); return; }
              setView("subscribe");
            }}
            setView={setView}
          />
        )}
        {view === "azkar" && <AzkarView currentUser={currentUser} />}
        {view === "quran" && <QuranView currentUser={currentUser} />}
        {view === "qibla" && <QiblaView />}
        {view === "duas" && <DuasView currentUser={currentUser} />}
        {view === "hijri" && <HijriCalendarView />}
        {view === "favorites" && <FavoritesView currentUser={currentUser} setView={setView} />}
        {view === "more" && (
          <MoreView
            currentUser={currentUser}
            theme={theme}
            setTheme={setTheme}
            onAuth={() => setAuthOpen(true)}
            onLogout={logout}
            setView={setView}
          />
        )}
        {view === "subscribe" && (
          <SubscribeView
            currentUser={currentUser}
            initialPlan={subscribeFlow}
            onDone={(msg) => { showToast(msg); setView("home"); }}
          />
        )}
        {view === "admin" && currentUser?.role === "admin" && (
          <AdminView currentUser={currentUser} showToast={showToast} />
        )}
        {view === "admin" && currentUser?.role !== "admin" && (
          <div className="empty-state">🚫 هذه الصفحة مخصّصة للمدير فقط.</div>
        )}
      </main>

      <Footer />

      <BottomNav view={view} setView={setView} />

      {authOpen && (
        <AuthModal
          onClose={() => setAuthOpen(false)}
          onAuthed={(user) => { setCurrentUser(user); setAuthOpen(false); showToast(`أهلًا بك، ${user.username} 👋`); }}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

/* ------------------------------ أعلى الصفحة ------------------------------ */

function TopBar({ theme, setTheme, currentUser, unreadCount, onBell, onAuth, onLogout, setView }) {
  return (
    <header className="topbar">
      <div className="brand" onClick={() => setView("home")}>
        <span className="brand-mark">۞</span>
        <span className="brand-text">صلاتي</span>
      </div>
      <div className="topbar-actions">
        {currentUser && (
          <button className="icon-btn" onClick={onBell} aria-label="الإشعارات">
            🔔 {unreadCount > 0 && <span className="badge">{unreadCount}</span>}
          </button>
        )}
        <button className="icon-btn" onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))} aria-label="تبديل المظهر">
          {theme === "light" ? "🌙" : "☀️"}
        </button>
        {currentUser ? (
          <button className="pill-btn ghost" onClick={onLogout}>خروج</button>
        ) : (
          <button className="pill-btn ghost" onClick={onAuth}>دخول</button>
        )}
      </div>
    </header>
  );
}

function NotifPanel({ notifs, onClose }) {
  return (
    <div className="notif-panel">
      <div className="notif-header">
        <span>الإشعارات</span>
        <button className="icon-btn" onClick={onClose}>✕</button>
      </div>
      {notifs.length === 0 && <div className="notif-empty">لا توجد إشعارات بعد.</div>}
      {notifs.map((n) => (
        <div key={n.id} className={`notif-item ${n.read ? "" : "unread"}`}>
          <div className="notif-text">{n.text}</div>
          <div className="notif-time">{new Date(n.createdAt).toLocaleString("ar-EG")}</div>
        </div>
      ))}
    </div>
  );
}

function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="app-footer">
      <div className="footer-mark">۞</div>
      <div className="footer-text">© {year} تطبيق صلاتي — جميع الحقوق محفوظة.</div>
      <div className="footer-sub">لا يجوز نسخ أو إعادة نشر محتوى التطبيق أو تصميمه دون إذن مسبق.</div>
    </footer>
  );
}

function BottomNav({ view, setView }) {
  const items = [
    { id: "home", label: "الرئيسية", icon: "🏠" },
    { id: "quran", label: "القرآن", icon: "📖" },
    { id: "azkar", label: "الأذكار", icon: "📿" },
    { id: "qibla", label: "القبلة", icon: "🧭" },
    { id: "more", label: "المزيد", icon: "☰" },
  ];
  return (
    <nav className="bottom-nav">
      {items.map((it) => (
        <button key={it.id} className={`nav-btn ${view === it.id ? "active" : ""}`} onClick={() => setView(it.id)}>
          <span className="nav-icon">{it.icon}</span>
          <span>{it.label}</span>
        </button>
      ))}
    </nav>
  );
}

/* ------------------------------ الرئيسية ------------------------------ */

function HomeView({ currentUser, onSubscribeClick, setView }) {
  const [city, setCity] = useState("Cairo");
  const [country, setCountry] = useState("Egypt");
  const [cityInput, setCityInput] = useState("Cairo");
  const [countryInput, setCountryInput] = useState("Egypt");
  const [timings, setTimings] = useState(null);
  const [hijri, setHijri] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [coords, setCoords] = useState(null);
  const [tick, setTick] = useState(Date.now());
  const [tasbihCount, setTasbihCount] = useState(0);
  const todayKey = new Date().toISOString().slice(0, 10);
  const doneStorageKey = `prayerlog:${currentUser?.username || "guest"}:${todayKey}`;
  const [doneToday, setDoneToday] = useState({});
  useEffect(() => {
    let alive = true;
    storageGetJSON(doneStorageKey, false).then((v) => { if (alive) setDoneToday(v || {}); });
    return () => { alive = false; };
    // eslint-disable-next-line
  }, [doneStorageKey]);
  const togglePrayerDone = (key) => {
    setDoneToday((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      storageSetJSON(doneStorageKey, next, false);
      return next;
    });
  };

  const [azkarProgress, setAzkarProgress] = useState({});
  useEffect(() => {
    let alive = true;
    const key = `azkarProgress:${currentUser?.username || "guest"}:${todayKey}`;
    storageGetJSON(key, false).then((v) => { if (alive) setAzkarProgress(v || {}); });
    const t = setInterval(() => {
      storageGetJSON(key, false).then((v) => { if (alive) setAzkarProgress(v || {}); });
    }, 5000);
    return () => { alive = false; clearInterval(t); };
    // eslint-disable-next-line
  }, [currentUser, todayKey]);

  useEffect(() => {
    const t = setInterval(() => setTick(Date.now()), 1000 * 20);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
      { timeout: 4000 }
    );
  }, []);

  const fetchTimings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let url;
      if (coords) {
        url = `https://api.aladhan.com/v1/timings/${Math.floor(Date.now() / 1000)}?latitude=${coords.lat}&longitude=${coords.lng}&method=5`;
      } else {
        url = `https://api.aladhan.com/v1/timingsByCity/${Math.floor(Date.now() / 1000)}?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=5`;
      }
      const res = await fetch(url);
      const data = await res.json();
      if (data?.data?.timings) {
        setTimings(data.data.timings);
        setHijri(data.data.date.hijri);
      } else {
        throw new Error("no data");
      }
    } catch (e) {
      setError("تعذّر جلب مواقيت الصلاة الآن. تحقق من الاتصال بالإنترنت أو اسم المدينة.");
    } finally {
      setLoading(false);
    }
  }, [city, country, coords]);

  useEffect(() => { fetchTimings(); }, [fetchTimings]);

  const nextPrayer = React.useMemo(() => {
    if (!timings) return null;
    const now = new Date();
    for (const key of ORDERED_PRAYERS) {
      const raw = timings[key];
      if (!raw) continue;
      const [h, m] = raw.split(":").map(Number);
      const t = new Date(now);
      t.setHours(h, m, 0, 0);
      if (t > now) return { key, time: t, label: PRAYER_LABELS[key] };
    }
    const [h, m] = timings.Fajr.split(":").map(Number);
    const t = new Date(now);
    t.setDate(t.getDate() + 1);
    t.setHours(h, m, 0, 0);
    return { key: "Fajr", time: t, label: PRAYER_LABELS.Fajr };
    // eslint-disable-next-line
  }, [timings, tick]);

  const countdown = React.useMemo(() => {
    if (!nextPrayer) return "";
    const diff = Math.max(0, nextPrayer.time - Date.now());
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
  }, [nextPrayer, tick]);

  return (
    <div className="home-view">
      <section className="hero-card">
        <div className="hero-mosque" aria-hidden="true" />
        <div className="hero-pattern" aria-hidden="true" />
        <div className="hero-top">
          <div className="hero-loc">📍 {coords ? "موقعي الحالي" : `${city}، ${country}`}</div>
          <div>
            {hijri && (
              <div className="hero-hijri">{hijri.day} {hijri.month.ar} {hijri.year} هـ</div>
            )}
            <div className="hero-date">{toGregorian(new Date())}</div>
          </div>
        </div>

        {nextPrayer ? (
          <div className="hero-next">
            <div className="hero-next-icon">{PRAYER_ICONS[nextPrayer.key]}</div>
            <div className="hero-next-name">{nextPrayer.label}</div>
            <div className="hero-next-clock">{formatClock(nextPrayer.time)}</div>
            <div className="hero-next-count">متبقٍ {countdown} حتى موعد الصلاة</div>
          </div>
        ) : loading ? (
          <div className="hero-next-loading">جارِ تحديد مواقيت الصلاة…</div>
        ) : (
          <div className="hero-next-loading">{error}</div>
        )}
      </section>

      <div className="quick-actions">
        <button className="quick-action" onClick={() => setView("quran")}>
          <span className="quick-action-icon">📖</span>
          <span>القرآن</span>
        </button>
        <button className="quick-action" onClick={() => setView("azkar")}>
          <span className="quick-action-icon">📿</span>
          <span>الأذكار</span>
        </button>
        <button className="quick-action" onClick={() => setView("qibla")}>
          <span className="quick-action-icon">🧭</span>
          <span>القبلة</span>
        </button>
        <button className="quick-action" onClick={() => setView("duas")}>
          <span className="quick-action-icon">🤲</span>
          <span>الأدعية</span>
        </button>
        <button className="quick-action" onClick={() => setView("hijri")}>
          <span className="quick-action-icon">📅</span>
          <span>التقويم الهجري</span>
        </button>
        <button className="quick-action" onClick={() => setView("favorites")}>
          <span className="quick-action-icon">⭐</span>
          <span>المفضلة</span>
        </button>
        <button
          className="quick-action"
          onClick={() => document.querySelector(".tools-grid")?.scrollIntoView({ behavior: "smooth", block: "center" })}
        >
          <span className="quick-action-icon">🔢</span>
          <span>التسبيح</span>
        </button>
        <button className="quick-action" onClick={() => setView("subscribe")}>
          <span className="quick-action-icon">✨</span>
          <span>الاشتراك</span>
        </button>
      </div>

      {!currentUser && (
        <button className="cta-subscribe" onClick={onSubscribeClick}>
          ✨ الاشتراك المميز
        </button>
      )}
      {currentUser && currentUser.plan === "free" && currentUser.role !== "admin" && (
        <button className="cta-subscribe" onClick={onSubscribeClick}>
          ✨ الاشتراك المميز
        </button>
      )}
      {currentUser && currentUser.plan !== "free" && (
        <div className="premium-banner">
          👑 أنت مشترك في الخطة {PLANS[currentUser.plan]?.label} — ينتهي بتاريخ{" "}
          {new Date(currentUser.planEnd).toLocaleDateString("ar-EG")}
        </div>
      )}

      <div className="city-row">
        <input className="text-input" value={cityInput} onChange={(e) => setCityInput(e.target.value)} placeholder="المدينة" />
        <input className="text-input" value={countryInput} onChange={(e) => setCountryInput(e.target.value)} placeholder="الدولة" />
        <button className="pill-btn" onClick={() => { setCoords(null); setCity(cityInput); setCountry(countryInput); }}>تحديث</button>
      </div>
      <button
        className="pill-btn ghost locate-btn"
        onClick={() => {
          if (!navigator.geolocation) return;
          navigator.geolocation.getCurrentPosition(
            (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
            () => {},
            { timeout: 6000 }
          );
        }}
      >
        📍 تحديد موقعي تلقائيًا
      </button>

      {timings && (
        <section className="timings-list">
          {ORDERED_PRAYERS.map((key) => {
            const isNext = nextPrayer?.key === key;
            const isDone = !!doneToday[key];
            const trackable = key !== "Sunrise";
            return (
              <div key={key} className={`timing-row ${isNext ? "active" : ""}`}>
                {trackable ? (
                  <button
                    className={`timing-check ${isDone ? "checked" : ""}`}
                    onClick={() => togglePrayerDone(key)}
                    aria-label="تسجيل الصلاة"
                  >
                    {isDone ? "✓" : ""}
                  </button>
                ) : (
                  <span className="timing-check placeholder" />
                )}
                <div className="timing-time">{timings[key]}</div>
                <div className="timing-name">
                  {PRAYER_LABELS[key]} <span className="timing-icon">{PRAYER_ICONS[key]}</span>
                </div>
                {isNext && trackable && !isDone && (
                  <button className="timing-mark-btn" onClick={() => togglePrayerDone(key)}>سجل</button>
                )}
              </div>
            );
          })}
        </section>
      )}

      <section className="tools-grid">
        <button className="tool-card tool-card-link" onClick={() => setView("qibla")}>
          <div className="tool-title">🕋 اتجاه القبلة</div>
          <div className="muted">افتح البوصلة لمعرفة اتجاه القبلة بدقة ←</div>
        </button>

        <div className="tool-card">
          <div className="tool-title">📿 السبحة الإلكترونية</div>
          <div className="tasbih-count">{tasbihCount} <span className="tasbih-unit">تسبيحة</span></div>
          <div className="tasbih-btns">
            <button className="pill-btn" onClick={() => setTasbihCount((c) => c + 1)}>تسبيح +</button>
            <button className="pill-btn ghost" onClick={() => setTasbihCount(0)}>إعادة</button>
          </div>
        </div>
      </section>

      <section className="worship-card">
        <div className="worship-title">🕋 عبادتي اليوم</div>
        <div className="worship-grid">
          <div className="worship-item">
            <div className="worship-label">الصلاة</div>
            <div className="worship-value">
              {ORDERED_PRAYERS.filter((k) => k !== "Sunrise" && doneToday[k]).length} / 5
            </div>
          </div>
          <div className="worship-item">
            <div className="worship-label">أذكار الصباح</div>
            <div className="worship-value">{azkarProgress.morning ? "✓" : "—"}</div>
          </div>
          <div className="worship-item">
            <div className="worship-label">أذكار المساء</div>
            <div className="worship-value">{azkarProgress.evening ? "✓" : "—"}</div>
          </div>
          <div className="worship-item">
            <div className="worship-label">التسبيح</div>
            <div className="worship-value">{tasbihCount}</div>
          </div>
        </div>
        <div className="worship-note">متابعة اختيارية لتحفيزك — لا تقلق إن فاتك شيء، المهم الاستمرار 🌿</div>
      </section>
    </div>
  );
}

/* ------------------------------ الأذكار ------------------------------ */

function AzkarView({ currentUser }) {
  const [tab, setTab] = useState(null);
  const [done, setDone] = useState({});
  const [favIds, setFavIds] = useState([]);
  const cat = AZKAR_CATEGORIES.find((c) => c.id === tab);
  const todayKey = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    storageGetJSON(favKey(currentUser), false).then((v) => setFavIds((v || []).map((f) => f.id)));
  }, [currentUser]);

  useEffect(() => {
    if (!cat) return;
    const doneCount = Object.values(done).filter(Boolean).length;
    if ((tab === "morning" || tab === "evening") && doneCount === cat.list.length && cat.list.length > 0) {
      (async () => {
        const key = `azkarProgress:${currentUser?.username || "guest"}:${todayKey}`;
        const cur = (await storageGetJSON(key, false)) || {};
        await storageSetJSON(key, { ...cur, [tab]: true }, false);
      })();
    }
    // eslint-disable-next-line
  }, [done]);

  async function onToggleFav(z, i) {
    const id = `azkar:${tab}:${i}`;
    const next = await toggleFavorite(currentUser, { id, type: "azkar", text: z, meta: cat.label });
    setFavIds(next.map((f) => f.id));
  }

  if (!cat) {
    return (
      <div className="azkar-view">
        <div className="azkar-cat-list">
          {AZKAR_CATEGORIES.map((c) => (
            <button key={c.id} className="azkar-cat-item" onClick={() => { setTab(c.id); setDone({}); }}>
              <span className="azkar-cat-icon">{c.icon}</span>
              <span className="azkar-cat-label">{c.label}</span>
              <span className="azkar-cat-count">{c.list.length} أذكار</span>
              <span className="azkar-cat-arrow">‹</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const doneCount = Object.values(done).filter(Boolean).length;

  return (
    <div className="azkar-view">
      <button className="azkar-back-btn" onClick={() => setTab(null)}>‹ كل الأقسام</button>
      <div className="azkar-cat-header">
        <div className="azkar-cat-title">{cat.icon} {cat.label}</div>
        <div className="azkar-progress">{doneCount} / {cat.list.length}</div>
      </div>
      {cat.list.map((z, i) => {
        const id = `azkar:${tab}:${i}`;
        const isFav = favIds.includes(id);
        return (
          <div key={i} className={`azkar-card ${done[i] ? "done" : ""}`}>
            <div className="azkar-text">{z}</div>
            <div className="azkar-actions">
              <button className={`azkar-icon-btn ${isFav ? "active" : ""}`} onClick={() => onToggleFav(z, i)} aria-label="مفضلة">
                {isFav ? "⭐" : "☆"}
              </button>
              <button className="azkar-icon-btn" onClick={() => copyText(z)} aria-label="نسخ">📋</button>
              <button className="azkar-icon-btn" onClick={() => shareText(z, cat.label)} aria-label="مشاركة">↗️</button>
              <button className={`azkar-done-btn ${done[i] ? "done" : ""}`} onClick={() => setDone((d) => ({ ...d, [i]: !d[i] }))}>
                {done[i] ? "✓ تم" : "تم"}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------ الأدعية ------------------------------ */

function DuasView({ currentUser }) {
  const [tab, setTab] = useState(null);
  const [favIds, setFavIds] = useState([]);
  const cat = DUA_CATEGORIES.find((c) => c.id === tab);

  useEffect(() => {
    storageGetJSON(favKey(currentUser), false).then((v) => setFavIds((v || []).map((f) => f.id)));
  }, [currentUser]);

  async function onToggleFav(z, i) {
    const id = `dua:${tab}:${i}`;
    const next = await toggleFavorite(currentUser, { id, type: "dua", text: z, meta: cat.label });
    setFavIds(next.map((f) => f.id));
  }

  if (!cat) {
    return (
      <div className="azkar-view">
        <div className="azkar-cat-list">
          {DUA_CATEGORIES.map((c) => (
            <button key={c.id} className="azkar-cat-item" onClick={() => setTab(c.id)}>
              <span className="azkar-cat-icon">{c.icon}</span>
              <span className="azkar-cat-label">{c.label}</span>
              <span className="azkar-cat-count">{c.list.length} أدعية</span>
              <span className="azkar-cat-arrow">‹</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="azkar-view">
      <button className="azkar-back-btn" onClick={() => setTab(null)}>‹ كل الأقسام</button>
      <div className="azkar-cat-title">{cat.icon} {cat.label}</div>
      {cat.list.map((z, i) => {
        const id = `dua:${tab}:${i}`;
        const isFav = favIds.includes(id);
        return (
          <div key={i} className="azkar-card">
            <div className="azkar-text">{z}</div>
            <div className="azkar-actions">
              <button className={`azkar-icon-btn ${isFav ? "active" : ""}`} onClick={() => onToggleFav(z, i)} aria-label="مفضلة">
                {isFav ? "⭐" : "☆"}
              </button>
              <button className="azkar-icon-btn" onClick={() => copyText(z)} aria-label="نسخ">📋</button>
              <button className="azkar-icon-btn" onClick={() => shareText(z, cat.label)} aria-label="مشاركة">↗️</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------ القبلة ------------------------------ */

function QiblaView() {
  const [coords, setCoords] = useState(null);
  const [locError, setLocError] = useState(null);
  const [heading, setHeading] = useState(null);
  const [needsPermission, setNeedsPermission] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation) { setLocError("الموقع غير متاح على هذا الجهاز."); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setLocError("لم يتم منح إذن الموقع. فعّله من إعدادات المتصفح لمعرفة اتجاه القبلة بدقة."),
      { timeout: 6000 }
    );
  }, []);

  useEffect(() => {
    function handleOrientation(e) {
      const h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.alpha != null ? 360 - e.alpha : null);
      if (h != null) setHeading(h);
    }
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      setNeedsPermission(true);
    } else if (typeof DeviceOrientationEvent !== "undefined") {
      window.addEventListener("deviceorientation", handleOrientation, true);
    }
    return () => window.removeEventListener("deviceorientation", handleOrientation, true);
  }, []);

  function requestSensorAccess() {
    DeviceOrientationEvent.requestPermission()
      .then((state) => {
        if (state === "granted") {
          setNeedsPermission(false);
          window.addEventListener("deviceorientation", (e) => {
            const h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.alpha != null ? 360 - e.alpha : null);
            if (h != null) setHeading(h);
          }, true);
        }
      })
      .catch(() => {});
  }

  const qibla = coords ? qiblaBearing(coords.lat, coords.lng) : null;
  const rotation = qibla != null ? (heading != null ? qibla - heading : qibla) : 0;

  return (
    <div className="qibla-view">
      <div className="qibla-card-full">
        <div className="qibla-compass">
          <div className="qibla-compass-ring">
            <div className="qibla-needle-big" style={{ transform: `rotate(${rotation}deg)` }}>🕋</div>
          </div>
        </div>
        {qibla != null ? (
          <div className="qibla-degrees">{qibla.toFixed(0)}° عن الشمال الجغرافي</div>
        ) : (
          <div className="muted">{locError || "جارِ تحديد موقعك…"}</div>
        )}
        {needsPermission && (
          <button className="pill-btn" onClick={requestSensorAccess}>تفعيل حساس الاتجاه</button>
        )}
        {!needsPermission && heading == null && qibla != null && (
          <div className="qibla-note">أدر جهازك أفقيًا لمعايرة البوصلة إن لم تتحرك الإبرة تلقائيًا.</div>
        )}
      </div>
      <div className="qibla-instructions">
        <div className="qibla-instructions-title">📋 تعليمات المعايرة</div>
        <ul>
          <li>ابتعد عن الأجهزة المعدنية والمغناطيسية القريبة.</li>
          <li>حرّك جهازك على شكل رقم 8 لمعايرة حساس البوصلة.</li>
          <li>امسك الجهاز بشكل أفقي مواز للأرض.</li>
          <li>تأكد من تفعيل خدمة الموقع لأفضل دقة.</li>
        </ul>
      </div>
    </div>
  );
}

/* ------------------------------ المزيد ------------------------------ */

function MoreView({ currentUser, theme, setTheme, onAuth, onLogout, setView }) {
  return (
    <div className="more-view">
      <div className="more-profile">
        {currentUser ? (
          <>
            <div className="more-avatar">{currentUser.username?.[0]?.toUpperCase() || "؟"}</div>
            <div>
              <div className="more-username">{currentUser.username}</div>
              <div className="more-plan">
                {currentUser.plan !== "free"
                  ? `مشترك Pro — ينتهي ${new Date(currentUser.planEnd).toLocaleDateString("ar-EG")}`
                  : "خطة مجانية"}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="more-avatar">؟</div>
            <div>
              <div className="more-username">زائر</div>
              <button className="pill-btn" onClick={onAuth}>دخول / إنشاء حساب</button>
            </div>
          </>
        )}
      </div>

      <div className="more-list">
        <button className="more-item" onClick={() => setView("favorites")}>
          <span>⭐ المفضلة</span><span>›</span>
        </button>
        <button className="more-item" onClick={() => setView("duas")}>
          <span>🤲 الأدعية</span><span>›</span>
        </button>
        <button className="more-item" onClick={() => setView("hijri")}>
          <span>📅 التقويم الهجري</span><span>›</span>
        </button>
        <button className="more-item" onClick={() => setView("subscribe")}>
          <span>✨ الاشتراك المميز</span><span>›</span>
        </button>
        <button className="more-item" onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}>
          <span>{theme === "light" ? "🌙 الوضع الداكن" : "☀️ الوضع الفاتح"}</span><span>›</span>
        </button>
        <div className="more-item static">
          <span>🔔 إشعارات مواقيت الصلاة</span><span className="muted">مفعّلة</span>
        </div>
        <div className="more-item static">
          <span>🔔 أذكار الصباح والمساء</span><span className="muted">مفعّلة</span>
        </div>
        {currentUser?.role === "admin" && (
          <button className="more-item" onClick={() => setView("admin")}>
            <span>🛡️ لوحة تحكم المدير</span><span>›</span>
          </button>
        )}
        <div className="more-item static">
          <span>ℹ️ عن التطبيق</span><span className="muted">صلاتي v1.0</span>
        </div>
        {currentUser && (
          <button className="more-item danger" onClick={onLogout}>
            <span>🚪 تسجيل الخروج</span>
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ المفضلة ------------------------------ */

function FavoritesView({ currentUser, setView }) {
  const [items, setItems] = useState(null);

  useEffect(() => {
    storageGetJSON(favKey(currentUser), false).then((v) => setItems(v || []));
  }, [currentUser]);

  async function removeFav(id) {
    const key = favKey(currentUser);
    const list = (await storageGetJSON(key, false)) || [];
    const next = list.filter((f) => f.id !== id);
    await storageSetJSON(key, next, false);
    setItems(next);
  }

  const typeLabel = { ayah: "📖 آية", azkar: "📿 ذكر", dua: "🤲 دعاء" };

  if (items === null) return <div className="muted center">جارِ التحميل…</div>;

  return (
    <div className="azkar-view">
      {items.length === 0 ? (
        <div className="empty-state">
          ⭐ لا توجد عناصر في المفضلة بعد.
          <div className="muted" style={{ marginTop: 8, fontSize: 12 }}>
            اضغط على أيقونة ⭐ بجانب أي آية أو ذكر أو دعاء لإضافته هنا.
          </div>
        </div>
      ) : (
        items.map((it) => (
          <div key={it.id} className="azkar-card">
            <div className="fav-tag">{typeLabel[it.type] || "⭐"} {it.meta ? `— ${it.meta}` : ""}</div>
            <div className="azkar-text">{it.text}</div>
            <div className="azkar-actions">
              <button className="azkar-icon-btn active" onClick={() => removeFav(it.id)} aria-label="إزالة من المفضلة">⭐</button>
              <button className="azkar-icon-btn" onClick={() => copyText(it.text)} aria-label="نسخ">📋</button>
              <button className="azkar-icon-btn" onClick={() => shareText(it.text)} aria-label="مشاركة">↗️</button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

/* ------------------------------ التقويم الهجري ------------------------------ */

function HijriCalendarView() {
  const [monthOffset, setMonthOffset] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    const base = new Date();
    base.setMonth(base.getMonth() + monthOffset);
    const month = base.getMonth() + 1;
    const year = base.getFullYear();
    fetch(`https://api.aladhan.com/v1/gToHCalendar/${month}/${year}`)
      .then((r) => r.json())
      .then((d) => { if (alive) setData(d?.data || []); })
      .catch(() => { if (alive) setError("تعذّر تحميل التقويم الهجري الآن."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [monthOffset]);

  const todayStr = new Date().toDateString();
  const monthLabel = React.useMemo(() => {
    const base = new Date();
    base.setMonth(base.getMonth() + monthOffset);
    return base.toLocaleDateString("ar-EG", { month: "long", year: "numeric" });
  }, [monthOffset]);

  return (
    <div className="hijri-view">
      <div className="hijri-nav">
        <button className="pill-btn ghost" onClick={() => setMonthOffset((o) => o - 1)}>‹ السابق</button>
        <div className="hijri-month-label">{monthLabel}</div>
        <button className="pill-btn ghost" onClick={() => setMonthOffset((o) => o + 1)}>التالي ›</button>
      </div>

      {loading && <div className="muted center">جارِ التحميل…</div>}
      {error && <div className="muted center">{error}</div>}

      {!loading && !error && data && (
        <div className="hijri-list">
          {data.map((d, idx) => {
            const isToday = new Date(d.gregorian.date.split("-").reverse().join("-")).toDateString() === todayStr;
            const occKey = `${parseInt(d.hijri.month.number)}-${parseInt(d.hijri.day)}`;
            const occasion = HIJRI_OCCASIONS[occKey];
            return (
              <div key={idx} className={`hijri-row ${isToday ? "today" : ""} ${occasion ? "occasion" : ""}`}>
                <div className="hijri-row-hijri">{d.hijri.day} {d.hijri.month.ar}</div>
                <div className="hijri-row-greg">{d.gregorian.day} {d.gregorian.month.ar || d.gregorian.month.en}</div>
                {occasion && <div className="hijri-row-occasion">🌙 {occasion}</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}


/* ------------------------------ القرآن ------------------------------ */

function QuranView({ currentUser }) {
  const [openIdx, setOpenIdx] = useState(null);
  const [text, setText] = useState({});
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [fontSize, setFontSize] = useState(19);
  const [favIds, setFavIds] = useState([]);

  useEffect(() => {
    storageGetJSON(favKey(currentUser), false).then((v) => setFavIds((v || []).map((f) => f.id)));
  }, [currentUser]);

  async function openSurah(idx) {
    if (openIdx === idx) { setOpenIdx(null); return; }
    setOpenIdx(idx);
    if (text[idx]) return;
    setLoading(true);
    try {
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${idx + 1}`);
      const data = await res.json();
      setText((t) => ({ ...t, [idx]: data.data.ayahs.map((a) => a.text) }));
    } catch {
      setText((t) => ({ ...t, [idx]: ["تعذّر تحميل نص السورة، تحقق من الاتصال بالإنترنت."] }));
    } finally {
      setLoading(false);
    }
  }

  async function onToggleFav(surahIdx, surahName, ayahIdx, ayahText) {
    const id = `ayah:${surahIdx}:${ayahIdx}`;
    const next = await toggleFavorite(currentUser, { id, type: "ayah", text: ayahText, meta: `سورة ${surahName} — آية ${ayahIdx + 1}` });
    setFavIds(next.map((f) => f.id));
  }

  const filteredSurahs = SURAHS.map((name, i) => ({ name, i })).filter((s) => !search.trim() || s.name.includes(search.trim()));

  return (
    <div className="quran-view">
      <div className="quran-toolbar">
        <input
          className="text-input quran-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 ابحث عن سورة…"
        />
        <div className="font-size-controls">
          <button className="pill-btn ghost" onClick={() => setFontSize((s) => Math.max(14, s - 2))}>ـأ</button>
          <button className="pill-btn ghost" onClick={() => setFontSize((s) => Math.min(30, s + 2))}>أ+</button>
        </div>
      </div>
      {filteredSurahs.length === 0 && <div className="muted center">لا توجد نتائج مطابقة.</div>}
      {filteredSurahs.map(({ name, i }) => (
        <div key={i} className="surah-item">
          <button className="surah-head" onClick={() => openSurah(i)}>
            <span className="surah-num">{i + 1}</span>
            <span>{name}</span>
            <span className="surah-chevron">{openIdx === i ? "−" : "+"}</span>
          </button>
          {openIdx === i && (
            <div className="surah-body" style={{ fontSize: `${fontSize}px` }}>
              {loading && !text[i] ? (
                "جارِ التحميل…"
              ) : (
                (text[i] || []).map((ayah, ai) => {
                  const id = `ayah:${i}:${ai}`;
                  const isFav = favIds.includes(id);
                  return (
                    <div key={ai} className="ayah-row">
                      <span className="ayah-text">{ayah} <span className="ayah-num">({ai + 1})</span></span>
                      <span className="ayah-actions">
                        <button className={`azkar-icon-btn ${isFav ? "active" : ""}`} onClick={() => onToggleFav(i, name, ai, ayah)} aria-label="مفضلة">
                          {isFav ? "⭐" : "☆"}
                        </button>
                        <button className="azkar-icon-btn" onClick={() => copyText(ayah)} aria-label="نسخ">📋</button>
                        <button className="azkar-icon-btn" onClick={() => shareText(ayah, `سورة ${name}`)} aria-label="مشاركة">↗️</button>
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ الاشتراك ------------------------------ */

function SubscribeView({ currentUser, onDone }) {
  const [plan, setPlan] = useState(null);
  const [name, setName] = useState(currentUser?.username || "");
  const [phone, setPhone] = useState(currentUser?.phone || "");
  const [amount, setAmount] = useState("");
  const [image, setImage] = useState(null);
  const [imageName, setImageName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { if (plan) setAmount(String(PLANS[plan].price)); }, [plan]);

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      setError("حجم الصورة كبير جدًا، الرجاء اختيار صورة أصغر من 1.5 ميجابايت.");
      return;
    }
    setError("");
    const reader = new FileReader();
    reader.onload = () => { setImage(reader.result); setImageName(file.name); };
    reader.readAsDataURL(file);
  }

  async function submit() {
    if (!currentUser) return;
    if (!name || !phone || !amount || !image) {
      setError("الرجاء استكمال جميع الحقول ورفع صورة إثبات التحويل.");
      return;
    }
    setSubmitting(true);
    const req = {
      id: uid(), username: currentUser.username, name, phone, plan, amount,
      proofImage: image, status: "pending", createdAt: Date.now(), reviewedAt: null,
    };
    await storageSetJSON(`request:${req.id}`, req, true);
    const idx = (await storageGetJSON("requestIndex", true)) || [];
    await storageSetJSON("requestIndex", [...idx, req.id], true);

    await pushNotif(currentUser.username, "تم استلام طلب الاشتراك، وهو الآن قيد المراجعة ⏳.");
    await pushNotif("admin", `🔔 طلب اشتراك جديد من ${currentUser.username} — خطة ${PLANS[plan].label} — ${amount} جنيه.`);

    setSubmitting(false);
    onDone("تم إرسال طلبك بنجاح، وسيتم مراجعته من الإدارة.");
  }

  if (!currentUser) {
    return <div className="empty-state">الرجاء تسجيل الدخول أولًا للاشتراك.</div>;
  }

  if (!plan) {
    return (
      <div className="subscribe-view">
        <h2 className="section-title">اختر خطتك</h2>
        <div className="plans-grid">
          <PlanCard title="شهري" price="50 جنيه / شهر" features={["إزالة الإعلانات", "كل مميزات التطبيق", "دعم فني مباشر"]} onSelect={() => setPlan("monthly")} />
          <PlanCard title="سنوي" price="500 جنيه / سنة" features={["كل مزايا الخطة الشهرية", "توفير أكبر", "أولوية في الدعم"]} highlight onSelect={() => setPlan("yearly")} />
        </div>
      </div>
    );
  }

  return (
    <div className="subscribe-view">
      <button className="pill-btn ghost small" onClick={() => setPlan(null)}>‹ رجوع لاختيار الخطة</button>
      <h2 className="section-title">إتمام الاشتراك — الخطة {PLANS[plan].label}</h2>

      <div className="transfer-box">
        <div className="transfer-title">تعليمات التحويل</div>
        <div className="transfer-number">{TRANSFER_NUMBER}</div>
        <div className="muted">حوّل مبلغ {PLANS[plan].price} جنيه مصري على الرقم أعلاه، ثم ارفع صورة إثبات التحويل بالأسفل.</div>
      </div>

      <div className="form-grid">
        <label className="field">
          <span>اسم المستخدم</span>
          <input className="text-input" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>رقم الهاتف</span>
          <input className="text-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxxxxxxxx" />
        </label>
        <label className="field">
          <span>قيمة التحويل (جنيه)</span>
          <input className="text-input" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="field">
          <span>صورة إثبات التحويل</span>
          <input type="file" accept="image/*" onChange={handleFile} />
          {imageName && <span className="muted small">{imageName}</span>}
        </label>
      </div>

      {image && <img src={image} alt="إثبات التحويل" className="proof-preview" />}
      {error && <div className="error-text">{error}</div>}

      <button className="cta-subscribe" disabled={submitting} onClick={submit}>
        {submitting ? "جارِ الإرسال…" : "تم التحويل — إرسال طلب التفعيل"}
      </button>
    </div>
  );
}

function PlanCard({ title, price, features, highlight, onSelect }) {
  return (
    <div className={`plan-card ${highlight ? "highlight" : ""}`}>
      {highlight && <div className="plan-badge">الأكثر توفيرًا</div>}
      <div className="plan-title">{title}</div>
      <div className="plan-price">{price}</div>
      <ul className="plan-features">
        {features.map((f, i) => (<li key={i}>✓ {f}</li>))}
      </ul>
      <button className="pill-btn" onClick={onSelect}>اختيار الخطة</button>
    </div>
  );
}

async function pushNotif(username, text) {
  const key = `notif:${username}`;
  const list = (await storageGetJSON(key, true)) || [];
  list.push({ id: uid(), text, read: false, createdAt: Date.now() });
  await storageSetJSON(key, list, true);
}

/* ------------------------------ تسجيل الدخول / إنشاء حساب ------------------------------ */

function AuthModal({ onClose, onAuthed }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError("");
    if (!username || !password || (mode === "register" && !phone)) {
      setError("الرجاء استكمال جميع الحقول."); return;
    }
    setBusy(true);
    const existing = await storageGetJSON(`user:${username}`, true);
    if (mode === "register") {
      if (existing) { setError("اسم المستخدم موجود بالفعل."); setBusy(false); return; }
      const user = {
        username, password, phone, role: "user",
        plan: "free", planStart: null, planEnd: null, createdAt: Date.now(),
      };
      await storageSetJSON(`user:${username}`, user, true);
      const idx = (await storageGetJSON("userIndex", true)) || [];
      await storageSetJSON("userIndex", [...idx, username], true);
      setBusy(false);
      onAuthed(user);
    } else {
      if (!existing || existing.password !== password) {
        setError("بيانات الدخول غير صحيحة."); setBusy(false); return;
      }
      setBusy(false);
      onAuthed(existing);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>{mode === "login" ? "تسجيل الدخول" : "إنشاء حساب جديد"}</span>
          <button className="icon-btn" onClick={onClose}>✕</button>
        </div>
        <div className="tabs">
          <button className={`tab ${mode === "login" ? "active" : ""}`} onClick={() => setMode("login")}>دخول</button>
          <button className={`tab ${mode === "register" ? "active" : ""}`} onClick={() => setMode("register")}>حساب جديد</button>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>اسم المستخدم</span>
            <input className="text-input" value={username} onChange={(e) => setUsername(e.target.value)} />
          </label>
          {mode === "register" && (
            <label className="field">
              <span>رقم الهاتف</span>
              <input className="text-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
          )}
          <label className="field">
            <span>كلمة المرور</span>
            <input className="text-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        </div>
        {error && <div className="error-text">{error}</div>}
        <button className="cta-subscribe" disabled={busy} onClick={submit}>
          {mode === "login" ? "دخول" : "إنشاء الحساب"}
        </button>
        <div className="muted small center">حساب المدير التجريبي: admin / admin123</div>
      </div>
    </div>
  );
}

/* ------------------------------ لوحة المدير ------------------------------ */

function AdminView({ currentUser, showToast }) {
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [openRequest, setOpenRequest] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const userIdx = (await storageGetJSON("userIndex", true)) || [];
    const reqIdx = (await storageGetJSON("requestIndex", true)) || [];
    const us = (await Promise.all(userIdx.map((u) => storageGetJSON(`user:${u}`, true)))).filter(Boolean);
    const rs = (await Promise.all(reqIdx.map((id) => storageGetJSON(`request:${id}`, true)))).filter(Boolean);
    rs.sort((a, b) => b.createdAt - a.createdAt);
    setUsers(us);
    setRequests(rs);
    setLoading(false);
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const pending = requests.filter((r) => r.status === "pending");
  const confirmed = requests.filter((r) => r.status === "confirmed");
  const rejected = requests.filter((r) => r.status === "rejected");
  const activeSubs = users.filter((u) => u.role !== "admin" && u.plan !== "free" && u.planEnd > Date.now());
  const monthlySubs = activeSubs.filter((u) => u.plan === "monthly");
  const yearlySubs = activeSubs.filter((u) => u.plan === "yearly");
  const totalAmount = confirmed.reduce((s, r) => s + (Number(r.amount) || 0), 0);

  async function decide(req, approve) {
    const user = await storageGetJSON(`user:${req.username}`, true);
    if (!user) return;
    if (approve) {
      const now = Date.now();
      const updatedUser = {
        ...user, plan: req.plan, planStart: now,
        planEnd: now + PLANS[req.plan].days * 86400000,
      };
      await storageSetJSON(`user:${req.username}`, updatedUser, true);
      await pushNotif(req.username, "🎉 تم تأكيد اشتراكك بنجاح! تم تفعيل الخطة الخاصة بك.");
    } else {
      await pushNotif(req.username, "تم رفض طلب الاشتراك الخاص بك. يمكنك إرسال طلب جديد بصورة تحويل صحيحة.");
    }
    const updatedReq = { ...req, status: approve ? "confirmed" : "rejected", reviewedAt: Date.now() };
    await storageSetJSON(`request:${req.id}`, updatedReq, true);
    showToast(approve ? "تم تأكيد التحويل وتفعيل الاشتراك." : "تم رفض الطلب.");
    setOpenRequest(null);
    loadAll();
  }

  if (currentUser.role !== "admin") return null;

  return (
    <div className="admin-view">
      <h2 className="section-title">لوحة تحكم المدير</h2>

      <div className="stats-grid">
        <Stat label="عدد المستخدمين" value={users.filter((u) => u.role !== "admin").length} />
        <Stat label="الاشتراكات النشطة" value={activeSubs.length} />
        <Stat label="طلبات قيد المراجعة" value={pending.length} highlight />
        <Stat label="اشتراكات شهرية" value={monthlySubs.length} />
        <Stat label="اشتراكات سنوية" value={yearlySubs.length} />
        <Stat label="طلبات مقبولة" value={confirmed.length} />
        <Stat label="طلبات مرفوضة" value={rejected.length} />
        <Stat label="إجمالي المبالغ المؤكدة" value={`${totalAmount} ج.م`} />
      </div>

      <div className="admin-section">
        <div className="admin-section-title">طلبات الاشتراك الجديدة 🔔 {pending.length > 0 && <span className="badge inline">{pending.length}</span>}</div>
        {loading && <div className="muted">جارِ التحميل…</div>}
        {!loading && pending.length === 0 && <div className="muted">لا توجد طلبات قيد المراجعة حاليًا.</div>}
        {pending.map((r) => (
          <div key={r.id} className="request-row" onClick={() => setOpenRequest(r)}>
            <div>
              <div className="request-user">{r.username} — {PLANS[r.plan]?.label}</div>
              <div className="muted small">{r.amount} جنيه — {new Date(r.createdAt).toLocaleString("ar-EG")}</div>
            </div>
            <span className="status-chip pending">قيد المراجعة</span>
          </div>
        ))}
      </div>

      <div className="admin-section">
        <div className="admin-section-title">قائمة المستخدمين</div>
        <div className="users-table">
          {users.filter((u) => u.role !== "admin").map((u) => (
            <div key={u.username} className="user-row">
              <span>{u.username}</span>
              <span className="muted small">{u.phone}</span>
              <span className={`status-chip ${u.plan !== "free" && u.planEnd > Date.now() ? "confirmed" : ""}`}>
                {u.plan !== "free" && u.planEnd > Date.now() ? PLANS[u.plan]?.label : "مجاني"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {openRequest && (
        <div className="modal-overlay" onClick={() => setOpenRequest(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>مراجعة طلب التحويل</span>
              <button className="icon-btn" onClick={() => setOpenRequest(null)}>✕</button>
            </div>
            <div className="review-grid">
              <div><b>اسم المستخدم:</b> {openRequest.username}</div>
              <div><b>رقم الهاتف:</b> {openRequest.phone}</div>
              <div><b>الخطة:</b> {PLANS[openRequest.plan]?.label}</div>
              <div><b>المبلغ:</b> {openRequest.amount} جنيه</div>
              <div><b>تاريخ الطلب:</b> {new Date(openRequest.createdAt).toLocaleString("ar-EG")}</div>
            </div>
            <img src={openRequest.proofImage} alt="إثبات التحويل" className="proof-preview large" />
            <div className="review-actions">
              <button className="pill-btn confirm" onClick={() => decide(openRequest, true)}>✅ تأكيد التحويل</button>
              <button className="pill-btn reject" onClick={() => decide(openRequest, false)}>❌ رفض التحويل</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, highlight }) {
  return (
    <div className={`stat-card ${highlight ? "highlight" : ""}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

/* ------------------------------ التنسيقات ------------------------------ */

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Tajawal:wght@400;500;700;900&display=swap');

:root{
  --cream:#F6F1E7;
  --ink:#1C2622;
  --emerald-900:#0B2B26;
  --emerald-700:#1F5C52;
  --emerald-500:#2E8577;
  --gold:#C9A15A;
  --gold-soft:#E6D3A6;
  --card-light:#FFFFFF;
  --border-light: rgba(11,43,38,0.12);
}
*{box-sizing:border-box;}
.app-root{
  font-family:'Tajawal', sans-serif;
  min-height:100vh;
  background:var(--cream);
  color:var(--ink);
  padding-bottom:78px;
  transition:background .25s ease, color .25s ease;
}
.app-root.dark{
  background:#081C19;
  color:#EDE7D8;
}
.boot-screen{
  height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px;
  font-family:'Amiri', serif; font-size:20px; color:var(--gold);
  background:var(--emerald-900);
}
.boot-mark{font-size:48px;}

.splash-screen{
  min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center;
  background:linear-gradient(160deg, var(--emerald-900), var(--emerald-700)); color:var(--gold-soft);
  padding:24px; text-align:center; position:relative;
}
.splash-step{ display:flex; flex-direction:column; align-items:center; gap:10px; max-width:340px; }
.splash-logo{ font-size:56px; color:var(--gold); }
.splash-title{ font-family:'Amiri', serif; font-size:32px; font-weight:700; color:var(--gold); }
.splash-sub{ font-size:14px; opacity:.9; margin-bottom:10px; }
.splash-icon{ font-size:44px; }
.splash-h{ font-family:'Amiri', serif; font-size:22px; color:var(--gold); font-weight:700; }
.splash-p{ font-size:13px; opacity:.9; margin-bottom:6px; }
.splash-status{ font-size:12px; padding:6px 12px; border-radius:999px; }
.splash-status.ok{ background:rgba(46,150,110,.25); }
.splash-status.warn{ background:rgba(201,161,90,.2); }
.splash-cta{
  width:100%; background:linear-gradient(120deg, var(--gold), #E0B96C); color:var(--emerald-900);
  border:none; border-radius:16px; padding:14px; font-weight:900; font-size:15px; cursor:pointer;
  margin-top:10px; font-family:inherit;
}
.splash-skip{ background:transparent; border:none; color:var(--gold-soft); opacity:.75; font-size:13px; cursor:pointer; font-family:inherit; padding:6px; }
.splash-methods{ display:flex; flex-direction:column; gap:8px; width:100%; margin:6px 0; }
.splash-method{
  text-align:right; background:rgba(255,255,255,0.06); border:1px solid rgba(230,211,166,0.25);
  color:var(--gold-soft); border-radius:12px; padding:10px 14px; font-size:13px; cursor:pointer; font-family:inherit;
}
.splash-method.active{ border-color:var(--gold); background:rgba(201,161,90,0.18); color:var(--gold); }
.splash-dots{ position:absolute; bottom:28px; display:flex; gap:6px; }
.splash-dot{ width:7px; height:7px; border-radius:50%; background:rgba(230,211,166,0.3); }
.splash-dot.active{ background:var(--gold); width:20px; border-radius:4px; transition:all .2s; }

.topbar{
  position:sticky; top:0; z-index:20;
  display:flex; align-items:center; justify-content:space-between;
  padding:14px 16px;
  background:var(--emerald-900);
  color:var(--gold-soft);
  border-bottom:2px solid var(--gold);
}
.brand{display:flex; align-items:center; gap:8px; cursor:pointer;}
.brand-mark{font-size:22px; color:var(--gold);}
.brand-text{font-family:'Amiri', serif; font-size:20px; font-weight:700; letter-spacing:.5px;}
.topbar-actions{display:flex; align-items:center; gap:8px;}
.icon-btn{
  background:transparent; border:1px solid rgba(230,211,166,0.35); color:inherit;
  border-radius:10px; padding:6px 9px; font-size:15px; cursor:pointer; position:relative;
}
.badge{
  position:absolute; top:-6px; left:-6px; background:#C0392B; color:#fff; font-size:10px;
  border-radius:999px; padding:1px 5px; font-weight:700;
}
.badge.inline{ position:static; margin-inline-start:6px; }
.pill-btn{
  background:var(--gold); color:var(--emerald-900); border:none; border-radius:999px;
  padding:8px 16px; font-weight:700; font-size:13px; cursor:pointer;
}
.pill-btn.ghost{ background:transparent; color:inherit; border:1px solid rgba(230,211,166,0.5); }
.pill-btn.small{ padding:5px 12px; font-size:12px; margin-bottom:8px; }
.pill-btn.confirm{ background:#2E8B57; color:#fff; }
.pill-btn.reject{ background:#C0392B; color:#fff; }

.notif-panel{
  position:fixed; top:62px; left:12px; right:12px; max-width:420px; margin:0 auto;
  background:var(--card-light); border-radius:16px; box-shadow:0 12px 30px rgba(0,0,0,.25);
  z-index:30; max-height:60vh; overflow:auto; border:1px solid var(--border-light);
}
.dark .notif-panel{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.notif-header{ display:flex; justify-content:space-between; padding:12px 14px; font-weight:700; border-bottom:1px solid var(--border-light);}
.notif-empty{ padding:16px; opacity:.7; text-align:center;}
.notif-item{ padding:10px 14px; border-bottom:1px solid var(--border-light);}
.notif-item.unread{ background:rgba(201,161,90,0.12); }
.notif-time{ font-size:11px; opacity:.6; margin-top:3px;}

.main-area{ max-width:640px; margin:0 auto; padding:16px; }

.hero-card{
  position:relative; overflow:hidden;
  background:linear-gradient(160deg, var(--emerald-900), var(--emerald-700));
  color:var(--gold-soft); border-radius:22px; padding:20px; margin-bottom:14px;
  border:1px solid var(--gold);
}
.hero-mosque{
  position:absolute; inset:auto 0 0 0; height:60%; pointer-events:none; opacity:.16;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 140'><g fill='white'><circle cx='200' cy='18' r='9'/><rect x='196' y='24' width='8' height='16'/><path d='M200 40c-22 0-38 18-38 40v40h76V80c0-22-16-40-38-40z'/><rect x='60' y='70' width='16' height='50'/><circle cx='68' cy='62' r='8'/><rect x='324' y='70' width='16' height='50'/><circle cx='332' cy='62' r='8'/><rect x='20' y='120' width='360' height='20'/></g></svg>");
  background-repeat:no-repeat; background-position:center bottom; background-size:contain;
}
.hero-pattern{
  position:absolute; inset:0; opacity:.12; pointer-events:none;
  background-image: radial-gradient(circle at 15% 20%, var(--gold) 0, transparent 40%),
                     radial-gradient(circle at 85% 80%, var(--gold) 0, transparent 40%);
}
.hero-top{ position:relative; display:flex; justify-content:space-between; align-items:flex-start; font-size:13px; }
.hero-date{ font-size:11px; opacity:.8; margin-top:2px; }
.hero-hijri{ font-family:'Amiri', serif; color:var(--gold); font-weight:700; text-align:left; }
.hero-loc{ background:rgba(255,255,255,0.08); padding:4px 10px; border-radius:999px; font-size:12px; height:fit-content;}
.hero-next{ position:relative; text-align:center; margin-top:14px; }
.hero-next-icon{ font-size:26px; margin-bottom:2px; }
.hero-next-name{ font-family:'Amiri', serif; font-size:22px; color:var(--gold); font-weight:700; margin:0 0 2px;}
.hero-next-clock{ font-size:46px; font-weight:900; letter-spacing:1px; line-height:1.1; }
.hero-next-count{ font-size:13px; opacity:.9; margin-top:8px; }
.hero-next-loading{ text-align:center; padding:20px 0; opacity:.85;}

.quick-actions{ display:grid; grid-template-columns:repeat(4,1fr); gap:8px; margin-bottom:16px; }
.quick-action{
  flex:1; display:flex; flex-direction:column; align-items:center; gap:6px;
  background:var(--card-light); border:1px solid var(--border-light); border-radius:14px;
  padding:10px 4px; font-size:11px; font-weight:700; color:var(--ink); cursor:pointer; font-family:inherit;
}
.dark .quick-action{ background:#0F2E29; border-color:rgba(230,211,166,0.15); color:#EDE7D8; }
.quick-action-icon{ font-size:20px; }

.cta-subscribe{
  width:100%; background:linear-gradient(120deg, var(--gold), #E0B96C); color:var(--emerald-900);
  border:none; border-radius:16px; padding:14px; font-weight:900; font-size:15px; cursor:pointer;
  margin-bottom:14px; box-shadow:0 8px 18px rgba(201,161,90,.35);
}
.premium-banner{
  background:rgba(201,161,90,0.15); border:1px solid var(--gold); border-radius:14px;
  padding:12px 14px; margin-bottom:14px; font-weight:700; font-size:13px;
}

.city-row{ display:flex; gap:8px; margin-bottom:10px; }
.locate-btn{ width:100%; margin-bottom:14px; text-align:center; }
.text-input{
  flex:1; padding:10px 12px; border-radius:10px; border:1px solid var(--border-light);
  background:var(--card-light); color:var(--ink); font-family:inherit; font-size:13px;
}
.dark .text-input{ background:#0F2E29; color:#EDE7D8; border-color:rgba(230,211,166,0.2); }

.timings-list{ display:flex; flex-direction:column; gap:8px; margin-bottom:16px; }
.timing-row{
  display:flex; align-items:center; gap:10px;
  background:var(--card-light); border:1px solid var(--border-light); border-radius:14px;
  padding:10px 14px;
}
.dark .timing-row{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.timing-row.active{ border-color:var(--gold); background:rgba(201,161,90,0.12); }
.timing-check{
  width:24px; height:24px; border-radius:8px; border:2px solid var(--border-light);
  background:transparent; color:#fff; font-weight:900; cursor:pointer; flex-shrink:0;
  display:flex; align-items:center; justify-content:center; font-family:inherit;
}
.timing-check.checked{ background:var(--emerald-700); border-color:var(--emerald-700); }
.dark .timing-check{ border-color:rgba(230,211,166,0.3); }
.timing-check.placeholder{ visibility:hidden; }
.timing-time{ font-size:15px; font-weight:900; color:var(--emerald-700); }
.dark .timing-time{ color:var(--gold); }
.timing-name{ flex:1; font-weight:700; font-size:14px; text-align:right; }
.timing-icon{ font-size:13px; }
.timing-mark-btn{
  background:var(--emerald-700); color:#fff; border:none; border-radius:999px;
  padding:6px 14px; font-size:12px; font-weight:800; cursor:pointer; font-family:inherit;
}

.tools-grid{ display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.tool-card{
  background:var(--card-light); border:1px solid var(--border-light); border-radius:16px; padding:14px;
}
.dark .tool-card{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.tool-title{ font-weight:700; margin-bottom:8px; font-size:14px;}
.qibla-wrap{ display:flex; flex-direction:column; align-items:center; gap:6px; font-size:13px;}
.qibla-needle{ font-size:30px; color:var(--gold); transition:transform .3s ease; }
.tasbih-count{ font-size:32px; font-weight:900; text-align:center; color:var(--emerald-700); }
.dark .tasbih-count{ color:var(--gold); }
.tasbih-unit{ font-size:14px; font-weight:700; opacity:.7; }
.tasbih-btns{ display:flex; gap:6px; margin-top:8px; }
.muted{ opacity:.65; font-size:13px; }
.muted.small{ font-size:11px; }
.muted.center{ text-align:center; margin-top:10px; }

.worship-card{
  background:var(--card-light); border:1px solid var(--border-light); border-radius:16px;
  padding:16px; margin-bottom:16px;
}
.dark .worship-card{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.worship-title{ font-weight:900; font-size:15px; margin-bottom:12px; }
.worship-grid{ display:grid; grid-template-columns:repeat(4,1fr); gap:8px; text-align:center; }
.worship-item{ background:rgba(46,150,110,0.08); border-radius:12px; padding:10px 4px; }
.dark .worship-item{ background:rgba(201,161,90,0.08); }
.worship-label{ font-size:11px; opacity:.75; margin-bottom:4px; }
.worship-value{ font-size:18px; font-weight:900; color:var(--emerald-700); }
.dark .worship-value{ color:var(--gold); }
.worship-note{ font-size:11px; opacity:.65; margin-top:10px; text-align:center; }

.tabs{ display:flex; gap:8px; margin-bottom:14px; }
.tab{
  flex:1; padding:9px; border-radius:10px; border:1px solid var(--border-light); background:transparent;
  cursor:pointer; font-weight:700; font-size:13px; color:inherit; white-space:nowrap; font-family:inherit;
}
.tab.active{ background:var(--emerald-700); color:#fff; border-color:var(--emerald-700); }
.azkar-tabs{ overflow-x:auto; flex-wrap:nowrap; padding-bottom:4px; }
.azkar-tabs .tab{ flex:none; }

.azkar-cat-list{ display:flex; flex-direction:column; gap:10px; }
.azkar-cat-item{
  display:flex; align-items:center; gap:12px; width:100%; text-align:right;
  background:var(--card-light); border:1px solid var(--border-light); border-radius:14px;
  padding:14px 16px; cursor:pointer; font-family:inherit; color:inherit;
}
.dark .azkar-cat-item{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.azkar-cat-icon{ font-size:20px; }
.azkar-cat-label{ flex:1; font-weight:800; font-size:14px; }
.azkar-cat-count{ font-size:11px; opacity:.65; }
.azkar-cat-arrow{ font-size:18px; opacity:.5; }
.azkar-back-btn{
  background:transparent; border:none; color:var(--emerald-700); font-weight:800; font-size:13px;
  cursor:pointer; padding:0 0 12px; font-family:inherit;
}
.dark .azkar-back-btn{ color:var(--gold); }
.azkar-cat-title{ font-weight:900; font-size:16px; margin-bottom:10px; }
.azkar-cat-header{ display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; }
.azkar-cat-header .azkar-cat-title{ margin-bottom:0; }
.azkar-progress{ font-size:12px; font-weight:800; color:var(--emerald-700); background:rgba(46,150,110,0.1); padding:4px 10px; border-radius:999px; }
.dark .azkar-progress{ color:var(--gold); background:rgba(201,161,90,0.12); }

.azkar-card{
  background:var(--card-light); border:1px solid var(--gold-soft); border-right:4px solid var(--gold);
  border-radius:12px; padding:14px; margin-bottom:10px; line-height:2; font-family:'Amiri', serif; font-size:16px;
}
.dark .azkar-card{ background:#0F2E29; }
.azkar-card.done{ opacity:.55; }
.azkar-text{ margin-bottom:10px; }
.azkar-actions{ display:flex; align-items:center; gap:6px; font-family:'Tajawal', sans-serif; }
.azkar-icon-btn{
  background:transparent; border:1px solid var(--border-light); border-radius:8px; width:30px; height:30px;
  cursor:pointer; font-size:14px; display:flex; align-items:center; justify-content:center; font-family:inherit;
}
.dark .azkar-icon-btn{ border-color:rgba(230,211,166,0.2); }
.azkar-icon-btn.active{ border-color:var(--gold); }
.fav-tag{ font-size:11px; opacity:.65; margin-bottom:6px; font-family:'Tajawal', sans-serif; }
.azkar-done-btn{
  background:transparent; border:1px solid var(--emerald-700); color:var(--emerald-700);
  border-radius:999px; padding:6px 16px; font-size:12px; font-weight:800; cursor:pointer;
  font-family:'Tajawal', sans-serif; margin-right:auto;
}
.azkar-done-btn.done{ background:var(--emerald-700); color:#fff; }
.dark .azkar-done-btn{ border-color:var(--gold); color:var(--gold); }
.dark .azkar-done-btn.done{ background:var(--gold); color:var(--emerald-900); }

.tool-card-link{ display:block; width:100%; text-align:right; cursor:pointer; font-family:inherit; }

.qibla-view{ display:flex; flex-direction:column; gap:14px; }
.qibla-card-full{
  background:linear-gradient(160deg, var(--emerald-900), var(--emerald-700)); border-radius:22px;
  border:1px solid var(--gold); padding:24px; text-align:center; color:var(--gold-soft);
  display:flex; flex-direction:column; align-items:center; gap:10px;
}
.qibla-compass{ padding:16px 0; }
.qibla-compass-ring{
  width:200px; height:200px; border-radius:50%; border:3px solid var(--gold);
  display:flex; align-items:center; justify-content:center; position:relative;
  background:radial-gradient(circle, rgba(201,161,90,0.08), transparent 70%);
}
.qibla-needle-big{ font-size:52px; transition:transform .25s ease; }
.qibla-degrees{ font-size:15px; font-weight:800; color:var(--gold); }
.qibla-note{ font-size:12px; opacity:.85; }
.qibla-instructions{
  background:var(--card-light); border:1px solid var(--border-light); border-radius:16px; padding:16px;
}
.dark .qibla-instructions{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.qibla-instructions-title{ font-weight:800; margin-bottom:8px; }
.qibla-instructions ul{ margin:0; padding-right:18px; display:flex; flex-direction:column; gap:6px; font-size:13px; opacity:.9; }

.more-view{ display:flex; flex-direction:column; gap:16px; }
.more-profile{
  display:flex; align-items:center; gap:12px; background:var(--card-light); border:1px solid var(--border-light);
  border-radius:16px; padding:16px;
}
.dark .more-profile{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.more-avatar{
  width:48px; height:48px; border-radius:50%; background:var(--emerald-700); color:#fff;
  display:flex; align-items:center; justify-content:center; font-weight:900; font-size:18px; flex-shrink:0;
}
.more-username{ font-weight:800; font-size:15px; }
.more-plan{ font-size:12px; opacity:.75; margin-top:2px; }
.more-list{
  background:var(--card-light); border:1px solid var(--border-light); border-radius:16px; overflow:hidden;
}
.dark .more-list{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.more-item{
  width:100%; display:flex; align-items:center; justify-content:space-between; gap:8px;
  padding:14px 16px; border:none; border-bottom:1px solid var(--border-light); background:transparent;
  color:inherit; font-family:inherit; font-size:14px; font-weight:700; cursor:pointer; text-align:right;
}
.dark .more-item{ border-color:rgba(230,211,166,0.12); }
.more-item:last-child{ border-bottom:none; }
.more-item.static{ cursor:default; }
.more-item.danger{ color:#C0392B; }

.surah-item{ border-bottom:1px solid var(--border-light); }
.surah-head{
  width:100%; display:flex; align-items:center; gap:10px; padding:12px 4px; background:transparent;
  border:none; cursor:pointer; color:inherit; font-family:inherit; font-size:14px; font-weight:700;
}
.surah-num{
  background:var(--emerald-700); color:#fff; width:26px; height:26px; border-radius:50%;
  display:flex; align-items:center; justify-content:center; font-size:11px;
}
.surah-chevron{ margin-inline-start:auto; font-size:18px; color:var(--gold); }
.surah-body{ padding:6px 8px 16px; font-family:'Amiri', serif; line-height:2.3; }

.quran-toolbar{ display:flex; gap:8px; margin-bottom:14px; align-items:center; }
.quran-search{ flex:1; }
.font-size-controls{ display:flex; gap:4px; flex-shrink:0; }
.font-size-controls .pill-btn{ padding:8px 12px; font-size:12px; }

.ayah-row{
  display:flex; align-items:flex-start; justify-content:space-between; gap:10px;
  padding:10px 0; border-bottom:1px dashed var(--border-light);
}
.ayah-row:last-child{ border-bottom:none; }
.ayah-text{ flex:1; }
.ayah-num{ color:var(--gold); font-size:0.7em; }
.ayah-actions{ display:flex; gap:4px; flex-shrink:0; font-family:'Tajawal', sans-serif; }

.hijri-view{ display:flex; flex-direction:column; gap:14px; }
.hijri-nav{ display:flex; align-items:center; justify-content:space-between; }
.hijri-month-label{ font-family:'Amiri', serif; font-weight:800; font-size:16px; }
.hijri-list{ display:flex; flex-direction:column; gap:6px; }
.hijri-row{
  display:flex; align-items:center; gap:12px; background:var(--card-light); border:1px solid var(--border-light);
  border-radius:10px; padding:10px 14px; font-size:13px;
}
.dark .hijri-row{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.hijri-row.today{ border-color:var(--gold); background:rgba(201,161,90,0.12); font-weight:800; }
.hijri-row.occasion{ border-right:4px solid var(--emerald-700); }
.hijri-row-hijri{ font-family:'Amiri', serif; font-weight:700; }
.hijri-row-greg{ opacity:.65; font-size:12px; }
.hijri-row-occasion{ margin-inline-start:auto; color:var(--emerald-700); font-weight:800; font-size:12px; }
.dark .hijri-row-occasion{ color:var(--gold); }

.section-title{ font-family:'Amiri', serif; font-size:22px; margin-bottom:14px; }
.plans-grid{ display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.plan-card{
  background:var(--card-light); border:1px solid var(--border-light); border-radius:18px; padding:16px;
  display:flex; flex-direction:column; gap:8px; position:relative;
}
.dark .plan-card{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.plan-card.highlight{ border-color:var(--gold); box-shadow:0 8px 20px rgba(201,161,90,.2); }
.plan-badge{
  position:absolute; top:-10px; right:12px; background:var(--gold); color:var(--emerald-900);
  font-size:10px; font-weight:900; padding:3px 8px; border-radius:999px;
}
.plan-title{ font-weight:900; font-size:16px; }
.plan-price{ color:var(--emerald-700); font-weight:900; }
.dark .plan-price{ color:var(--gold); }
.plan-features{ list-style:none; padding:0; margin:0; font-size:12px; display:flex; flex-direction:column; gap:4px; opacity:.85;}

.transfer-box{
  background:rgba(201,161,90,0.12); border:1px dashed var(--gold); border-radius:16px; padding:16px; margin-bottom:16px;
}
.transfer-title{ font-weight:700; margin-bottom:6px; }
.transfer-number{ font-size:26px; font-weight:900; letter-spacing:2px; color:var(--emerald-700); margin-bottom:6px;}
.dark .transfer-number{ color:var(--gold); }

.form-grid{ display:flex; flex-direction:column; gap:10px; margin-bottom:12px; }
.field{ display:flex; flex-direction:column; gap:5px; font-size:13px; font-weight:700; }
.proof-preview{ width:100%; max-height:220px; object-fit:contain; border-radius:12px; border:1px solid var(--border-light); margin-bottom:12px; background:#00000010; }
.proof-preview.large{ max-height:320px; }
.error-text{ color:#C0392B; font-size:13px; margin-bottom:10px; font-weight:700; }

.modal-overlay{
  position:fixed; inset:0; background:rgba(0,0,0,.55); z-index:50; display:flex; align-items:flex-end;
  justify-content:center;
}
.modal-card{
  background:var(--cream); color:var(--ink); width:100%; max-width:480px; border-radius:20px 20px 0 0;
  padding:18px; max-height:88vh; overflow:auto;
}
.dark .modal-card{ background:#0B2622; color:#EDE7D8; }
.modal-header{ display:flex; justify-content:space-between; align-items:center; font-weight:900; font-size:16px; margin-bottom:10px; }

.empty-state{ text-align:center; padding:60px 20px; opacity:.7; }

.admin-view .stats-grid{ display:grid; grid-template-columns:repeat(2,1fr); gap:10px; margin-bottom:20px; }
.stat-card{ background:var(--card-light); border:1px solid var(--border-light); border-radius:14px; padding:12px; text-align:center;}
.dark .stat-card{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.stat-card.highlight{ border-color:var(--gold); }
.stat-value{ font-size:22px; font-weight:900; color:var(--emerald-700); }
.dark .stat-value{ color:var(--gold); }
.stat-label{ font-size:11px; opacity:.75; margin-top:2px; }

.admin-section{ margin-bottom:22px; }
.admin-section-title{ font-weight:900; margin-bottom:10px; display:flex; align-items:center; }
.request-row{
  display:flex; justify-content:space-between; align-items:center; background:var(--card-light);
  border:1px solid var(--border-light); border-radius:12px; padding:10px 12px; margin-bottom:8px; cursor:pointer;
}
.dark .request-row{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.request-user{ font-weight:700; font-size:13px; }
.status-chip{ font-size:11px; font-weight:700; padding:4px 10px; border-radius:999px; background:#e9ddc3; color:#8a6d1c; }
.status-chip.pending{ background:#FCEFC7; color:#9A6B00; }
.status-chip.confirmed{ background:#D9F2E3; color:#1E7F4C; }
.users-table{ display:flex; flex-direction:column; gap:6px; }
.user-row{
  display:grid; grid-template-columns:1fr 1fr auto; gap:6px; align-items:center; background:var(--card-light);
  border:1px solid var(--border-light); border-radius:10px; padding:8px 12px; font-size:13px;
}
.dark .user-row{ background:#0F2E29; border-color:rgba(230,211,166,0.15); }
.review-grid{ display:flex; flex-direction:column; gap:6px; font-size:13px; margin-bottom:12px; }
.review-actions{ display:flex; gap:10px; margin-top:12px; }
.review-actions .pill-btn{ flex:1; }

.toast{
  position:fixed; bottom:88px; left:50%; transform:translateX(-50%); background:var(--emerald-900); color:var(--gold-soft);
  padding:10px 18px; border-radius:999px; font-size:13px; z-index:60; box-shadow:0 8px 20px rgba(0,0,0,.3);
  border:1px solid var(--gold);
}

.app-footer{
  max-width:640px; margin:24px auto 8px; padding:16px; text-align:center;
  border-top:1px solid var(--border-light);
}
.dark .app-footer{ border-color:rgba(230,211,166,0.15); }
.footer-mark{ font-size:18px; color:var(--gold); margin-bottom:4px; }
.footer-text{ font-size:12px; font-weight:700; opacity:.8; }
.footer-sub{ font-size:11px; opacity:.55; margin-top:3px; }

.bottom-nav{
  position:fixed; bottom:0; left:0; right:0; display:flex; background:var(--emerald-900); border-top:2px solid var(--gold);
  z-index:20; padding:6px 4px;
}
.nav-btn{
  flex:1; background:transparent; border:none; color:rgba(230,211,166,0.6); display:flex; flex-direction:column;
  align-items:center; gap:2px; padding:6px 0; font-size:11px; cursor:pointer;
}
.nav-btn.active{ color:var(--gold); }
.nav-icon{ font-size:18px; }

@media(min-width:520px){
  .plans-grid{ grid-template-columns:1fr 1fr; }
}
`;
