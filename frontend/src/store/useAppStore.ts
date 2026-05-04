// src/store/useAppStore.ts
// Version: 1.1 - Added User State Persistence
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '../types/auth';
import type { SystemStats } from '../types/admin';
import type { Brand } from '../types/brand';
import type { Category } from '../types/category';

type ThemeType = 'light' | 'dark';
type LanguageType = 'vi' | 'en';

interface ExpiringMilestonesState {
    within30: number;
    within90: number;
    within180: number;
    expired: number;
}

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
        data: SystemStats | null;
        brands: Brand[];
        categories: Category[];
        isLoaded: boolean;
        entitiesLoaded: boolean;
    };
    expiringCount: number;
    expiringCountLoaded: boolean;
    expiringMilestones: ExpiringMilestonesState;

    setTheme: (theme: ThemeType) => void;
    setClientTheme: (theme: ThemeType) => void;
    setLanguage: (lang: LanguageType) => void;
    setPermissions: (perms: string[] | null) => void;
    setAuthenticated: (status: boolean) => void;
    
    // Actions
    setClientStats: (stats: Partial<AppState['clientStats']>) => void;
    setAdminStats: (data: SystemStats) => void;
    setAdminEntities: (entities: { brands?: Brand[]; categories?: Category[] }) => void;
    setExpiringCount: (count: number) => void;
    setExpiringOverview: (payload: { count: number; milestones?: Partial<ExpiringMilestonesState>; expiredCount?: number }) => void;
    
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
            expiringMilestones: {
                within30: 0,
                within90: 0,
                within180: 0,
                expired: 0,
            },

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
            setExpiringOverview: ({ count, milestones, expiredCount }) => set((state) => ({
                expiringCount: count,
                expiringCountLoaded: true,
                expiringMilestones: {
                    within30: milestones?.within30 ?? state.expiringMilestones.within30,
                    within90: milestones?.within90 ?? state.expiringMilestones.within90,
                    within180: milestones?.within180 ?? state.expiringMilestones.within180,
                    expired: expiredCount ?? milestones?.expired ?? state.expiringMilestones.expired,
                }
            })),

            login: (user) => set({ user, isAuthenticated: true }),
            logout: () => set({ 
                user: null, 
                isAuthenticated: false, 
                permissions: null,
                clientStats: { srlCount: 0, cmpCount: 0, categories: 0, brands: 0, isLoaded: false },
                adminStats: { data: null, brands: [], categories: [], isLoaded: false, entitiesLoaded: false },
                expiringCount: 0,
                expiringCountLoaded: false,
                expiringMilestones: {
                    within30: 0,
                    within90: 0,
                    within180: 0,
                    expired: 0,
                }
            }),
        }),
        {
            name: 'app-storage', // unique name for localStorage key
        }
    )
);
