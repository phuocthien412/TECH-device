import { create } from 'zustand';
import { notificationApi } from '../api/notificationApi';
import { notificationStream } from '../services/notificationService';

interface NotificationState {
    unreadNotificationCount: number;
    setUnreadNotificationCount: (count: number) => void;
    refreshUnreadNotificationCount: () => Promise<void>;
    scheduleUnreadNotificationCountRefresh: () => void;
    startUnreadNotificationSync: () => void;
    stopUnreadNotificationSync: () => void;
}

let unreadRefreshTimer: number | null = null;
let unsubscribeStream: (() => void) | null = null;

export const useNotificationStore = create<NotificationState>((set, get) => ({
    unreadNotificationCount: 0,
    setUnreadNotificationCount: (count) => set({ unreadNotificationCount: count }),
    refreshUnreadNotificationCount: async () => {
        try {
            const count = await notificationApi.getUnreadCount();
            set({ unreadNotificationCount: count });
        } catch (error) {
            console.error('Failed to refresh unread count:', error);
        }
    },
    scheduleUnreadNotificationCountRefresh: () => {
        if (unreadRefreshTimer !== null) {
            window.clearTimeout(unreadRefreshTimer);
        }

        unreadRefreshTimer = window.setTimeout(() => {
            unreadRefreshTimer = null;
            void get().refreshUnreadNotificationCount();
        }, 250);
    },
    startUnreadNotificationSync: () => {
        if (unsubscribeStream) {
            return;
        }

        void get().refreshUnreadNotificationCount();

        unsubscribeStream = notificationStream.subscribe((notification) => {
            if (!notification.is_read) {
                get().scheduleUnreadNotificationCountRefresh();
            }
        });
    },
    stopUnreadNotificationSync: () => {
        if (unreadRefreshTimer !== null) {
            window.clearTimeout(unreadRefreshTimer);
            unreadRefreshTimer = null;
        }

        if (unsubscribeStream) {
            unsubscribeStream();
            unsubscribeStream = null;
        }
    },
}));