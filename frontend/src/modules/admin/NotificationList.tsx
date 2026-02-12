import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Bell,
    Check,
    CheckCircle,
    AlertTriangle,
    Info,
    RefreshCw,
    Trash2,
    BellOff
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { notificationApi, type Notification } from '../../api/notificationApi';
import { notificationService } from '../../services/notificationService';
import { useAppStore } from '../../store/useAppStore';
import '../../styles/notification.css';
import { useNavigate } from 'react-router-dom';

const MODULE_COLORS: Record<string, string> = {
    users: 'blue',
    employees: 'green',
    devices: 'purple',
    brands: 'orange',
    categories: 'cyan',
    prompts: 'magenta',
    system: 'default',
};
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Divider from '../../components/ui/Divider';
import Spinner from '../../components/ui/Spinner';
import Badge from '../../components/ui/Badge';
import Space from '../../components/ui/Space';
import AppPagination from '../../components/common/AppPagination';

type Breakpoints = {
    sm: boolean;
    md: boolean;
};

const useBreakpoints = (): Breakpoints => {
    const [state, setState] = useState<Breakpoints>({
        sm: false,
        md: false
    });

    useEffect(() => {
        const smQuery = window.matchMedia('(min-width: 576px)');
        const mdQuery = window.matchMedia('(min-width: 768px)');

        const update = () => {
            setState({
                sm: smQuery.matches,
                md: mdQuery.matches
            });
        };

        update();

        smQuery.addEventListener?.('change', update);
        mdQuery.addEventListener?.('change', update);

        return () => {
            smQuery.removeEventListener?.('change', update);
            mdQuery.removeEventListener?.('change', update);
        };
    }, []);

    return state;
};

