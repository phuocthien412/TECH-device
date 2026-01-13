import { useCallback } from 'react';
import { useToastStore, type NotificationType } from '../components/common/Toast';

export const useNotify = () => {
    const addToast = useToastStore((state) => state.addToast);

    const notify = useCallback((type: NotificationType, title: string, description?: string) => {
        addToast({
            type,
            title,
            description,
            duration: 3000,
        });
    }, [addToast]);

    // contextHolder is no longer needed with the global toast store
    return { notify, contextHolder: null };
};
