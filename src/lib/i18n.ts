import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';

import bs from '../locales/bs.json';
import en from '../locales/en.json';

export type Language = 'bs' | 'en';

function pickLanguage(deviceLocale?: string): Language {
  const locale = deviceLocale ?? Localization.getLocales()[0]?.languageCode ?? 'bs';
  return locale.toLowerCase().split(/[-_]/)[0] === 'en' ? 'en' : 'bs';
}

export async function initI18n(deviceLocale?: string): Promise<void> {
  const lng = pickLanguage(deviceLocale);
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
