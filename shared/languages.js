/** Languages offered in the chat, with the codes speech and transcription need. */
export const LANGUAGES = [
  { name: 'English', native: 'English', code: 'en' },
  { name: 'Hindi', native: 'हिन्दी', code: 'hi' },
  { name: 'Bengali', native: 'বাংলা', code: 'bn' },
  { name: 'Marathi', native: 'मराठी', code: 'mr' },
  { name: 'Tamil', native: 'தமிழ்', code: 'ta' },
  { name: 'Telugu', native: 'తెలుగు', code: 'te' },
  { name: 'Gujarati', native: 'ગુજરાતી', code: 'gu' },
  { name: 'Kannada', native: 'ಕನ್ನಡ', code: 'kn' },
  { name: 'Punjabi', native: 'ਪੰਜਾਬੀ', code: 'pa' },
  { name: 'Malayalam', native: 'മലയാളം', code: 'ml' },
];

/** @param {unknown} name */
export function findLanguage(name) {
  const wanted = String(name ?? '')
    .trim()
    .toLowerCase();
  return LANGUAGES.find((language) => language.name.toLowerCase() === wanted) ?? null;
}

/** Never trust a client-supplied language string: it ends up inside the AI prompt. */
export function normalizeLanguageName(name) {
  return findLanguage(name)?.name ?? 'English';
}
