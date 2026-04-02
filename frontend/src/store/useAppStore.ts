// src/store/useAppStore.ts
// Version: 1.1 - Added User State Persistence
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '../types/auth';

type ThemeType = 'light' | 'dark';
type LanguageType = 'vi' | 'en';

interface AppState {
    theme: ThemeType;
    clientTheme: ThemeType;
    language: LanguageType;
    user: User | null;
    setTheme: (theme: ThemeType) => void;
    setClientTheme: (theme: ThemeType) => void;
    setLanguage: (lang: LanguageType) => void;
    login: (user: User) => void;
    logout: () => void;
}

export const useAppStore = create<AppState>()(
    persist(
        (set) => ({
            theme: 'light',
            clientTheme: 'light',
            language: 'vi',
            user: null,
            setTheme: (theme) => set({ theme }),
            setClientTheme: (clientTheme) => set({ clientTheme }),
            setLanguage: (language) => set({ language }),
            login: (user) => set({ user }),
            logout: () => set({ user: null }),
        }),
        {
            name: 'app-storage', // unique name for localStorage key
        }
    )
);
