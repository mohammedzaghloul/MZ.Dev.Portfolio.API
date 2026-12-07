export const DYNAMIC_TRANSLATIONS: { [key: string]: { ar: string; en: string } } = {};

export function normalizeText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[\s\n\r]+/g, ' ')
    .replace(/[’'â€™]+/g, "'")
    .replace(/[“”"«»]+/g, '"')
    .trim();
}

export function translate(text: string, lang: 'ar' | 'en'): string {
  if (!text) return '';
  const normalized = normalizeText(text);
  const match = DYNAMIC_TRANSLATIONS[normalized];
  if (match) {
    return lang === 'ar' ? match.ar : match.en;
  }
  return text;
}
