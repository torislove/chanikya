import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { CHANIKYA_LANGUAGES, type LangCode, TRANSLATIONS } from "./translations";

const LANG_KEY = "chanikya.lang";

function savedLang(): LangCode {
  try {
    const raw = localStorage.getItem(LANG_KEY) as LangCode | null;
    if (raw && raw in TRANSLATIONS) return raw;
  } catch {
    // ignore storage errors
  }
  return "en";
}

export function applyLanguageDirection(code: LangCode) {
  const meta = CHANIKYA_LANGUAGES.find((l) => l.code === code) || CHANIKYA_LANGUAGES[0];
  document.documentElement.lang = meta.code;
  document.documentElement.dir = meta.dir;
  try {
    localStorage.setItem(LANG_KEY, meta.code);
  } catch {
    // ignore
  }
}

const initial = savedLang();
applyLanguageDirection(initial);

const resources = Object.fromEntries(
  Object.entries(TRANSLATIONS).map(([lng, dict]) => [lng, { translation: dict }]),
);

void i18n.use(initReactI18next).init({
  resources,
  lng: initial,
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export { CHANIKYA_LANGUAGES, type LangCode };
export default i18n;
