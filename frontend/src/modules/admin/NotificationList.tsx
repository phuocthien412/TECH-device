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
    const { theme: appTheme, unreadNotificationCount, setUnreadNotificationCount } = useAppStore();
    const isDark = appTheme === 'dark';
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
    const iconSize = screens.sm ? 28 : 22;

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
                return <CheckCircle style={styles.statusIcon(ICON_COLORS.success) as React.CSSProperties} />;
            case 'error':
                return <AlertTriangle style={styles.statusIcon(ICON_COLORS.error) as React.CSSProperties} />;
            case 'warning':
                return <AlertTriangle style={styles.statusIcon(ICON_COLORS.warning) as React.CSSProperties} />;
            case 'info':
                return <Info style={styles.statusIcon(ICON_COLORS.info) as React.CSSProperties} />;
            default:
                return <Bell style={styles.statusIcon(ICON_COLORS.info) as React.CSSProperties} />;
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
            <div style={styles.changesWrapper as React.CSSProperties}>
                {changes.map((change, index) => (
                    <span
                        key={`${change.field}-${index}`}
                        style={styles.changeItem as React.CSSProperties}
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
        <div style={styles.container as React.CSSProperties}>
            <Card tone="borderless" style={styles.card as React.CSSProperties}>
                <div style={styles.topSection as React.CSSProperties}>
                    <div style={styles.headerRow as React.CSSProperties}>
                        <div style={styles.iconWrapper as React.CSSProperties}>
                            <Space>
                                <Bell style={styles.headerIcon(iconSize) as React.CSSProperties} />
                                <h2 style={styles.headerTitle as React.CSSProperties}>
                                    {t('admin.notifications.title')}
                                </h2>
                            </Space>
                        </div>
                        <div style={styles.buttonGroup as React.CSSProperties}>
                            <Space
                                direction="horizontal"
                                size="middle"
                                wrap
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
                                <Badge count={unreadNotificationCount} overflowCount={99} countStyle={styles.badge as React.CSSProperties}>
                                    <button
                                        type="button"
                                        className="ui-button ui-button-outline"
                                        style={styles.buttonUnread as React.CSSProperties}
                                    >
                                        {t('admin.notifications.unread')}
                                    </button>
                                </Badge>
                                {unreadNotificationCount > 0 && (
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
                                        style={styles.deleteAllButton as React.CSSProperties}
                                    >
                                        <Trash2 size={16} color="#DC2626" />
                                        {t('common.delete_all')}
                                    </button>
                                )}
                            </Space>
                        </div>
                    </div>

                    <Space wrap size="middle" style={styles.filterSpace as React.CSSProperties}>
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
                            style={styles.select as React.CSSProperties}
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
                            style={styles.select as React.CSSProperties}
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

                <Divider style={styles.divider as React.CSSProperties} />

                {loading ? (
                    <div style={styles.loadingContainer as React.CSSProperties}>
                        <Spinner size={36} />
                    </div>
                ) : notifications.length === 0 ? (
                    <div style={styles.emptyStateContainer as React.CSSProperties}>
                        <div style={styles.emptyStateIcon as React.CSSProperties}>
                            <BellOff size={40} color={colors.textColor} style={{ opacity: 0.5 }} />
                        </div>
                        <div style={styles.emptyStateTextWrapper as React.CSSProperties}>
                            <span style={styles.emptyStateTitle as React.CSSProperties}>
                                {t('admin.notifications.no_notifications')}
                            </span>
                            <span style={styles.emptyStateSubtitle as React.CSSProperties}>
                                {t('admin.notifications.caught_up')}
                            </span>
                        </div>
                    </div>
                ) : (
                    <div style={styles.listWrapper as React.CSSProperties}>
                        {paginatedNotifications.map((item) => (
                            <div
                                key={item.id}
                                style={styles.listItem(item.is_read) as React.CSSProperties}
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
                                    style={styles.avatarBox(item.is_read) as React.CSSProperties}
                                >
                                    {getIcon(item.type)}
                                </div>

                                <div style={styles.itemContent as React.CSSProperties}>
                                    <Space
                                        size="middle"
                                        wrap
                                        style={styles.notificationRow as React.CSSProperties}
                                    >
                                        <Space size="middle" wrap>
                                            <span
                                                style={styles.titleText(item.is_read) as React.CSSProperties}
                                            >
                                                <strong style={styles.titleStrong as React.CSSProperties}>
                                                    {item.metadata?.title_translation_key
                                                        ? t(item.metadata.title_translation_key, item.metadata.title_translation_params)
                                                        : item.title}
                                                </strong>
                                            </span>
                                            {!item.is_read && (
                                                <span style={styles.newBadge as React.CSSProperties}>
                                                    <span style={styles.newBadgeDot as React.CSSProperties} />
                                                    <span>{t('admin.notifications.new_label')}</span>
                                                </span>
                                            )}
                                            <Tag
                                                tone={getModuleTone(item.module)}
                                                style={styles.tag as React.CSSProperties}
                                            >
                                                {t(`admin.notifications.module_${item.module}`).toUpperCase()}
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

                                    <div style={styles.messageWrapper as React.CSSProperties}>
                                        <p style={styles.messageText as React.CSSProperties}>
                                            {item.metadata?.translation_key
                                                ? t(item.metadata.translation_key, item.metadata.translation_params)
                                                : item.message}
                                        </p>
                                        {renderChanges(item.metadata?.changes)}
                                        {renderExpiryInfo(item.metadata)}
                                        <div style={styles.meta as React.CSSProperties}>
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
                                                    <span style={styles.metaSep as React.CSSProperties}>|</span>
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
