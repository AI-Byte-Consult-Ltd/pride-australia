import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from './locales/en';
import ru from './locales/ru';
import bg from './locales/bg';
import fr from './locales/fr';
import it from './locales/it';
import de from './locales/de';
import ar from './locales/ar';
import id from './locales/id';
import pt from './locales/pt';
import es from './locales/es';

// Languages whose translations are kept in the code but hidden from users.
// To bring one back, remove it from this list.
export const HIDDEN_LANGUAGES: readonly string[] = ['ru'];

const STORAGE_KEY = 'pride_language';

// Anyone who previously picked a hidden language gets English instead.
try {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && HIDDEN_LANGUAGES.includes(stored.split('-')[0])) {
    localStorage.setItem(STORAGE_KEY, 'en');
  }
} catch {
  // localStorage unavailable (private mode etc.): nothing to clean up
}

const ALL_LANGUAGES = ['en', 'ru', 'bg', 'fr', 'it', 'de', 'ar', 'id', 'pt', 'es'];
export const VISIBLE_LANGUAGES = ALL_LANGUAGES.filter((code) => !HIDDEN_LANGUAGES.includes(code));

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      ru: { translation: ru },
      bg: { translation: bg },
      fr: { translation: fr },
      it: { translation: it },
      de: { translation: de },
      ar: { translation: ar },
      id: { translation: id },
      pt: { translation: pt },
      es: { translation: es },
    },
    fallbackLng: 'en',
    // Hidden languages are not "supported", so browser detection or a stray
    // changeLanguage('ru') falls back to English.
    supportedLngs: VISIBLE_LANGUAGES,
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: STORAGE_KEY,
    },
  });

// Keep <html lang> and text direction in sync with the active language
const applyDocumentLanguage = (lng?: string) => {
  const code = (lng || 'en').split('-')[0];
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
};
applyDocumentLanguage(i18n.resolvedLanguage || i18n.language);
i18n.on('languageChanged', applyDocumentLanguage);

export default i18n;
