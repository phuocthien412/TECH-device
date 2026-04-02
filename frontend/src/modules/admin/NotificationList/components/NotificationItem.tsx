import React, { useMemo, useState } from 'react';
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
    const metadata = item.metadata;
    const [showAllChanges, setShowAllChanges] = useState(false);

    const hasTranslatedTitle = !!metadata?.title_translation_key && i18n.exists(metadata.title_translation_key);
    const hasTranslatedMessage = !!metadata?.translation_key && i18n.exists(metadata.translation_key);

    const noteChanges = useMemo(
        () => (Array.isArray(metadata?.note_changes)
            ? metadata.note_changes as Array<{ device?: string; from?: string; to?: string }>
            : []),
        [metadata],
    );

    const detailChanges = useMemo(
        () => (Array.isArray(metadata?.changes) ? metadata.changes : []),
        [metadata],
    );

    const hasAnyChanges = detailChanges.length > 0 || noteChanges.length > 0;

    const visibleDetailChanges = useMemo(
        () => (showAllChanges ? detailChanges : []),
        [detailChanges, showAllChanges],
    );

    const visibleNoteChanges = useMemo(
        () => (showAllChanges ? noteChanges : []),
        [noteChanges, showAllChanges],
    );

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

    const renderExpiryInfo = (metadata?: Notification['metadata']) => {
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
                                {hasTranslatedTitle && metadata?.title_translation_key
                                    ? t(metadata.title_translation_key, metadata.title_translation_params)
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
                        {hasTranslatedMessage && metadata?.translation_key
                            ? t(metadata.translation_key, metadata.translation_params)
                            : item.message}
                    </p>
                    {renderChanges(visibleDetailChanges)}
                    {visibleNoteChanges.length > 0 && (
                        <div className="notification-changes">
                            {visibleNoteChanges.map((change, index) => (
                                <span key={`${change.device || 'device'}-${index}`} className="notification-change-item">
                                    {change.device || t('admin.notifications.device_label')}: {change.from ?? '-'} {'→'} {change.to ?? '-'}
                                </span>
                            ))}
                        </div>
                    )}
                    {hasAnyChanges && (
                        <button
                            type="button"
                            className="notification-toggle-changes"
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowAllChanges((prev) => !prev);
                            }}
                        >
                            {showAllChanges ? t('admin.notifications.collapse_changes') : t('admin.notifications.expand_changes')}
                        </button>
                    )}
                    {renderExpiryInfo(metadata)}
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
