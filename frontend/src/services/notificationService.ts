// src/services/notificationService.ts
import Swal from 'sweetalert2';
import { message } from 'antd';

const FLASH_KEY = 'app_flash_message';

interface FlashMessage {
    type: 'success' | 'error' | 'warning' | 'info';
    text: string;
}

const ACCOUNT_LOCK_TITLE = 'Tài khoản bị khóa';
const ACCOUNT_LOCK_TEXT = 'Email của bạn đã bị khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.';

export const notificationService = {
    // SweetAlert2 Popups
    alert: (title: string, text: string, icon: 'success' | 'error' | 'warning' | 'info' = 'info') => {
        return Swal.fire({
            title,
            text,
            icon,
            confirmButtonColor: '#1890ff'
        });
    },

    confirm: (title: string, text: string) => {
        return Swal.fire({
            title,
            text,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Yes, do it!'
        });
    },

    // Ant Design Toast
    toast: (type: 'success' | 'error' | 'warning' | 'info', content: string) => {
        message[type](content);
    },

    accountLocked: (email?: string) => {
        const label = email ? `Tài khoản ${email} đã bị khóa.` : ACCOUNT_LOCK_TEXT;
        return Swal.fire({
            title: ACCOUNT_LOCK_TITLE,
            text: label,
            icon: 'error',
            confirmButtonColor: '#d33'
        });
    },

    // Flash Messages (LocalStorage)
    setFlash: (type: 'success' | 'error' | 'warning' | 'info', text: string) => {
        const msg: FlashMessage = { type, text };
        localStorage.setItem(FLASH_KEY, JSON.stringify(msg));
    },

    checkFlash: () => {
        const stored = localStorage.getItem(FLASH_KEY);
        if (stored) {
            try {
                const msg: FlashMessage = JSON.parse(stored);
                // Show as SweetAlert for visibility
                Swal.fire({
                    title: msg.type.toUpperCase(),
                    text: msg.text,
                    icon: msg.type,
                    timer: 3000,
                    showConfirmButton: false
                });
                // Or use toast if preferred
                // message[msg.type](msg.text);
            } catch (e) {
                console.error("Failed to parse flash message", e);
            }
            localStorage.removeItem(FLASH_KEY);
        }
    }
};
