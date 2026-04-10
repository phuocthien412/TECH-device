import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Bell, Check, CheckCircle, RefreshCw, Trash2, BellOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { notificationApi, type Notification } from '../../../api/notificationApi';
import { notificationService } from '../../../services/notificationService';
import { notificationStream } from '../../../services/notificationService';
import { useNotificationStore } from '../../../store/useNotificationStore';
import '../../../styles/admin/notification/notification.css';
import Card from '../../../components/ui/Card';
import Divider from '../../../components/ui/Divider';
import Spinner from '../../../components/ui/Spinner';
import Badge from '../../../components/ui/Badge';
import Space from '../../../components/ui/Space';
import AppPagination from '../../../components/common/AppPagination';
import useBreakpoints from '../../../hooks/useBreakpoints';
import NotificationItem from './components/NotificationItem';

const NotificationList: React.FC = () => {
    const { t } = useTranslation();
    const unreadNotificationCount = useNotificationStore((state) => state.unreadNotificationCount);
    const refreshUnreadNotificationCount = useNotificationStore((state) => state.refreshUnreadNotificationCount);
    const navigate = useNavigate();
    const screens = useBreakpoints();

    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<{ is_read?: boolean; module?: string }>({});
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const hasInitialized = React.useRef(false);

    // ── Data fetching ──────────────────────────────────────────────
    const fetchNotifications = useCallback(async () => {
        try {
            setLoading(true);
            const data = await notificationApi.getNotifications({ limit: 10000, ...filter });
            setNotifications(data || []);
        } catch (err) {
            console.error('Failed to fetch notifications:', err);
            notificationService.alert(t('common.error'), t('admin.notifications.load_error'), 'error');
        } finally {
            setLoading(false);
        }
    }, [filter, t]);

    const refresh = useCallback(() => {
        fetchNotifications();
    }, [fetchNotifications]);

    const matchesFilter = useCallback((notif: Notification) => {
        if (filter.is_read !== undefined && notif.is_read !== filter.is_read) {
            return false;
        }
        if (filter.module && notif.module !== filter.module) {
            return false;
        }
        return true;
    }, [filter]);

    useEffect(() => { setCurrentPage(1); }, [notifications.length, filter]);

    useEffect(() => {
        if (!hasInitialized.current) {
            hasInitialized.current = true;
            refresh();
        }

        const unsubscribe = notificationStream.subscribe((payload) => {
            if (matchesFilter(payload)) {
                setNotifications((prev) => {
                    if (prev.some((n) => n.id === payload.id)) {
                        return prev;
                    }
                    return [payload, ...prev];
                });
            }
        });

        return () => {
            unsubscribe();
        };
    }, [matchesFilter, refresh]);

    // ── Actions ────────────────────────────────────────────────────
    const handleMarkAsRead = async (id: string) => {
        try {
            await notificationApi.markAsRead(id);
            notificationService.alert(t('common.success'), t('admin.notifications.mark_read_success'), 'success');
            refresh();
            void refreshUnreadNotificationCount();
        } catch (err) {
            console.error('Failed to mark as read:', err);
            notificationService.alert(t('common.error'), t('admin.notifications.mark_read_error'), 'error');
        }
    };

    const handleMarkAllAsRead = async () => {
        const result = await notificationService.confirm(
            t('admin.notifications.confirm_mark_all_title'),
            t('admin.notifications.confirm_mark_all_content'),
            { okText: t('admin.notifications.mark_all_read'), cancelText: t('common.cancel'), okType: 'primary', icon: <CheckCircle size={32} color="#3b82f6" /> }
        );
        if (!result.isConfirmed) return;
        try {
            await notificationApi.markAllAsRead();
            notificationService.alert(t('common.success'), t('admin.notifications.mark_all_success'), 'success');
            refresh();
            void refreshUnreadNotificationCount();
        } catch (err) {
            console.error('Failed to mark all as read:', err);
            notificationService.alert(t('common.error'), t('admin.notifications.mark_all_error'), 'error');
        }
    };

    const handleDeleteAll = async () => {
        const result = await notificationService.confirm(
            t('admin.notifications.confirm_delete_all_title'),
            t('admin.notifications.confirm_delete_all_content'),
            { okText: t('common.delete_all'), cancelText: t('common.cancel'), okType: 'danger', icon: <Trash2 size={32} color="#ef4444" /> }
        );
        if (!result.isConfirmed) return;
        try {
            await notificationApi.deleteAllNotifications();
            notificationService.alert(t('common.success'), t('admin.notifications.delete_all_success'), 'success');
            refresh();
            void refreshUnreadNotificationCount();
        } catch (err) {
            console.error('Failed to delete all notifications:', err);
            notificationService.alert(t('common.error'), t('admin.notifications.delete_all_error'), 'error');
        }
    };

    const handleDelete = async (id: string) => {
        const result = await notificationService.confirm(
            t('common.confirm_delete'),
            t('admin.notifications.confirm_delete_content'),
            { okText: t('common.delete'), cancelText: t('common.cancel'), okType: 'danger' }
        );
        if (!result.isConfirmed) return;
        try {
            await notificationApi.deleteNotification(id);
            notificationService.alert(t('common.success'), t('admin.notifications.delete_success'), 'success');
            refresh();
            void refreshUnreadNotificationCount();
        } catch (err) {
            console.error('Failed to delete notification:', err);
            notificationService.alert(t('common.error'), t('admin.notifications.delete_error'), 'error');
        }
    };

    const handleOpenNotification = async (item: Notification) => {
        const routeMap: Record<string, string> = {
            brands: '/admin/cmp/brands',
            categories: '/admin/cmp/categories',
            employees: '/admin/hrm/employees',
            prompts: '/admin/settings/prompts',
        };
        const route = item.module === 'devices'
            ? (item.action !== 'delete' && item.target_id ? `/admin/srl/devices/${item.target_id}` : '/admin/srl/devices')
            : (routeMap[item.module] ?? '/admin/dashboard');

        if (!item.is_read) {
            try {
                await notificationApi.markAsRead(item.id);
                void refreshUnreadNotificationCount();
            } catch (err) {
                console.error('Failed to mark as read:', err);
            }
        }
        navigate(route);
    };

    // ── Pagination ─────────────────────────────────────────────────
    const paginatedNotifications = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return notifications.slice(start, start + pageSize);
    }, [currentPage, notifications, pageSize]);

    const statusValue = filter.is_read === undefined ? 'all' : filter.is_read ? 'read' : 'unread';

    // ── Render ─────────────────────────────────────────────────────
    return (
        <div className="notification-container">
            <Card tone="borderless" className="notification-card">

                {/* Header + actions */}
                <div className="notification-top-section">
                    <div className="notification-header">
                        <div className="notification-header-icon">
                            <Space>
                                <Bell size={screens.sm ? 28 : 22} />
                                <h2 className="notification-header-title">{t('admin.notifications.title')}</h2>
                            </Space>
                        </div>

                        <div className="notification-actions">
                            <Space direction={screens.sm ? 'horizontal' : 'vertical'} size="middle" wrap>
                                <button type="button" className="ui-button notification-btn" onClick={refresh}>
                                    <RefreshCw size={16} />
                                    {t('admin.notifications.refresh')}
                                </button>

                                <Badge count={unreadNotificationCount} overflowCount={99} className="notification-badge-count">
                                    <button type="button" className="ui-button ui-button-outline notification-btn-unread">
                                        {t('admin.notifications.unread')}
                                    </button>
                                </Badge>

                                {unreadNotificationCount > 0 && (
                                    <button type="button" className="ui-button ui-button-primary notification-btn-primary" onClick={handleMarkAllAsRead}>
                                        <Check size={16} />
                                        {t('admin.notifications.mark_all_read')}
                                    </button>
                                )}

                                {notifications.length > 0 && (
                                    <button type="button" className="ui-button notification-btn-delete-all" onClick={handleDeleteAll}>
                                        <Trash2 size={16} color="#DC2626" />
                                        {t('common.delete_all')}
                                    </button>
                                )}
                            </Space>
                        </div>
                    </div>

                    {/* Filters */}
                    <Space wrap size="middle" className="notification-filters">
                        <select
                            className="ui-select notification-select"
                            value={statusValue}
                            onChange={(e) => setFilter((prev) => ({ ...prev, is_read: e.target.value === 'all' ? undefined : e.target.value === 'read' }))}
                        >
                            <option value="all">{t('admin.notifications.filter_status')}</option>
                            <option value="unread">{t('admin.notifications.unread_only')}</option>
                            <option value="read">{t('admin.notifications.read_only')}</option>
                        </select>

                        <select
                            className="ui-select notification-select"
                            value={filter.module ?? 'all'}
                            onChange={(e) => setFilter((prev) => ({ ...prev, module: e.target.value === 'all' ? undefined : e.target.value }))}
                        >
                            <option value="all">{t('admin.notifications.filter_module')}</option>
                            {['users', 'employees', 'devices', 'brands', 'categories', 'prompts', 'system'].map((m) => (
                                <option key={m} value={m}>{t(`admin.notifications.module_${m}`)}</option>
                            ))}
                        </select>
                    </Space>
                </div>

                <Divider className="notification-divider" />

                {/* Content */}
                {loading ? (
                    <div className="notification-loading"><Spinner size={36} /></div>
                ) : notifications.length === 0 ? (
                    <div className="notification-empty">
                        <div className="notification-empty-icon">
                            <BellOff size={40} className="text-gray-400 opacity-50" />
                        </div>
                        <div className="notification-empty-text">
                            <span className="notification-empty-title">{t('admin.notifications.no_notifications')}</span>
                            <span className="notification-empty-subtitle">{t('admin.notifications.caught_up')}</span>
                        </div>
                    </div>
                ) : (
                    <div className="notification-list">
                        {paginatedNotifications.map((item) => (
                            <NotificationItem
                                key={item.id}
                                item={item}
                                onOpen={handleOpenNotification}
                                onMarkRead={handleMarkAsRead}
                                onDelete={handleDelete}
                            />
                        ))}

                        <AppPagination
                            current={currentPage}
                            pageSize={pageSize}
                            total={notifications.length}
                            onChange={(page, size) => { setCurrentPage(page); setPageSize(size ?? pageSize); }}
                            showSizeChanger
                            showTotal={(total) => t('admin.notifications.total', { count: total })}
                            align="center"
                        />
                    </div>
                )}
            </Card>
        </div>
    );
};

export default NotificationList;
