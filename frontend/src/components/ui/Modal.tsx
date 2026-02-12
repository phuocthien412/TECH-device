import React from 'react';

interface ModalProps {
    open?: boolean;
    isOpen?: boolean; // Alias for open
    title?: React.ReactNode;
    children: React.ReactNode;
    onClose: () => void;
    onConfirm?: () => void;
    confirmText?: string;
    cancelText?: string | null;
    loading?: boolean;
    className?: string;
    width?: number | string;
    footer?: React.ReactNode;
    disableConfirm?: boolean;
}

const Modal: React.FC<ModalProps> = ({
    open,
    isOpen,
    title,
    children,
    onClose,
    onConfirm,
    confirmText = 'Save',
    cancelText = 'Cancel',
    loading = false,
    className = '',
    width,
    footer,
    disableConfirm,
}) => {
    const visible = open || isOpen;
    if (!visible) return null;

    return (
        <div className="ui-modal-backdrop" role="dialog" aria-modal="true">
            <div className={`ui-modal ${className}`.trim()} style={width ? { width, maxWidth: '100%' } : undefined}>
                <div className="ui-modal-header">
                    {title && <h3 className="ui-modal-title">{title}</h3>}
                    <button type="button" className="ui-modal-close" onClick={onClose}>
                        ×
                    </button>
                </div>
                <div className="ui-modal-body">{children}</div>

                {footer !== undefined ? (
                    footer !== null && <div className="ui-modal-footer">{footer}</div>
                ) : (
                    <div className="ui-modal-footer">
                        {cancelText && (
                            <button type="button" className="ui-button" onClick={onClose} disabled={loading}>
                                {cancelText}
                            </button>
                        )}
                        {onConfirm && (
                            <button
                                type="button"
                                className="ui-button ui-button-primary"
                                onClick={onConfirm}
                                disabled={loading || disableConfirm}
                            >
                                {loading && <span className="auth-loading-spinner" />}
                                {confirmText}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Modal;
