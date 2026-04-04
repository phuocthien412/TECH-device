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
    isAuthenticated: boolean;
    permissions: string[] | null;
    
    // Feature-specific state
    clientStats: {
        srlCount: number;
        cmpCount: number;
        categories: number;
        brands: number;
        isLoaded: boolean;
    };
    adminStats: {
        data: any | null; // SystemStats
        brands: any[];
        categories: any[];
        isLoaded: boolean;
        entitiesLoaded: boolean;
    };
    expiringCount: number;
    expiringCountLoaded: boolean;

    setTheme: (theme: ThemeType) => void;
    setClientTheme: (theme: ThemeType) => void;
    setLanguage: (lang: LanguageType) => void;
    setPermissions: (perms: string[] | null) => void;
    setAuthenticated: (status: boolean) => void;
    
    // Actions
    setClientStats: (stats: Partial<AppState['clientStats']>) => void;
    setAdminStats: (data: any) => void;
    setAdminEntities: (entities: { brands?: any[]; categories?: any[] }) => void;
    setExpiringCount: (count: number) => void;
    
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
            isAuthenticated: false,
            permissions: null,
            
            clientStats: {
                srlCount: 0,
                cmpCount: 0,
                categories: 0,
                brands: 0,
                isLoaded: false,
            },
            adminStats: {
                data: null,
                brands: [],
                categories: [],
                isLoaded: false,
                entitiesLoaded: false,
            },
            expiringCount: 0,
            expiringCountLoaded: false,

            setTheme: (theme) => set({ theme }),
            setClientTheme: (clientTheme) => set({ clientTheme }),
            setLanguage: (language) => set({ language }),
            setPermissions: (permissions) => set({ permissions }),
            setAuthenticated: (isAuthenticated) => set({ isAuthenticated }),
            
            setClientStats: (stats) => set((state) => ({ 
                clientStats: { ...state.clientStats, ...stats, isLoaded: true } 
            })),
            setAdminStats: (data) => set((state) => ({ 
                adminStats: { ...state.adminStats, data, isLoaded: true } 
            })),
            setAdminEntities: (entities) => set((state) => ({
                adminStats: { 
                    ...state.adminStats, 
                    ...entities, 
                    entitiesLoaded: true 
                }
            })),
            setExpiringCount: (expiringCount) => set({ 
                expiringCount, 
                expiringCountLoaded: true 
            }),

            login: (user) => set({ user, isAuthenticated: true }),
            logout: () => set({ 
                user: null, 
                isAuthenticated: false, 
                permissions: null,
                clientStats: { srlCount: 0, cmpCount: 0, categories: 0, brands: 0, isLoaded: false },
                adminStats: { data: null, brands: [], categories: [], isLoaded: false, entitiesLoaded: false },
                expiringCount: 0,
                expiringCountLoaded: false
            }),
        }),
        {
            name: 'app-storage', // unique name for localStorage key
        }
    )
);
