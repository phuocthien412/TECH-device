// src/services/notificationService.ts
import { useTranslation } from 'react-i18next';
import { useNotify } from '../hooks/useNotify';
import { useConfirmPopup, useConfirmStore } from '../components/common/ConfirmPopup';
import { useToastStore, type NotificationType } from '../components/common/Toast';
import type { Notification } from '../api/notificationApi';

const FLASH_KEY = 'app_flash_message';

interface FlashMessage {
    type: NotificationType;
    text: string;
}

interface PermissionUpdateEventPayload {
    event?: string;
    role_key?: string;
    updated_at?: string;
    source?: string;
}

export interface SrlDevicesChangedEventPayload {
    event: 'srl_devices_changed';
    operation?: string;
    target_id?: string | null;
    updated_at?: string;
}

type NotificationStreamListener = (notification: Notification) => void;
type SrlDevicesChangedListener = (payload: SrlDevicesChangedEventPayload) => void;

let notificationStreamSource: EventSource | null = null;
const notificationStreamListeners = new Set<NotificationStreamListener>();
const srlDevicesChangedListeners = new Set<SrlDevicesChangedListener>();
let notificationStreamHasOpened = false;

const getNotificationStreamUrl = () => `${import.meta.env.VITE_FILE_BASE_URL || ''}/api/v1/notifications/stream`;

const ensureNotificationStream = () => {
    if (
        notificationStreamSource ||
        (notificationStreamListeners.size === 0 && srlDevicesChangedListeners.size === 0)
    ) {
        return;
    }

    const streamUrl = getNotificationStreamUrl();
    notificationStreamSource = new EventSource(streamUrl, { withCredentials: true });

    notificationStreamSource.addEventListener('notification', (event) => {
        const messageEvent = event as MessageEvent<string>;
        if (!messageEvent.data) return;

        try {
            const payload = JSON.parse(messageEvent.data) as Notification;
            if (!payload?.id) return;

            notificationStreamListeners.forEach((listener) => listener(payload));
        } catch (error) {
            console.warn('Invalid notification stream payload', error);
        }
    });

    notificationStreamSource.addEventListener('permissions_updated', (event) => {
        const messageEvent = event as MessageEvent<string>;
        if (!messageEvent.data) return;

        try {
            const payload = JSON.parse(messageEvent.data) as PermissionUpdateEventPayload;
            window.dispatchEvent(
                new CustomEvent('rolePermissionsUpdated', {
                    detail: {
                        roleKey: payload.role_key,
                        source: payload.source || 'sse',
                        updatedAt: payload.updated_at,
                    },
                })
            );
        } catch (error) {
            console.warn('Invalid permissions_updated payload', error);
        }
    });

    notificationStreamSource.addEventListener('srl_devices_changed', (event) => {
        const messageEvent = event as MessageEvent<string>;
        if (!messageEvent.data) return;

        try {
            const payload = JSON.parse(messageEvent.data) as SrlDevicesChangedEventPayload;
            srlDevicesChangedListeners.forEach((listener) => listener(payload));
        } catch (error) {
            console.warn('Invalid SRL devices stream payload', error);
        }
    });

    notificationStreamSource.onopen = () => {
        if (notificationStreamHasOpened) {
            srlDevicesChangedListeners.forEach((listener) => listener({
                event: 'srl_devices_changed',
                operation: 'reconnected',
            }));
        }
        notificationStreamHasOpened = true;
    };

    notificationStreamSource.onerror = () => {
        // Let EventSource handle reconnects automatically.
        // Do not close here to avoid reconnect churn.
    };
};

export const notificationStream = {
    subscribe(listener: NotificationStreamListener) {
        notificationStreamListeners.add(listener);
        ensureNotificationStream();

        return () => {
            notificationStreamListeners.delete(listener);
            if (
                notificationStreamListeners.size === 0 &&
                srlDevicesChangedListeners.size === 0 &&
                notificationStreamSource
            ) {
                notificationStreamSource.close();
                notificationStreamSource = null;
                notificationStreamHasOpened = false;
            }
        };
    },
    subscribeSrlDevicesChanged(listener: SrlDevicesChangedListener) {
        srlDevicesChangedListeners.add(listener);
        ensureNotificationStream();

        return () => {
            srlDevicesChangedListeners.delete(listener);
            if (
                notificationStreamListeners.size === 0 &&
                srlDevicesChangedListeners.size === 0 &&
                notificationStreamSource
            ) {
                notificationStreamSource.close();
                notificationStreamSource = null;
                notificationStreamHasOpened = false;
            }
        };
    },
};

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
