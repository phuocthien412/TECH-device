// src/services/notificationService.ts
import { useTranslation } from 'react-i18next';
import { useNotify } from '../hooks/useNotify';
import { useConfirmPopup, useConfirmStore } from '../components/common/ConfirmPopup';
import { useToastStore, type NotificationType } from '../components/common/Toast';

const FLASH_KEY = 'app_flash_message';

interface FlashMessage {
    type: NotificationType;
    text: string;
}

const ACCOUNT_LOCK_TITLE = 'Tài khoản bị khóa';
const ACCOUNT_LOCK_TEXT = 'Email của bạn đã bị khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.';

// Hook version (Recommended for React components)
export const useNotification = () => {
    const { t } = useTranslation();
    const { notify } = useNotify();
    const { confirm: showConfirm, confirmSuccess, confirmDelete, confirmWarning } = useConfirmPopup();

    const alert = (title: string, content: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
        showConfirm({
            title,
            content,
            okType: type === 'error' ? 'danger' : type === 'success' ? 'success' : 'primary',
            hideCancel: true,
            okText: t('common.ok', 'OK'),
            onConfirm: () => { }
        });
    };

    return {
        notify,
        confirm: showConfirm,
        confirmSuccess,
        confirmDelete,
        confirmWarning,
        alert
    };
};

// Static Service version (For legacy support and non-component usage)
export const notificationService = {
    // Custom UI Alert
    alert: (title: string, text: string, icon: 'success' | 'error' | 'warning' | 'info' = 'info') => {
        return new Promise<void>((resolve) => {
            useConfirmStore.getState().open({
                title,
                content: text,
                okType: icon === 'error' ? 'danger' : icon === 'success' ? 'success' : 'primary',
                hideCancel: true,
                okText: 'OK',
                onConfirm: resolve
            });
        });
    },

    // Custom UI Confirm
    confirm: (
        title: string,
        text: string,
        options?: {
            okText?: string;
            cancelText?: string;
            okType?: 'primary' | 'danger' | 'success' | 'default';
            icon?: React.ReactNode;
        }
    ) => {
        return new Promise<{ isConfirmed: boolean }>((resolve) => {
            useConfirmStore.getState().open({
                title,
                content: text,
                okType: options?.okType || 'danger', // Default to danger if not specified
                okText: options?.okText || 'Yes, do it!',
                cancelText: options?.cancelText || 'Cancel',
                icon: options?.icon,
                onConfirm: () => resolve({ isConfirmed: true }),
                onCancel: () => resolve({ isConfirmed: false }),
            });
        });
    },

    // Custom UI Toast
    toast: (type: NotificationType, content: string) => {
        useToastStore.getState().addToast({
            type,
            title: type.toUpperCase(), // Simple title based on type
            description: content,
            duration: 3000
        });
    },

    // Account Locked Specific
    accountLocked: (email?: string) => {
        const label = email ? `Tài khoản ${email} đã bị khóa.` : ACCOUNT_LOCK_TEXT;
        return new Promise<void>((resolve) => {
            useConfirmStore.getState().open({
                title: ACCOUNT_LOCK_TITLE,
                content: label,
                okType: 'danger',
                hideCancel: true,
                okText: 'OK',
                onConfirm: resolve
            });
        });
    },

    // Flash Messages
    setFlash: (type: NotificationType, text: string) => {
        const msg: FlashMessage = { type, text };
        localStorage.setItem(FLASH_KEY, JSON.stringify(msg));
    },

    checkFlash: () => {
        const stored = localStorage.getItem(FLASH_KEY);
        if (stored) {
            try {
                const msg: FlashMessage = JSON.parse(stored);
                // Use Toast for flash messages by default now, or Alert if preferred
                useToastStore.getState().addToast({
                    type: msg.type,
                    title: msg.type === 'success' ? 'Success' : 'Notification',
                    description: msg.text,
                    duration: 3000
                });
            } catch (e) {
                console.error("Failed to parse flash message", e);
            }
            localStorage.removeItem(FLASH_KEY);
        }
    }
};
