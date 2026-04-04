// src/i18n/config.ts
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import vi from './locales/vi.json';
import en from './locales/en.json';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import 'dayjs/locale/en';

i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources: {
            vi: { translation: vi },
            en: { translation: en },
        },
        lng: localStorage.getItem('app-storage')
            ? JSON.parse(localStorage.getItem('app-storage')!).state.language
            : 'vi', // Default to Vietnamese or load from store manually if detector fails
        fallbackLng: 'vi',
        interpolation: {
            escapeValue: false,
        },
    });

// Sync dayjs locale on language change
i18n.on('languageChanged', (lng) => {
    dayjs.locale(lng === 'vi' ? 'vi' : 'en');
});

// Set initial dayjs locale based on i18n language
dayjs.locale(i18n.language === 'vi' ? 'vi' : 'en');

export default i18n;
