import React from 'react';
import { Modal } from 'antd';
import type { ModalFuncProps } from 'antd';
import { ExclamationCircleFilled, CheckCircleFilled, InfoCircleFilled, WarningFilled } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

/**
 * Props for the confirmation popup
 */
export interface ConfirmPopupProps {
    /** Title of the confirmation dialog */
    title: string;
    /** Content/description of the confirmation dialog */
    content: string | React.ReactNode;
    /** Callback function when user confirms */
    onConfirm: () => void | Promise<void>;
    /** Optional callback function when user cancels */
    onCancel?: () => void;
    /** Text for the OK button */
    okText?: string;
    /** Text for the Cancel button */
    cancelText?: string;
    /** Button type for the OK button */
    okType?: 'primary' | 'danger' | 'default';
    /** Custom icon for the dialog */
    icon?: React.ReactNode;
    /** Width of the modal */
    width?: number;
    /** Whether the modal is centered */
    centered?: boolean;
}

/**
 * Predefined icon types for quick access
 */
export const ConfirmIcons = {
    warning: <ExclamationCircleFilled style={{ color: '#faad14' }} />,
    danger: <ExclamationCircleFilled style={{ color: '#ff4d4f' }} />,
    success: <CheckCircleFilled style={{ color: '#52c41a' }} />,
    info: <InfoCircleFilled style={{ color: '#1890ff' }} />,
    delete: <WarningFilled style={{ color: '#ff4d4f' }} />,
} as const;

/**
 * Show a confirmation popup with custom styling and behavior
 * @param props - Configuration for the confirmation dialog
 */
const showConfirm = ({
    title,
    content,
    onConfirm,
    onCancel,
    okText,
    cancelText,
    okType = 'primary',
    icon,
    width = 416,
    centered = true,
}: ConfirmPopupProps): void => {
    const modalConfig: ModalFuncProps = {
        title: <div style={{ fontSize: 16, fontWeight: 600 }}>{title}</div>,
        content: <div style={{ marginTop: 8, fontSize: 14, lineHeight: 1.6 }}>{content}</div>,
        icon: icon ?? <ExclamationCircleFilled style={{ color: okType === 'danger' ? '#ff4d4f' : '#faad14' }} />,
        okText,
        cancelText,
        okType,
        width,
        centered,
        okButtonProps: {
            style: {
                borderRadius: '6px',
                fontWeight: 500,
                height: 36,
                minWidth: 80,
            },
        },
        cancelButtonProps: {
            style: {
                borderRadius: '6px',
                height: 36,
                minWidth: 80,
            },
        },
        onOk: async () => {
            await onConfirm();
        },
        onCancel: () => {
            onCancel?.();
        },
    };

    Modal.confirm(modalConfig);
};

/**
 * Reusable confirmation popup utility
 * Can be used directly without React context
 */
export const ConfirmPopup = {
    show: showConfirm,
    /** Show a warning confirmation */
    warning: (props: Omit<ConfirmPopupProps, 'icon' | 'okType'>) =>
        showConfirm({ ...props, icon: ConfirmIcons.warning, okType: 'default' }),
    /** Show a danger confirmation */
    danger: (props: Omit<ConfirmPopupProps, 'icon' | 'okType'>) =>
        showConfirm({ ...props, icon: ConfirmIcons.danger, okType: 'danger' }),
    /** Show a success confirmation */
    success: (props: Omit<ConfirmPopupProps, 'icon' | 'okType'>) =>
        showConfirm({ ...props, icon: ConfirmIcons.success, okType: 'primary' }),
    /** Show an info confirmation */
    info: (props: Omit<ConfirmPopupProps, 'icon' | 'okType'>) =>
        showConfirm({ ...props, icon: ConfirmIcons.info, okType: 'primary' }),
    /** Show a delete confirmation */
    delete: (props: Omit<ConfirmPopupProps, 'icon' | 'okType'>) =>
        showConfirm({ ...props, icon: ConfirmIcons.delete, okType: 'danger' }),
};

/**
 * React hook for using ConfirmPopup with automatic i18n support
 * @returns Object containing confirm function with i18n defaults
 * 
 * @example
 * ```tsx
 * const { confirm } = useConfirmPopup();
 * 
 * const handleDelete = () => {
 *   confirm({
 *     title: 'Delete Item',
 *     content: 'Are you sure?',
 *     okType: 'danger',
 *     onConfirm: async () => {
 *       await deleteItem();
 *     }
 *   });
 * };
 * ```
 */
export const useConfirmPopup = () => {
    const { t } = useTranslation();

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
        }: Omit<ConfirmPopupProps, 'okText' | 'cancelText'> & {
            okText?: string;
            cancelText?: string;
            width?: number;
            centered?: boolean;
        }) => {
            showConfirm({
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
        [t]
    );

    const confirmDelete = React.useCallback(
        (props: Omit<ConfirmPopupProps, 'icon' | 'okType' | 'okText' | 'cancelText'>) => {
            confirm({
                ...props,
                icon: ConfirmIcons.delete,
                okType: 'danger',
                okText: t('common.delete', 'Delete'),
            });
        },
        [confirm, t]
    );

    const confirmWarning = React.useCallback(
        (props: Omit<ConfirmPopupProps, 'icon' | 'okType' | 'okText' | 'cancelText'>) => {
            confirm({
                ...props,
                icon: ConfirmIcons.warning,
                okType: 'default',
            });
        },
        [confirm]
    );

    return { 
        confirm, 
        confirmDelete, 
        confirmWarning,
        // Direct access to typed variants
        warning: confirmWarning,
        danger: confirmDelete,
    };
};

export default ConfirmPopup;
