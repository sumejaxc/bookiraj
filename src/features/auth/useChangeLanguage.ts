import { setProfileLocale } from '../../api/auth';
import { setLanguage } from '../../lib/i18n';
import { savePreference } from '../../lib/preferences';

export async function changeLanguage(lang: 'bs' | 'en') {
  await setLanguage(lang);
  await savePreference('language', lang);
  try {
    await setProfileLocale(lang);
  } catch {
    // Signed out, or offline: the language still changed on this phone.
  }
}