const NotificationList: React.FC = () => {
    const { t, i18n } = useTranslation();
    const { unreadNotificationCount, setUnreadNotificationCount } = useAppStore();
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<{
        is_read?: boolean;
        module?: string;
    }>({});

    // Remote local unreadCount state
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const screens = useBreakpoints();
    // Removed iconSize usage in style function, handled in CSS or fixed size
    // const iconSize = screens.sm ? 28 : 22; 

    // Import CSS
    // import '../../styles/notification.css'; // This should be at the top level, but doing it here locally to instruction. 
    // Actually, I should check if I can just add the import at the top. 
    // The instruction is to replace content. I will assume I can add the import at the top in a separate edit or include the top part in this edit.
    // Let's replace the whole component body basically.

    const fetchNotifications = useCallback(async () => {
        try {
            setLoading(true);
            const data = await notificationApi.getNotifications({
                limit: 10000,
                ...filter
            });
            setNotifications(data || []);
        } catch (err) {
            console.error('Failed to fetch notifications:', err);
            notificationService.alert(t('common.error'), t('admin.notifications.load_error'), 'error');
        } finally {
            setLoading(false);
        }
    }, [filter, t]);

    const fetchUnreadCount = useCallback(async () => {
        try {
            const count = await notificationApi.getUnreadCount();
            setUnreadNotificationCount(count);
        } catch (err) {
            console.error('Failed to fetch unread count:', err);
        }
    }, [setUnreadNotificationCount]);

    useEffect(() => {
        fetchNotifications();
        fetchUnreadCount();
    }, [fetchNotifications, fetchUnreadCount]);

    useEffect(() => {
        setCurrentPage(1);
    }, [notifications.length, filter]);

    const handleMarkAsRead = async (id: string) => {
        try {
            await notificationApi.markAsRead(id);
            notificationService.alert(t('common.success'), t('admin.notifications.mark_read_success'), 'success');
            fetchNotifications();
            fetchUnreadCount();
        } catch (err) {
            console.error('Failed to mark as read:', err);
            notificationService.alert(t('common.error'), t('admin.notifications.mark_read_error'), 'error');
        }
    };

    const handleMarkAllAsRead = async () => {
        const result = await notificationService.confirm(
            t('admin.notifications.confirm_mark_all_title'),
            t('admin.notifications.confirm_mark_all_content'),
            {
                okText: t('admin.notifications.mark_all_read'),
                cancelText: t('common.cancel'),
                okType: 'primary',
                icon: <CheckCircle size={32} color="#3b82f6" />
            }
        );
        if (!result.isConfirmed) return;

        try {
            await notificationApi.markAllAsRead();
            notificationService.alert(t('common.success'), t('admin.notifications.mark_all_success'), 'success');
            fetchNotifications();
            fetchUnreadCount();
        } catch (err) {
            console.error('Failed to mark all as read:', err);
            notificationService.alert(t('common.error'), t('admin.notifications.mark_all_error'), 'error');
        }
    };

    const handleDeleteAll = async () => {
        const result = await notificationService.confirm(
            t('admin.notifications.confirm_delete_all_title'),
            t('admin.notifications.confirm_delete_all_content'),
            {
                okText: t('common.delete_all'),
                cancelText: t('common.cancel'),
                okType: 'danger',
                icon: <Trash2 size={32} color="#ef4444" />
            }
        );
        if (!result.isConfirmed) return;

        try {
            await notificationApi.deleteAllNotifications();
            notificationService.alert(t('common.success'), t('admin.notifications.delete_all_success'), 'success');
            fetchNotifications();
            fetchUnreadCount();
        } catch (err) {
            console.error('Failed to delete all notifications:', err);
            notificationService.alert(t('common.error'), t('admin.notifications.delete_all_error'), 'error');
        }
    };

    const handleDelete = async (id: string) => {
        const result = await notificationService.confirm(
            t('common.confirm_delete'),
            t('admin.notifications.confirm_delete_content'),
            {
                okText: t('common.delete'),
                cancelText: t('common.cancel'),
                okType: 'danger'
            }
        );
        if (!result.isConfirmed) return;

        try {
            await notificationApi.deleteNotification(id);
            notificationService.alert(t('common.success'), t('admin.notifications.delete_success'), 'success');
            fetchNotifications();
            fetchUnreadCount();
        } catch (err) {
            console.error('Failed to delete notification:', err);
            notificationService.alert(t('common.error'), t('admin.notifications.delete_error'), 'error');
        }
    };

    const getIcon = (type: Notification['type']) => {
        switch (type) {
            case 'success':
                return <CheckCircle className="notification-status-icon success" />;
            case 'error':
                return <AlertTriangle className="notification-status-icon error" />;
            case 'warning':
                return <AlertTriangle className="notification-status-icon warning" />;
            case 'info':
                return <Info className="notification-status-icon info" />;
            default:
                return <Bell className="notification-status-icon info" />;
        }
    };

    const getModuleTone = (module: Notification['module']) => {
        const tone = MODULE_COLORS[module] || 'neutral';
        return tone as React.ComponentProps<typeof Tag>['tone'];
    };

    const paginatedNotifications = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return notifications.slice(start, start + pageSize);
    }, [currentPage, notifications, pageSize]);

    const renderChanges = (changes?: Array<{ field: string; from?: string; to?: string }>) => {
        if (!changes || !Array.isArray(changes) || changes.length === 0) return null;
        return (
            <div className="notification-changes">
                {changes.map((change, index) => (
                    <span
                        key={`${change.field}-${index}`}
                        className="notification-change-item"
                    >
                        {change.field}: {change.from ?? '-'} {'->'} {change.to ?? '-'}
                    </span>
                ))}
            </div>
        );
    };


    const renderExpiryInfo = (metadata?: any) => {
        if (!metadata || !metadata.threshold) return null;

        const threshold = metadata.threshold;
        const tone = threshold <= 10 ? 'red' : 'orange';

        return (
            <div style={{ marginTop: 4 }}>
                <Tag tone={tone}>
                    {t('admin.notifications.milestone_label', {
                        threshold
                    })}
                </Tag>
            </div>
        );
    };

    const resolveNotificationRoute = (item: Notification): string => {
        if (item.module === 'devices') {
            if (item.action !== 'delete' && item.target_id) {
                return `/admin/srl/devices/${item.target_id}`;
            }
            return '/admin/srl/devices';
        }
        if (item.module === 'brands') return '/admin/cmp/brands';
        if (item.module === 'categories') return '/admin/cmp/categories';
        if (item.module === 'employees') return '/admin/hrm/employees';
        if (item.module === 'prompts') return '/admin/settings/prompts';
        return '/admin/dashboard';
    };

    const handleOpenNotification = async (item: Notification) => {
        const route = resolveNotificationRoute(item);
        if (!item.is_read) {
            try {
                await notificationApi.markAsRead(item.id);
                fetchUnreadCount();
            } catch (err) {
                console.error('Failed to mark as read:', err);
            }
        }
        navigate(route);
    };

    const statusValue = filter.is_read === undefined ? 'all' : filter.is_read ? 'read' : 'unread';

    return (
        <div className="notification-container">
            <Card tone="borderless" className="notification-card">
                <div className="notification-top-section">
                    <div className="notification-header">
                        <div className="notification-header-icon">
                            <Space>
                                <Bell size={screens.sm ? 28 : 22} />
                                <h2 className="notification-header-title">
                                    {t('admin.notifications.title')}
                                </h2>
                            </Space>
                        </div>
                        <div className="notification-actions">
                            <Space
                                direction={screens.sm ? 'horizontal' : 'vertical'}
                                size="middle"
                                wrap
                            >
                                <button
                                    type="button"
                                    className="ui-button notification-btn"
                                    onClick={() => {
                                        fetchNotifications();
                                        fetchUnreadCount();
                                    }}
                                >
                                    <RefreshCw size={16} />
                                    {t('admin.notifications.refresh')}
                                </button>
                                <Badge count={unreadNotificationCount} overflowCount={99} className="notification-badge-count">
                                    <button
                                        type="button"
                                        className="ui-button ui-button-outline notification-btn-unread"
                                    >
                                        {t('admin.notifications.unread')}
                                    </button>
                                </Badge>
                                {unreadNotificationCount > 0 && (
                                    <button
                                        type="button"
                                        className="ui-button ui-button-primary notification-btn-primary"
                                        onClick={handleMarkAllAsRead}
                                    >
                                        <Check size={16} />
                                        {t('admin.notifications.mark_all_read')}
                                    </button>
                                )}
                                {notifications.length > 0 && (
                                    <button
                                        type="button"
                                        className="ui-button notification-btn-delete-all"
                                        onClick={handleDeleteAll}
                                    >
                                        <Trash2 size={16} color="#DC2626" />
                                        {t('common.delete_all')}
                                    </button>
                                )}
                            </Space>
                        </div>
                    </div>

                    <Space wrap size="middle" className="notification-filters">
                        <select
                            className="ui-select notification-select"
                            value={statusValue}
                            onChange={(event) => {
                                const value = event.target.value;
                                setFilter((prev) => ({
                                    ...prev,
                                    is_read: value === 'all' ? undefined : value === 'read'
                                }));
                            }}
                        >
                            <option value="all">{t('admin.notifications.filter_status')}</option>
                            <option value="unread">{t('admin.notifications.unread_only')}</option>
                            <option value="read">{t('admin.notifications.read_only')}</option>
                        </select>

                        <select
                            className="ui-select notification-select"
                            value={filter.module ?? 'all'}
                            onChange={(event) => {
                                const value = event.target.value;
                                setFilter((prev) => ({
                                    ...prev,
                                    module: value === 'all' ? undefined : value
                                }));
                            }}
                        >
                            <option value="all">{t('admin.notifications.filter_module')}</option>
                            <option value="users">{t('admin.notifications.module_users')}</option>
                            <option value="employees">{t('admin.notifications.module_employees')}</option>
                            <option value="devices">{t('admin.notifications.module_devices')}</option>
                            <option value="brands">{t('admin.notifications.module_brands')}</option>
                            <option value="categories">{t('admin.notifications.module_categories')}</option>
                            <option value="prompts">{t('admin.notifications.module_prompts')}</option>
                            <option value="system">{t('admin.notifications.module_system')}</option>
                        </select>
                    </Space>
                </div>

                <Divider className="notification-divider" />

                {loading ? (
                    <div className="notification-loading">
                        <Spinner size={36} />
                    </div>
                ) : notifications.length === 0 ? (
                    <div className="notification-empty">
                        <div className="notification-empty-icon">
                            <BellOff size={40} className="text-gray-400 opacity-50" />
                        </div>
                        <div className="notification-empty-text">
                            <span className="notification-empty-title">
                                {t('admin.notifications.no_notifications')}
                            </span>
                            <span className="notification-empty-subtitle">
                                {t('admin.notifications.caught_up')}
                            </span>
                        </div>
                    </div>
                ) : (
                    <div className="notification-list">
                        {paginatedNotifications.map((item) => (
                            <div
                                key={item.id}
                                className={`notification-item ${item.is_read ? 'read' : 'unread'}`}
                                onClick={() => handleOpenNotification(item)}
                            >
                                <div className="notification-avatar">
                                    {getIcon(item.type)}
                                </div>

                                <div className="notification-content">
                                    <Space
                                        size="middle"
                                        wrap
                                        className="notification-row"
                                    >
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
                                            <Tag
                                                tone={getModuleTone(item.module)}
                                                className="notification-tag"
                                            >
                                                {t(`admin.notifications.module_${item.module}`).toUpperCase()}
                                            </Tag>
                                        </Space>

                                        <Space size="small" wrap>
                                            {!item.is_read && (
                                                <button
                                                    type="button"
                                                    className="ui-button ui-button-ghost notification-btn-mark"
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        handleMarkAsRead(item.id);
                                                    }}
                                                >
                                                    <Check size={14} />
                                                    {t('admin.notifications.mark_read')}
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                className="ui-button ui-button-ghost ui-button-danger notification-btn-delete"
                                                onClick={(event) => {
                                                    event.stopPropagation();
                                                    handleDelete(item.id);
                                                }}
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
                                                {new Date(item.created_at).toLocaleString(i18n.language === 'vi' ? 'vi-VN' : 'en-US', {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                    day: '2-digit',
                                                    month: '2-digit',
                                                    year: 'numeric',
                                                })}
                                            </span>
                                            {item.target_name && (
                                                <>
                                                    <span className="notification-meta-sep">|</span>
                                                    <span>
                                                        {t('admin.notifications.target', { name: item.target_name })}
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}

                        <AppPagination
                            current={currentPage}
                            pageSize={pageSize}
                            total={notifications.length}
                            onChange={(page, size) => {
                                setCurrentPage(page);
                                setPageSize(size ?? pageSize);
                            }}
                            showSizeChanger
                            showTotal={(total) => t('admin.notifications.total', { count: total })}
                            align="center"
                        />
                    </div>
                )}
            </Card >
        </div >
    );
};

export default NotificationList;
