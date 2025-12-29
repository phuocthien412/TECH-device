import { useCallback } from 'react';
// src/hooks/useNotify.ts
// Version: 1.1 - Ant Design Notification Wrapper (Fix for Antd v6)
import { notification } from 'antd';

type NotificationType = 'success' | 'info' | 'warning' | 'error';

export const useNotify = () => {
    const [api, contextHolder] = notification.useNotification();

    const notify = useCallback((type: NotificationType, title: string, description?: string) => {
        api[type]({
            title,
            description: description,
            placement: 'topRight',
            duration: 3,
        } as any);
    }, [api]);

    return { notify, contextHolder };
};
