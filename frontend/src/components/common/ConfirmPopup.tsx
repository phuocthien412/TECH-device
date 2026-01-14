import React, { useEffect } from 'react';
import { create } from 'zustand';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle, Info, Trash2, AlertOctagon, HelpCircle } from 'lucide-react';
import Button from '../ui/Button';

// Internal state interface
interface ConfirmState {
    isOpen: boolean;
    props: ConfirmPopupProps | null;
    open: (props: ConfirmPopupProps) => void;
    close: () => void;
}

// Props interface
export interface ConfirmPopupProps {
    title: string;
    content: string | React.ReactNode;
    onConfirm: () => void | Promise<void>;
    onCancel?: () => void;
    okText?: string;
    cancelText?: string;
    okType?: 'primary' | 'danger' | 'default' | 'success';
    icon?: React.ReactNode;
    width?: number;
    centered?: boolean;
    hideCancel?: boolean;
}

// Create Zustand store
export const useConfirmStore = create<ConfirmState>((set) => ({
    isOpen: false,
    props: null,
    open: (props) => set({ isOpen: true, props }),
    close: () => set({ isOpen: false, props: null }),
}));

// Icons map
const Icons = {
    warning: <AlertTriangle size={32} color="#f59e0b" />,
    danger: <AlertOctagon size={32} color="#ef4444" />,
    success: <CheckCircle size={32} color="#22c55e" />,
    info: <Info size={32} color="#3b82f6" />,
    delete: <Trash2 size={32} color="#ef4444" />,
    question: <HelpCircle size={32} color="#8b5cf6" />
};

