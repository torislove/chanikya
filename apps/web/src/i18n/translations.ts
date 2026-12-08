import { DICT_AR, DICT_EN } from "./dict_en_ar";
import { DICT_BN, DICT_GU, DICT_HI, DICT_MR } from "./dict_indic_north";
import { DICT_KN, DICT_ML, DICT_TA, DICT_TE } from "./dict_indic_south";

export type LangCode = "en" | "hi" | "te" | "ta" | "kn" | "mr" | "gu" | "bn" | "ml" | "ar";

export interface LangMeta {
  code: LangCode;
  native: string;
  english: string;
  dir: "ltr" | "rtl";
}

export const CHANIKYA_LANGUAGES: LangMeta[] = [
  { code: "en", native: "English", english: "English", dir: "ltr" },
  { code: "hi", native: "हिन्दी", english: "Hindi", dir: "ltr" },
  { code: "te", native: "తెలుగు", english: "Telugu", dir: "ltr" },
  { code: "ta", native: "தமிழ்", english: "Tamil", dir: "ltr" },
  { code: "kn", native: "ಕನ್ನಡ", english: "Kannada", dir: "ltr" },
  { code: "mr", native: "मराठी", english: "Marathi", dir: "ltr" },
  { code: "gu", native: "ગુજરાતી", english: "Gujarati", dir: "ltr" },
  { code: "bn", native: "বাংলা", english: "Bengali", dir: "ltr" },
  { code: "ml", native: "മലയാളം", english: "Malayalam", dir: "ltr" },
  { code: "ar", native: "العربية", english: "Arabic (RTL)", dir: "rtl" },
];

export const TRANSLATIONS: Record<LangCode, Record<string, string>> = {
  en: DICT_EN,
  hi: DICT_HI,
  te: DICT_TE,
  ta: DICT_TA,
  kn: DICT_KN,
  mr: DICT_MR,
  gu: DICT_GU,
  bn: DICT_BN,
  ml: DICT_ML,
  ar: DICT_AR,
};
