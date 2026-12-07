export type BhashaLang = "en" | "hi" | "ta" | "te" | "kn" | "mr" | "bn" | "ar" | "es" | "fr" | "de" | "ja";

export interface LangMeta {
  code: BhashaLang;
  native: string;
  english: string;
  dir: "ltr" | "rtl";
}

export const BHASHA_LANGUAGES: LangMeta[] = [
  { code: "en", native: "English", english: "English", dir: "ltr" },
  { code: "hi", native: "हिन्दी", english: "Hindi", dir: "ltr" },
  { code: "ta", native: "தமிழ்", english: "Tamil", dir: "ltr" },
  { code: "te", native: "తెలుగు", english: "Telugu", dir: "ltr" },
  { code: "kn", native: "ಕನ್ನಡ", english: "Kannada", dir: "ltr" },
  { code: "mr", native: "मराठी", english: "Marathi", dir: "ltr" },
  { code: "bn", native: "বাংলা", english: "Bengali", dir: "ltr" },
  { code: "ar", native: "العربية", english: "Arabic", dir: "rtl" },
  { code: "es", native: "Español", english: "Spanish", dir: "ltr" },
  { code: "fr", native: "Français", english: "French", dir: "ltr" },
  { code: "de", native: "Deutsch", english: "German", dir: "ltr" },
  { code: "ja", native: "日本語", english: "Japanese", dir: "ltr" },
];

export interface UiStrings {
  tagline: string;
  searchPlaceholder: string;
  searchButton: string;
  talkLabel: string;
  autoHint: string;
  modes: {
    dhyana: string;
    artha: string;
    gurukul: string;
    karya: string;
    showcase: string;
    kavacha: string;
    buddhi: string;
  };
  paths: {
    students: string;
    pros: string;
    businesses: string;
  };
}

const EN: UiStrings = {
  tagline: "One calm gateway for verified businesses, free education, honest jobs & local AI — zero ads, worldwide.",
  searchPlaceholder: "Ask or search anything worldwide (e.g. CNC Pune, Calculus textbook, koramangala.example)…",
  searchButton: "Search",
  talkLabel: "Talk",
  autoHint: "Auto-detects country, city, trade, books, jobs, or website X-Ray — no 10 dropdowns needed.",
  modes: {
    dhyana: "Dhyāna · Focus",
    artha: "Artha · Business",
    gurukul: "Gurukul · Study",
    karya: "Kārya · Jobs",
    showcase: "Showcase",
    kavacha: "Kavacha · Shield",
    buddhi: "Buddhi AI",
  },
  paths: {
    students: "For Students: Free books, notes & zero-fee internships",
    pros: "For Professionals: Free @handle portfolio, 0% commission",
    businesses: "For Businesses: Claim & verify in 3 min, zero ad tax",
  },
};

