import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import bs from '../locales/bs.json';
import en from '../locales/en.json';

export type Language = 'bs' | 'en';

// The app is for Bosnia: Bosnian unless English was chosen.
const pickLanguage = (chosen?: string): Language => (chosen?.toLowerCase().split(/[-_]/)[0] === 'en' ? 'en' : 'bs');

export async function initI18n(chosen?: string): Promise<void> {
  const lng = pickLanguage(chosen);
  if (i18n.isInitialized) {
    await i18n.changeLanguage(lng);
    return;
  }
  await i18n.use(initReactI18next).init({
    resources: { bs: { translation: bs }, en: { translation: en } },
    lng,
    fallbackLng: 'bs',
    interpolation: { escapeValue: false },
  });
}

export async function setLanguage(lang: Language): Promise<void> {
  await i18n.changeLanguage(lang);
}

export default i18n;
