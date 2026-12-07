/**
 * Diacritic-free skeleton normalizer (adopted from Viśvarūpa):
 * Allows plain ASCII queries ("vyasa", "krishna", "karya", "dhyana", "nalanda")
 * to match exact IAST/Sanskrit strings ("Vyāsa", "Kṛṣṇa", "Kārya", "Dhyāna", "Nālandā").
 */
export function normalizeDiacritics(input: string): string {
  return (input || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[śṣ]/gi, "sh")
    .replace(/c(?=[a-z])/gi, "ch")
    .replace(/ṛ/gi, "ri")
    .toLowerCase()
    .trim();
}

export function matchesDiacriticFree(haystack: string, needle: string): boolean {
  const n = normalizeDiacritics(needle);
  if (!n) return true;
  const hNorm = normalizeDiacritics(haystack);
  const hPlain = (haystack || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const nPlain = (needle || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return hNorm.includes(n) || hPlain.includes(nPlain);
}