const DICT: Partial<Record<BhashaLang, Partial<UiStrings>>> = {
  hi: {
    tagline: "सत्यापित व्यवसाय, निःशुल्क शिक्षा, ईमानदार नौकरियाँ और स्थानीय AI — बिना विज्ञापन, पूरी दुनिया के लिए।",
    searchPlaceholder: "दुनिया भर में कुछ भी खोजें या पूछें (जैसे: CNC Pune, Calculus textbook)…",
    searchButton: "खोजें",
    talkLabel: "बोलें",
    autoHint: "देश, शहर, श्रेणी, किताबें या वेबसाइट X-Ray अपने आप पहचानता है।",
    modes: {
      dhyana: "ध्यान · Focus",
      artha: "अर्थ · व्यापार",
      gurukul: "गुरुकुल · पढ़ाई",
      karya: "कार्य · नौकरी",
      showcase: "शोकेस",
      kavacha: "कवच · सुरक्षा",
      buddhi: "बुद्धि AI",
    },
    paths: {
      students: "छात्रों के लिए: मुफ़्त किताबें और सुरक्षित नौकरियाँ",
      pros: "पेशेवरों के लिए: मुफ़्त @handle पोर्टफोलियो, 0% कमीशन",
      businesses: "व्यापार के लिए: 3 मिनट में निःशुल्क सत्यापन",
    },
  },
  ar: {
    tagline: "بوابة هادئة وخالية من الإعلانات للأعمال الموثقة والتعليم المجاني والوظائف الحقيقية والذكاء المحلي.",
    searchPlaceholder: "ابحث أو اسأل عن أي شيء في العالم (مثلاً: مصنع تغليف دبي، كتاب رياضيات)…",
    searchButton: "بحث",
    talkLabel: "تحدث",
    autoHint: "يكتشف تلقائياً الدولة والمدينة والتصنيف والكتب والمواقع دون قوائم معقدة.",
    modes: {
      dhyana: "دهيانا · تركيز",
      artha: "أرثا · الأعمال",
      gurukul: "غوروكول · دراسة",
      karya: "كاريا · وظائف",
      showcase: "معرض الأعمال",
      kavacha: "كافاتشا · حماية",
      buddhi: "بودهي AI",
    },
    paths: {
      students: "للطلاب: كتب مجانية ووظائف بدون رسوم",
      pros: "للمحترفين: ملف أعمال موثق بدون عمولة",
      businesses: "للشركات: توثيق مجاني خلال 3 دقائق",
    },
  },
  ta: {
    tagline: "விளம்பரமில்லாத உலகளாவிய தேடல் — சரிபார்க்கப்பட்ட வணிகம், இலவச கல்வி, நேர்மையான வேலைகள்.",
    searchButton: "தேடு",
    talkLabel: "பேசு",
  },
  te: {
    tagline: "ప్రకటనలు లేని ప్రపంచవ్యాప్త శోధన — ధృవీకరించబడిన వ్యాపారం, ఉచిత విద్య, నిజమైన ఉద్యోగాలు.",
    searchButton: "వెతకండి",
    talkLabel: "మాట్లాడు",
  },
  kn: {
    tagline: "ಜಾಹೀರಾತು ರಹಿತ ಜಾಗತಿಕ ಹುಡುಕಾಟ — ದೃಢೀಕೃತ ವ್ಯಾಪಾರ, ಉಚಿತ ಶಿಕ್ಷಣ ಮತ್ತು ನೈಜ ಉದ್ಯೋಗಗಳು.",
    searchButton: "ಹುಡುಕಿ",
    talkLabel: "ಮಾತನಾಡಿ",
  },
  es: {
    tagline: "Un navegador sereno y sin anuncios para negocios verificados, educación gratuita, empleos reales e IA local.",
    searchButton: "Buscar",
    talkLabel: "Hablar",
  },
  fr: {
    tagline: "Un navigateur serein et sans publicité pour les entreprises vérifiées, l’éducation libre et l’IA locale.",
    searchButton: "Rechercher",
    talkLabel: "Parler",
  },
  de: {
    tagline: "Ein ruhiger, werbefreier Browser für geprüfte Unternehmen, freie Bildung, echte Jobs und lokale KI.",
    searchButton: "Suchen",
    talkLabel: "Sprechen",
  },
  ja: {
    tagline: "広告ゼロ・追跡ゼロ。世界中の信頼できる企業・無料教材・求人・ローカルAIを一つの検索から。",
    searchButton: "検索",
    talkLabel: "音声",
  },
};

export function getStrings(lang: BhashaLang): UiStrings {
  const override = DICT[lang];
  if (!override) return EN;
  return {
    ...EN,
    ...override,
    modes: { ...EN.modes, ...(override.modes || {}) },
    paths: { ...EN.paths, ...(override.paths || {}) },
  };
}

export function getLangMeta(lang: BhashaLang): LangMeta {
  return BHASHA_LANGUAGES.find((l) => l.code === lang) || BHASHA_LANGUAGES[0];
}
