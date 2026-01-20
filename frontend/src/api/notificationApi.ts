// src/api/notificationApi.ts
// Version: 1.0 - Notification API

import axiosClient from './axiosClient';

export interface Notification {
    id: string;
    type: 'success' | 'error' | 'warning' | 'info';
    action: 'create' | 'update' | 'delete' | 'status_change';
    module: 'users' | 'employees' | 'devices' | 'brands' | 'categories' | 'prompts' | 'system';
    title: string;
    message: string;
    metadata?: {
        changes?: Array<{
            field: string;
            from?: string;
            to?: string;
        }>;
        translation_key?: string;
        translation_params?: Record<string, any>;
        title_translation_key?: string;
        title_translation_params?: Record<string, any>;
        threshold?: number;
        [key: string]: any;
    };
    user_id?: string;
    target_id?: string;
    target_name?: string;
    is_read: boolean;
    created_at: string;
}

export interface NotificationListResponse {
    success: boolean;
    data: Notification[];
    message: string;
}

export interface UnreadCountResponse {
    success: boolean;
    data: { count: number };
    message: string;
}

export const notificationApi = {
    getNotifications: async (params?: {
        skip?: number;
        limit?: number;
        is_read?: boolean;
        module?: string;
    }): Promise<Notification[]> => {
        const response = await axiosClient.get<NotificationListResponse>('/notifications', { params });
        // axiosClient interceptor returns response.data directly, which is { success, data, message }
        if (response && (response as any).success && (response as any).data) {
            return (response as any).data as Notification[];
        }
        return [];
    },

    getUnreadCount: async (): Promise<number> => {
        const response = await axiosClient.get<UnreadCountResponse>('/notifications/unread-count');
        // axiosClient interceptor returns response.data directly
        if (response && (response as any).success && (response as any).data) {
            return (response as any).data.count || 0;
        }
        return 0;
    },

    markAsRead: async (notificationId: string): Promise<void> => {
        await axiosClient.patch(`/notifications/${notificationId}/read`);

    },

    markAllAsRead: async (): Promise<void> => {
        await axiosClient.patch('/notifications/read-all');
    },

    deleteNotification: async (notificationId: string): Promise<void> => {
        await axiosClient.delete(`/notifications/${notificationId}`);
    },

    deleteAllNotifications: async (): Promise<void> => {
        await axiosClient.delete('/notifications/delete-all');
    },

    createTestNotification: async (): Promise<void> => {
        await axiosClient.post('/notifications/test');
    },
};
