import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import zh from './locales/zh-CN.json';
import en from './locales/en.json';
export const setLanguage = (lang: string) => {
  localStorage.setItem('table.language', lang);
  document.documentElement.lang = lang;
  return i18n.changeLanguage(lang);
};
const language = localStorage.getItem('table.language') === 'en' ? 'en' : 'zh-CN';
document.documentElement.lang = language;
void i18n.use(initReactI18next).init({
  lng: language,
  fallbackLng: 'zh-CN',
  resources: {
    'zh-CN': {
      translation: zh
    },
    en: {
      translation: en
    }
  },
  interpolation: {
    escapeValue: false
  }
});
