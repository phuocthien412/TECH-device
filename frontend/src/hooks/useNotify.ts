// src/hooks/useNotify.ts
// Version: 1.1 - Ant Design Notification Wrapper (Fix for Antd v6)
import { notification } from 'antd';

type NotificationType = 'success' | 'info' | 'warning' | 'error';

export const useNotify = () => {
    const [api, contextHolder] = notification.useNotification();

    const notify = (type: NotificationType, message: string, description?: string) => {
        api[type]({
            message: message,
            title: message, // Antd v6 requires title
            description: description,
            placement: 'topRight',
            duration: 3,
        } as any);
    };

    return { notify, contextHolder };
};
