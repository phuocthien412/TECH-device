// src/store/useAppStore.ts
// Version: 1.0 - Global App State (Theme & Language)
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type ThemeType = 'light' | 'dark';
type LanguageType = 'vi' | 'en';

interface AppState {
    theme: ThemeType;
    language: LanguageType;
    setTheme: (theme: ThemeType) => void;
    setLanguage: (lang: LanguageType) => void;
}

export const useAppStore = create<AppState>()(
    persist(
        (set) => ({
            theme: 'light',
            language: 'vi',
            setTheme: (theme) => set({ theme }),
            setLanguage: (language) => set({ language }),
        }),
        {
            name: 'app-storage', // unique name for localStorage key
        }
    )
);