export const GlobalConfirmDialog: React.FC = () => {
    const { isOpen, props, close } = useConfirmStore();
    const [isAnimating, setIsAnimating] = React.useState(false);
    const [render, setRender] = React.useState(false);

    useEffect(() => {
        if (isOpen) {
            setRender(true);
            requestAnimationFrame(() => setIsAnimating(true));
        } else {
            setIsAnimating(false);
            const timer = setTimeout(() => setRender(false), 300); // Wait for transition
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    if (!render) return null;

    if (!props) return null;

    const handleConfirm = async () => {
        try {
            await props.onConfirm();
            close();
        } catch (error) {
            console.error("Confirmation error:", error);
        }
    };

    const getThemeColor = () => {
        switch (props.okType) {
            case 'danger': return '#ef4444';
            case 'success': return '#22c55e';
            case 'primary': return '#3b82f6';
            default: return '#3b82f6';
        }
    };

    const themeColor = getThemeColor();

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: render ? 'auto' : 'none',
        }}>
            {/* Backdrop */}
            <div
                onClick={() => props.onCancel ? props.onCancel() : close()}
                style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'rgba(0, 0, 0, 0.4)',
                    backdropFilter: 'blur(4px)',
                    opacity: isAnimating ? 1 : 0,
                    transition: 'opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                }}
            />

            {/* Modal Card */}
            <div style={{
                position: 'relative',
                background: 'rgba(255, 255, 255, 0.9)',
                backdropFilter: 'blur(20px)',
                width: props.width || 420,
                maxWidth: '92vw',
                borderRadius: '24px',
                boxShadow: isAnimating
                    ? '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)'
                    : 'none',
                padding: '0',
                opacity: isAnimating ? 1 : 0,
                transform: isAnimating ? 'scale(1) translateY(0)' : 'scale(0.95) translateY(20px)',
                transition: 'all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
                border: '1px solid rgba(255, 255, 255, 0.6)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
            }}>
                <div style={{ padding: '32px 24px 24px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
                        {/* Animated Icon Circle */}
                        <div style={{
                            width: '72px',
                            height: '72px',
                            borderRadius: '50%',
                            background: `${themeColor}15`, // 10% opacity
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginBottom: '4px',
                            position: 'relative'
                        }}>
                            {/* Pulse Effect */}
                            <div style={{
                                position: 'absolute',
                                inset: 0,
                                borderRadius: '50%',
                                border: `1px solid ${themeColor}40`,
                                animation: isAnimating ? 'pulse 2s infinite' : 'none',
                            }} />

                            <style>
                                {`@keyframes pulse {
                                    0% { transform: scale(1); opacity: 0.5; }
                                    70% { transform: scale(1.3); opacity: 0; }
                                    100% { transform: scale(1.3); opacity: 0; }
                                }`}
                            </style>

                            <div style={{ color: themeColor }}>
                                {props.icon || (props.okType === 'danger' ? Icons.danger : Icons.info)}
                            </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <h3 style={{
                                margin: 0,
                                fontSize: '20px',
                                fontWeight: 700,
                                color: '#111827',
                                letterSpacing: '-0.01em'
                            }}>
                                {props.title}
                            </h3>
                            <div style={{ fontSize: '15px', color: '#6b7280', lineHeight: '1.6' }}>
                                {props.content}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div style={{
                    padding: '16px 24px 24px',
                    display: 'flex',
                    gap: '12px',
                    justifyContent: 'center',
                    background: 'rgba(249, 250, 251, 0.5)',
                }}>
                    {!props.hideCancel && (
                        <Button
                            variant="text"
                            onClick={() => {
                                if (props.onCancel) props.onCancel();
                                close();
                            }}
                            style={{
                                minWidth: '100px',
                                color: '#6b7280',
                                fontWeight: 600,
                                fontSize: '14px',
                                height: '44px',
                                borderRadius: '12px'
                            }}
                        >
                            {props.cancelText || 'Cancel'}
                        </Button>
                    )}

                    <Button
                        variant={props.okType === 'danger' ? 'danger' : 'primary'}
                        onClick={handleConfirm}
                        style={{
                            minWidth: '120px',
                            fontWeight: 600,
                            borderRadius: '12px',
                            height: '44px',
                            fontSize: '14px',
                            boxShadow: `0 4px 12px ${themeColor}40`,
                            ...(props.okType === 'success' ? { background: themeColor, borderColor: themeColor } : {})
                        }}
                    >
                        {props.okText || 'Confirm'}
                    </Button>
                </div>
            </div>
        </div>
    );
};

export const useConfirmPopup = () => {
    const { t } = useTranslation();
    const open = useConfirmStore((state) => state.open);

    const confirm = React.useCallback(
        ({
            title,
            content,
            onConfirm,
            onCancel,
            okText,
            cancelText,
            okType = 'primary',
            icon,
            width,
            centered,
        }: ConfirmPopupProps) => {
            open({
                title,
                content,
                onConfirm,
                onCancel,
                okText: okText ?? t('common.confirm', 'Confirm'),
                cancelText: cancelText ?? t('common.cancel', 'Cancel'),
                okType,
                icon,
                width,
                centered,
            });
        },
        [open, t]
    );

    const confirmDelete = React.useCallback(
        (props: Omit<ConfirmPopupProps, 'icon' | 'okType' | 'okText' | 'cancelText'>) => {
            confirm({
                ...props,
                icon: Icons.delete,
                okType: 'danger',
                okText: t('common.delete', 'Delete'),
                title: props.title || t('common.confirm_delete_title', 'Delete Confirmation'),
            });
        },
        [confirm, t]
    );

    const confirmWarning = React.useCallback(
        (props: Omit<ConfirmPopupProps, 'icon' | 'okType' | 'okText' | 'cancelText'>) => {
            confirm({
                ...props,
                icon: Icons.warning,
                okType: 'default', // Using default which maps to primary-ish in UI effectively unless customized
                okText: t('common.ok', 'OK'),
            });
        },
        [confirm, t]
    );

    const confirmSuccess = React.useCallback(
        (props: Omit<ConfirmPopupProps, 'icon' | 'okType' | 'okText' | 'cancelText'>) => {
            confirm({
                ...props,
                icon: Icons.success,
                okType: 'success',
                okText: t('common.ok', 'OK'),
            });
        },
        [confirm, t]
    );

    return {
        confirm,
        confirmDelete,
        confirmWarning,
        confirmSuccess,
        warning: confirmWarning,
        danger: confirmDelete,
        success: confirmSuccess,
    };
};

// Legacy compatibility object
export const ConfirmPopup = {
    show: (props: ConfirmPopupProps) => {
        // This is a direct store access, works outside components if needed
        useConfirmStore.getState().open(props);
    },
    // Add other static methods if essential, but preferring hooks
};

export default ConfirmPopup;
