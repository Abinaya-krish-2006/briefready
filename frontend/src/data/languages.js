export const OUTPUT_LANGUAGES = [
  { code: 'English', label: 'English', speechLang: 'en-IN' },
  { code: 'Tamil', label: 'Tamil (தமிழ்)', speechLang: 'ta-IN' },
  { code: 'Hindi', label: 'Hindi (हिन्दी)', speechLang: 'hi-IN' },
  { code: 'Telugu', label: 'Telugu (తెలుగు)', speechLang: 'te-IN' },
  { code: 'Malayalam', label: 'Malayalam (മലയാളം)', speechLang: 'ml-IN' },
  { code: 'Kannada', label: 'Kannada (ಕನ್ನಡ)', speechLang: 'kn-IN' },
  { code: 'Bengali', label: 'Bengali (বাংলা)', speechLang: 'bn-IN' },
  { code: 'Marathi', label: 'Marathi (मराठी)', speechLang: 'mr-IN' },
  { code: 'Spanish', label: 'Spanish (Español)', speechLang: 'es-ES' },
  { code: 'French', label: 'French (Français)', speechLang: 'fr-FR' },
  { code: 'German', label: 'German (Deutsch)', speechLang: 'de-DE' },
  { code: 'Arabic', label: 'Arabic (العربية)', speechLang: 'ar-SA' },
  { code: 'Portuguese', label: 'Portuguese (Português)', speechLang: 'pt-BR' },
  { code: 'Japanese', label: 'Japanese (日本語)', speechLang: 'ja-JP' },
  { code: 'Chinese', label: 'Chinese (中文)', speechLang: 'zh-CN' },
  { code: 'Korean', label: 'Korean (한국어)', speechLang: 'ko-KR' },
  { code: '__custom__', label: 'Other language…', speechLang: 'en-IN' },
];

export function getSpeechLangForOutput(languageCode) {
  const found = OUTPUT_LANGUAGES.find((l) => l.code === languageCode);
  return found ? found.speechLang : 'en-IN';
}
