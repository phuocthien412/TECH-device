import React, { useEffect } from 'react';
import { create } from 'zustand';
import { CheckCircle, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import '../../styles/common/feedback/toast.css';

export type NotificationType = 'success' | 'info' | 'warning' | 'error';

interface Toast {
    id: string;
    type: NotificationType;
    title: string;
    description?: string;
    duration?: number;
}

interface ToastStore {
    toasts: Toast[];
    addToast: (toast: Omit<Toast, 'id'>) => void;
    removeToast: (id: string) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
    toasts: [],
    addToast: (toast) => {
        const id = Math.random().toString(36).substring(2, 9);
        set((state) => ({
            toasts: [...state.toasts, { ...toast, id }],
        }));
    },
    removeToast: (id) =>
        set((state) => ({
            toasts: state.toasts.filter((t) => t.id !== id),
        })),
}));

const ToastItem: React.FC<{ toast: Toast }> = ({ toast }) => {
    const removeToast = useToastStore((state) => state.removeToast);

    useEffect(() => {
        if (toast.duration !== 0) {
            const timer = setTimeout(() => {
                removeToast(toast.id);
            }, toast.duration || 3000);
            return () => clearTimeout(timer);
        }
    }, [toast.id, toast.duration, removeToast]);

    const getIcon = () => {
        switch (toast.type) {
            case 'success': return <CheckCircle size={16} />;
            case 'error': return <AlertCircle size={16} />;
            case 'warning': return <AlertTriangle size={16} />;
            case 'info': return <Info size={16} />;
            default: return <Info size={16} />;
        }
    };

    return (
        <div className={`toast toast-${toast.type}`}>
            <div className="toast-icon">
                {getIcon()}
            </div>
            <div className="toast-content">
                <h4 className="toast-title">{toast.title}</h4>
                {toast.description && (
                    <p className="toast-description">{toast.description}</p>
                )}
            </div>
            <button className="toast-close" onClick={() => removeToast(toast.id)}>
                <X size={14} />
            </button>
        </div>
    );
};

export const GlobalToast: React.FC = () => {
    const toasts = useToastStore((state) => state.toasts);

    return (
        <div className="toast-container">
            {toasts.map((toast) => (
                <ToastItem key={toast.id} toast={toast} />
            ))}
        </div>
    );
};
