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
import { getNotificationStyles, ICON_COLORS, MODULE_COLORS } from '../../styles/notificationStyles';
import { useNavigate } from 'react-router-dom';
import Card from '../../components/ui/Card';
import Tag from '../../components/ui/Tag';
import Divider from '../../components/ui/Divider';
import Spinner from '../../components/ui/Spinner';
import Badge from '../../components/ui/Badge';
import Space from '../../components/ui/Space';
import AppPagination from '../../components/common/AppPagination';
import '../../styles/admin-notifications.css';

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
    const { t } = useTranslation();
    const { theme: appTheme } = useAppStore();
    const isDark = appTheme === 'dark';
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<{
        is_read?: boolean;
        module?: string;
    }>({});
    const [unreadCount, setUnreadCount] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const screens = useBreakpoints();
    const iconSize = screens.sm ? 28 : 22;
    const avatarBoxSize = screens.sm ? 48 : 40;

    const { colors, styles } = getNotificationStyles(isDark, screens);

    const fetchNotifications = useCallback(async () => {
        try {
            setLoading(true);
            const data = await notificationApi.getNotifications({
                limit: 100,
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
            setUnreadCount(count);
        } catch (err) {
            console.error('Failed to fetch unread count:', err);
        }
    }, []);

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
            t('admin.notifications.confirm_mark_all_title', 'Confirm Mark All as Read'),
            t('admin.notifications.confirm_mark_all_content', 'Are you sure you want to mark all notifications as read?'),
            {
                okText: t('admin.notifications.mark_all_read', 'Mark All Read'),
                cancelText: t('common.cancel', 'Cancel'),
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
            t('admin.notifications.confirm_delete_all_title', 'Confirm Delete All'),
            t('admin.notifications.confirm_delete_all_content', 'Are you sure you want to delete all notifications? This action cannot be undone.'),
            {
                okText: t('common.delete_all', 'Delete All'),
                cancelText: t('common.cancel', 'Cancel'),
                okType: 'danger',
                icon: <Trash2 size={32} color="#ef4444" />
            }
        );
        if (!result.isConfirmed) return;

        try {
            await notificationApi.deleteAllNotifications();
            notificationService.alert(t('common.success'), t('admin.notifications.delete_all_success', 'All notifications deleted successfully'), 'success');
            fetchNotifications();
            fetchUnreadCount();
        } catch (err) {
            console.error('Failed to delete all notifications:', err);
            notificationService.alert(t('common.error'), t('admin.notifications.delete_all_error', 'Failed to delete all notifications'), 'error');
        }
    };

    const handleDelete = async (id: string) => {
        const result = await notificationService.confirm(
            t('common.confirm_delete'),
            t('admin.notifications.confirm_delete_content', 'This notification will be permanently deleted. This action cannot be undone.'),
            {
                okText: t('common.delete', 'Delete'),
                cancelText: t('common.cancel', 'Cancel'),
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
        const iconStyle = { width: 20, height: 20 };
        switch (type) {
            case 'success':
                return <CheckCircle style={{ ...iconStyle, color: ICON_COLORS.success }} />;
            case 'error':
                return <AlertTriangle style={{ ...iconStyle, color: ICON_COLORS.error }} />;
            case 'warning':
                return <AlertTriangle style={{ ...iconStyle, color: ICON_COLORS.warning }} />;
            case 'info':
                return <Info style={{ ...iconStyle, color: ICON_COLORS.info }} />;
            default:
                return <Bell style={{ ...iconStyle, color: ICON_COLORS.info }} />;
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
            <div style={{ marginTop: 6 }}>
                {changes.map((change, index) => (
                    <span
                        key={`${change.field}-${index}`}
                        style={{ display: 'block', fontSize: 12, color: colors.textColor }}
                    >
                        {change.field}: {change.from ?? '-'} {'->'} {change.to ?? '-'}
                    </span>
                ))}
            </div>
        );
    };

    const resolveNotificationRoute = (item: Notification): string => {
        if (item.module === 'devices') {
            if (item.action !== 'delete' && item.target_id) {
                return `/admin/cmp/devices/${item.target_id}`;
            }
            return '/admin/cmp/devices';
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
        <div style={styles.container as React.CSSProperties}>
            <Card tone="borderless" style={styles.card as React.CSSProperties}>
                <div style={{ marginBottom: 24 }}>
                    <div style={styles.headerRow as React.CSSProperties} className="admin-notifications-header">
                        <div style={styles.iconWrapper as React.CSSProperties}>
                            <Space>
                                <Bell style={{ width: iconSize, height: iconSize, color: '#1890ff' }} />
                                <h2 style={{ margin: 0, color: colors.titleColor }}>
                                    {t('admin.notifications.title')}
                                </h2>
                            </Space>
                        </div>
                        <div style={styles.buttonGroup as React.CSSProperties}>
                            <Space
                                direction={screens.sm ? 'horizontal' : 'vertical'}
                                size="middle"
                            >
                                <button
                                    type="button"
                                    className="ui-button"
                                    onClick={() => {
                                        fetchNotifications();
                                        fetchUnreadCount();
                                    }}
                                    style={styles.button as React.CSSProperties}
                                >
                                    <RefreshCw size={16} />
                                    {t('admin.notifications.refresh')}
                                </button>
                                <Badge count={unreadCount} overflowCount={99} countStyle={styles.badge as React.CSSProperties}>
                                    <button
                                        type="button"
                                        className="ui-button ui-button-outline"
                                        style={styles.buttonUnread as React.CSSProperties}
                                    >
                                        {t('admin.notifications.unread')}
                                    </button>
                                </Badge>
                                {unreadCount > 0 && (
                                    <button
                                        type="button"
                                        className="ui-button ui-button-primary"
                                        onClick={handleMarkAllAsRead}
                                        style={styles.buttonPrimary as React.CSSProperties}
                                    >
                                        <Check size={16} />
                                        {t('admin.notifications.mark_all_read')}
                                    </button>
                                )}
                                {notifications.length > 0 && (
                                    <button
                                        type="button"
                                        className="ui-button"
                                        onClick={handleDeleteAll}
                                        style={{
                                            ...styles.button as React.CSSProperties,
                                            backgroundColor: '#FEE2E2',
                                            color: '#DC2626',
                                            borderColor: '#FEE2E2'
                                        }}
                                    >
                                        <Trash2 size={16} color="#DC2626" />
                                        {t('common.delete_all', 'Delete All')}
                                    </button>
                                )}
                            </Space>
                        </div>
                    </div>

                    <Space wrap size="middle" className="admin-notifications-filters">
                        <select
                            className="ui-select"
                            value={statusValue}
                            onChange={(event) => {
                                const value = event.target.value;
                                setFilter((prev) => ({
                                    ...prev,
                                    is_read: value === 'all' ? undefined : value === 'read'
                                }));
                            }}
                            style={{ width: screens.sm ? 180 : '100%' }}
                        >
                            <option value="all">{t('admin.notifications.filter_status')}</option>
                            <option value="unread">{t('admin.notifications.unread_only')}</option>
                            <option value="read">{t('admin.notifications.read_only')}</option>
                        </select>

                        <select
                            className="ui-select"
                            value={filter.module ?? 'all'}
                            onChange={(event) => {
                                const value = event.target.value;
                                setFilter((prev) => ({
                                    ...prev,
                                    module: value === 'all' ? undefined : value
                                }));
                            }}
                            style={{ width: screens.sm ? 180 : '100%' }}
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

                <Divider style={{ margin: '24px 0', borderColor: isDark ? '#1f2937' : undefined }} />

                {loading ? (
                    <div style={{ padding: '40px 0', textAlign: 'center' }}>
                        <Spinner size={36} />
                    </div>
                ) : notifications.length === 0 ? (
                    <div style={{ padding: '60px 0', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
                        <div style={{
                            width: 80,
                            height: 80,
                            borderRadius: '50%',
                            backgroundColor: isDark ? '#1f2937' : '#f3f4f6',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginBottom: 8
                        }}>
                            <BellOff size={40} color={colors.textColor} style={{ opacity: 0.5 }} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <span style={{ fontSize: 16, color: colors.textColor, fontWeight: 500 }}>
                                {t('admin.notifications.no_notifications')}
                            </span>
                            <span style={{ fontSize: 14, color: colors.textColor, opacity: 0.7 }}>
                                {t('admin.notifications.caught_up')}
                            </span>
                        </div>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {paginatedNotifications.map((item) => (
                            <div
                                key={item.id}
                                style={{
                                    ...styles.listItem(item.is_read) as React.CSSProperties,
                                    display: 'flex',
                                    flexDirection: screens.sm ? 'row' : 'column',
                                    gap: 12,
                                }}
                                onClick={() => handleOpenNotification(item)}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
                                    e.currentTarget.style.transform = 'translateY(-2px)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.boxShadow = 'none';
                                    e.currentTarget.style.transform = 'translateY(0)';
                                }}
                            >
                                <div
                                    style={{
                                        ...styles.avatarBox(item.is_read) as React.CSSProperties,
                                        width: avatarBoxSize,
                                        height: avatarBoxSize,
                                        flexShrink: 0,
                                    }}
                                >
                                    {getIcon(item.type)}
                                </div>

                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <Space
                                        size="middle"
                                        wrap
                                        className="admin-notifications-row"
                                    >
                                        <Space size="middle" wrap>
                                            <span
                                                style={styles.titleText(item.is_read) as React.CSSProperties}
                                            >
                                                <strong style={{ fontWeight: 600 }}>{item.title}</strong>
                                            </span>
                                            {!item.is_read && (
                                                <span className="admin-notifications-new">
                                                    <span className="ui-badge-dot" />
                                                    <span>{t('admin.notifications.new_label')}</span>
                                                </span>
                                            )}
                                            <Tag
                                                tone={getModuleTone(item.module)}
                                                style={styles.tag as React.CSSProperties}
                                            >
                                                {item.module.toUpperCase()}
                                            </Tag>
                                        </Space>

                                        <Space size="small" wrap>
                                            {!item.is_read && (
                                                <button
                                                    type="button"
                                                    className="ui-button ui-button-ghost"
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        handleMarkAsRead(item.id);
                                                    }}
                                                    style={styles.buttonMarkRead as React.CSSProperties}
                                                >
                                                    <Check size={14} />
                                                    {t('admin.notifications.mark_read')}
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                className="ui-button ui-button-ghost ui-button-danger"
                                                onClick={(event) => {
                                                    event.stopPropagation();
                                                    handleDelete(item.id);
                                                }}
                                                style={styles.buttonDelete as React.CSSProperties}
                                            >
                                                <Trash2 size={14} />
                                                {t('common.delete')}
                                            </button>
                                        </Space>
                                    </Space>

                                    <div style={{ marginTop: 8 }}>
                                        <p style={styles.messageText as React.CSSProperties}>
                                            {item.message}
                                        </p>
                                        {renderChanges(item.metadata?.changes)}
                                        <div className="admin-notifications-meta">
                                            <span>
                                                {new Date(item.created_at).toLocaleString('vi-VN', {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                    day: '2-digit',
                                                    month: '2-digit',
                                                    year: 'numeric',
                                                })}
                                            </span>
                                            {item.target_name && (
                                                <>
                                                    <span className="admin-notifications-meta-sep">|</span>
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
            </Card>
        </div>
    );
};

export default NotificationList;
