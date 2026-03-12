import React from 'react';
import { Bell, Check, CheckCircle, AlertTriangle, Info, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Tag from '../../../../components/ui/Tag';
import Space from '../../../../components/ui/Space';
import type { Notification } from '../../../../api/notificationApi';

const MODULE_COLORS: Record<string, string> = {
    users: 'blue',
    employees: 'green',
    devices: 'purple',
    brands: 'orange',
    categories: 'cyan',
    prompts: 'magenta',
    system: 'default',
};

const getIcon = (type: Notification['type']) => {
    switch (type) {
        case 'success': return <CheckCircle className="notification-status-icon success" />;
        case 'error':   return <AlertTriangle className="notification-status-icon error" />;
        case 'warning': return <AlertTriangle className="notification-status-icon warning" />;
        case 'info':    return <Info className="notification-status-icon info" />;
        default:        return <Bell className="notification-status-icon info" />;
    }
};

const getModuleTone = (module: Notification['module']) => {
    return (MODULE_COLORS[module] || 'neutral') as React.ComponentProps<typeof Tag>['tone'];
};

interface NotificationItemProps {
    item: Notification;
    onOpen: (item: Notification) => void;
    onMarkRead: (id: string) => void;
    onDelete: (id: string) => void;
}

const NotificationItem: React.FC<NotificationItemProps> = ({ item, onOpen, onMarkRead, onDelete }) => {
    const { t, i18n } = useTranslation();

    const renderChanges = (changes?: Array<{ field: string; from?: string; to?: string }>) => {
        if (!changes?.length) return null;
        return (
            <div className="notification-changes">
                {changes.map((change, index) => (
                    <span key={`${change.field}-${index}`} className="notification-change-item">
                        {change.field}: {change.from ?? '-'} {'→'} {change.to ?? '-'}
                    </span>
                ))}
            </div>
        );
    };

    const renderExpiryInfo = (metadata?: any) => {
        if (!metadata?.threshold) return null;
        const tone = metadata.threshold <= 10 ? 'red' : 'orange';
        return (
            <div style={{ marginTop: 4 }}>
                <Tag tone={tone}>
                    {t('admin.notifications.milestone_label', { threshold: metadata.threshold })}
                </Tag>
            </div>
        );
    };

    return (
        <div
            className={`notification-item ${item.is_read ? 'read' : 'unread'}`}
            onClick={() => onOpen(item)}
        >
            <div className="notification-avatar">{getIcon(item.type)}</div>

            <div className="notification-content">
                <Space size="middle" wrap className="notification-row">
                    <Space size="middle" wrap>
                        <span className="notification-title">
                            <strong className="notification-title-strong">
                                {item.metadata?.title_translation_key
                                    ? t(item.metadata.title_translation_key, item.metadata.title_translation_params)
                                    : item.title}
                            </strong>
                        </span>
                        {!item.is_read && (
                            <span className="notification-badge-new">
                                <span className="notification-badge-dot" />
                                <span>{t('admin.notifications.new_label')}</span>
                            </span>
                        )}
                        <Tag tone={getModuleTone(item.module)} className="notification-tag">
                            {t(`admin.notifications.module_${item.module}`).toUpperCase()}
                        </Tag>
                    </Space>

                    <Space size="small" wrap>
                        {!item.is_read && (
                            <button
                                type="button"
                                className="ui-button ui-button-ghost notification-btn-mark"
                                onClick={(e) => { e.stopPropagation(); onMarkRead(item.id); }}
                            >
                                <Check size={14} />
                                {t('admin.notifications.mark_read')}
                            </button>
                        )}
                        <button
                            type="button"
                            className="ui-button ui-button-ghost ui-button-danger notification-btn-delete"
                            onClick={(e) => { e.stopPropagation(); onDelete(item.id); }}
                        >
                            <Trash2 size={14} />
                            {t('common.delete')}
                        </button>
                    </Space>
                </Space>

                <div className="notification-message-wrapper">
                    <p className="notification-message">
                        {item.metadata?.translation_key
                            ? t(item.metadata.translation_key, item.metadata.translation_params)
                            : item.message}
                    </p>
                    {renderChanges(item.metadata?.changes)}
                    {renderExpiryInfo(item.metadata)}
                    <div className="notification-meta">
                        <span>
                            {new Date(item.created_at).toLocaleString(
                                i18n.language === 'vi' ? 'vi-VN' : 'en-US',
                                { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }
                            )}
                        </span>
                        {item.target_name && (
                            <>
                                <span className="notification-meta-sep">|</span>
                                <span>{t('admin.notifications.target', { name: item.target_name })}</span>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default NotificationItem;
